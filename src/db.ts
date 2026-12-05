import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.ts';
import type { Brief, CardSpec, Draft } from './types.ts';

mkdirSync(dirname(config.dbPath), { recursive: true });
const db = new DatabaseSync(config.dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slot_date     TEXT NOT NULL,              -- YYYY-MM-DD the post is for
  source        TEXT NOT NULL,              -- schedule | override | idea
  brief_json    TEXT NOT NULL,
  draft_json    TEXT,                       -- the latest version
  version       INTEGER NOT NULL DEFAULT 0,
  feedback_json TEXT NOT NULL DEFAULT '[]', -- every note given, oldest first
  status        TEXT NOT NULL DEFAULT 'drafting', -- drafting | pending | publishing | published | skipped | failed
  thread_id     TEXT,
  message_id    TEXT,                       -- the Discord message holding the latest version
  image_url     TEXT,                       -- Discord CDN copy of the latest PNG
  results_json  TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS overrides (
  slot_date  TEXT PRIMARY KEY,
  topic      TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

export type PostStatus = 'drafting' | 'pending' | 'publishing' | 'published' | 'skipped' | 'failed';

export interface Post {
  id: number;
  slotDate: string;
  source: 'schedule' | 'override' | 'idea';
  brief: Brief;
  draft: Draft | null;
  version: number;
  feedback: string[];
  status: PostStatus;
  threadId: string | null;
  messageId: string | null;
  imageUrl: string | null;
  results: Array<{ platform: string; ok: boolean; url?: string; error?: string }>;
}

type Row = Record<string, string | number | null>;

function toPost(r: Row): Post {
  return {
    id: Number(r.id),
    slotDate: String(r.slot_date),
    source: r.source as Post['source'],
    brief: JSON.parse(String(r.brief_json)),
    draft: r.draft_json ? JSON.parse(String(r.draft_json)) : null,
    version: Number(r.version),
    feedback: JSON.parse(String(r.feedback_json)),
    status: r.status as PostStatus,
    threadId: (r.thread_id as string) ?? null,
    messageId: (r.message_id as string) ?? null,
    imageUrl: (r.image_url as string) ?? null,
    results: r.results_json ? JSON.parse(String(r.results_json)) : [],
  };
}

export const posts = {
  create(slotDate: string, source: Post['source'], brief: Brief): Post {
    const r = db
      .prepare('INSERT INTO posts (slot_date, source, brief_json) VALUES (?, ?, ?) RETURNING *')
      .get(slotDate, source, JSON.stringify(brief)) as Row;
    return toPost(r);
  },
  get(id: number): Post | null {
    const r = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Row | undefined;
    return r ? toPost(r) : null;
  },
  byThread(threadId: string): Post | null {
    const r = db.prepare('SELECT * FROM posts WHERE thread_id = ? ORDER BY id DESC LIMIT 1').get(threadId) as Row | undefined;
    return r ? toPost(r) : null;
  },
  /** Scheduled posts already made for a date, so a restart does not draft the same slot twice. */
  scheduledFor(slotDate: string): Post | null {
    const r = db
      .prepare("SELECT * FROM posts WHERE slot_date = ? AND source IN ('schedule','override') ORDER BY id DESC LIMIT 1")
      .get(slotDate) as Row | undefined;
    return r ? toPost(r) : null;
  },
  update(id: number, fields: Partial<Pick<Post, 'draft' | 'version' | 'feedback' | 'status' | 'threadId' | 'messageId' | 'imageUrl' | 'results'>>) {
    const cols: Record<string, unknown> = {
      draft_json: fields.draft === undefined ? undefined : JSON.stringify(fields.draft),
      version: fields.version,
      feedback_json: fields.feedback === undefined ? undefined : JSON.stringify(fields.feedback),
      status: fields.status,
      thread_id: fields.threadId,
      message_id: fields.messageId,
      image_url: fields.imageUrl,
      results_json: fields.results === undefined ? undefined : JSON.stringify(fields.results),
    };
    const set = Object.entries(cols).filter(([, v]) => v !== undefined);
    if (!set.length) return;
    db.prepare(`UPDATE posts SET ${set.map(([k]) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(
      ...(set.map(([, v]) => v) as (string | number | null)[]),
      id,
    );
  },
  /**
   * The latest card of recent other posts, newest first, so the next one differs in look and
   * angle. Published posts first matter most, but drafts count too: they were seen.
   */
  recentCards(excludeId: number, limit = 8): CardSpec[] {
    const rows = db
      .prepare("SELECT draft_json FROM posts WHERE draft_json IS NOT NULL AND id != ? AND status != 'skipped' ORDER BY id DESC LIMIT ?")
      .all(excludeId, limit) as Row[];
    return rows.map((r) => (JSON.parse(String(r.draft_json)) as Draft).card);
  },
};

export const overrides = {
  set(slotDate: string, topic: string) {
    db.prepare('INSERT INTO overrides (slot_date, topic) VALUES (?, ?) ON CONFLICT(slot_date) DO UPDATE SET topic = excluded.topic').run(
      slotDate,
      topic,
    );
  },
  get(slotDate: string): string | null {
    const r = db.prepare('SELECT topic FROM overrides WHERE slot_date = ?').get(slotDate) as Row | undefined;
    return r ? String(r.topic) : null;
  },
  remove(slotDate: string): boolean {
    return db.prepare('DELETE FROM overrides WHERE slot_date = ?').run(slotDate).changes > 0;
  },
  upcoming(fromDate: string): Array<{ slotDate: string; topic: string }> {
    return (db.prepare('SELECT slot_date, topic FROM overrides WHERE slot_date >= ? ORDER BY slot_date').all(fromDate) as Row[]).map(
      (r) => ({ slotDate: String(r.slot_date), topic: String(r.topic) }),
    );
  },
};

export const kv = {
  get(key: string): string | null {
    const r = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as Row | undefined;
    return r ? String(r.value) : null;
  },
  set(key: string, value: string) {
    db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  },
  /** Returns the next index in a rotation of `size` items and advances it. */
  next(key: string, size: number): number {
    const i = Number(kv.get(key) ?? '0') % size;
    kv.set(key, String((i + 1) % size));
    return i;
  },
};
