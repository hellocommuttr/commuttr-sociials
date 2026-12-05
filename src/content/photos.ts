import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.ts';
import { kv } from '../db.ts';
import type { CardSpec, Draft } from '../types.ts';

/**
 * Real photographs only: the founder's own (in PHOTOS_DIR) and free-licence ones from Pexels,
 * taken by people. Nothing here is generated. Gemini only reads the photos' descriptions and
 * picks the one that fits the post best.
 */

export const PHOTO_LAYOUTS = ['photo', 'split'] as const;
export const isPhotoLayout = (l: string) => (PHOTO_LAYOUTS as readonly string[]).includes(l);

interface Candidate {
  id: string; // "own:platform.jpg" or "pexels:123"
  description: string;
  portrait: boolean;
  credit?: string;
  fetch: () => Promise<string>; // returns a local path
}

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const cacheDir = () => join(dirname(config.dbPath), 'photos');

/**
 * The photo library in PHOTOS_DIR: the founder's own and the curated Pexels set. photos.json beside
 * them describes each, either as a string or as { description, credit }.
 */
function ownPhotos(): Candidate[] {
  const dir = config.photos.dir;
  if (!existsSync(dir)) return [];
  let notes: Record<string, string | { description: string; credit?: string }> = {};
  try {
    notes = JSON.parse(readFileSync(join(dir, 'photos.json'), 'utf8'));
  } catch {}
  return readdirSync(dir)
    .filter((f) => IMAGE_EXT.has(extname(f).toLowerCase()))
    .map((f) => {
      const note = notes[f];
      return {
        id: `own:${f}`,
        description: (typeof note === 'string' ? note : note?.description) ?? f.replace(extname(f), '').replace(/[-_]+/g, ' '),
        credit: typeof note === 'object' ? note.credit : undefined,
        portrait: false, // unknown without decoding; both layouts crop with cover
        fetch: async () => join(dir, f),
      };
    });
}

interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  alt: string;
  photographer: string;
  src: { original: string };
}

async function pexels(query: string, orientation: 'portrait' | 'landscape'): Promise<Candidate[]> {
  const key = config.photos.pexelsKey;
  if (!key) return [];
  const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query, orientation, per_page: '40', size: 'large' })}`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`Pexels search ${res.status}`);
  const body = (await res.json()) as { photos: PexelsPhoto[] };
  return body.photos
    .filter((p) => p.alt && Math.min(p.width, p.height) >= 1400)
    .map((p) => ({
      id: `pexels:${p.id}`,
      description: p.alt,
      portrait: p.height > p.width,
      credit: `Photo: ${p.photographer} / Pexels`,
      fetch: async () => {
        const file = join(cacheDir(), `pexels-${p.id}.jpg`);
        if (existsSync(file)) return file;
        const img = await fetch(`${p.src.original}?auto=compress&cs=tinysrgb&w=1800`);
        if (!img.ok) throw new Error(`Pexels download ${img.status}`);
        mkdirSync(cacheDir(), { recursive: true });
        writeFileSync(file, Buffer.from(await img.arrayBuffer()));
        return file;
      },
    }));
}

/** Searches that reliably return real people commuting in South Africa or places that pass for it. */
const FALLBACK_SEARCHES = [
  'south africa commuter',
  'african woman bus window',
  'african man phone street',
  'cape town street people',
  'train station commuters',
  'woman waiting bus stop',
];

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: config.gemini.apiKey() }));

const PICK_RULES = `You pick the photograph for a Commuttr social post. Commuttr is a Cape Town public transport app.
Choose the ONE candidate that best fits the post, from its description. Rules, in order:
1. It must show real people: a commuter, a rider, someone waiting, walking, travelling or checking a phone. The human element matters most.
2. It must pass for Cape Town or South Africa. Reject any description that names another country or city (Nigeria, Eswatini, Turkey, New York, London...).
   Descriptions of Cape Town or South Africa are best; ones naming no place are fine.
3. No masks, gloves or pandemic scenes, no protests, no crime, no poverty shown as spectacle, no luxury cars, no tourists posing.
4. No visible operator branding is mentioned (no "Golden Arrow", "MyCiTi" or "Metrorail" buses or trains by name).
5. Prefer candid, warm, everyday moments over posed studio shots.
"own:" candidates are the curated library (already checked as suitable): prefer them when they fit.
Answer -1 if none fits.`;

const PEOPLE = /\b(man|woman|men|women|person|people|girl|boy|student|commuter|passenger|rider|friends|someone|portrait)\b/i;
const HOME = /\b(cape town|south africa|south african|african|johannesburg|durban|khayelitsha|soweto)\b/i;
const AWAY = /\b(nigeria|lagos|abuja|eswatini|kenya|nairobi|ghana|accra|ethiopia|addis|turkey|india|new york|london|paris|tokyo|buenos aires|mexico|brazil|american|usa|europe|asia)\b/i;
const OFF = /\b(mask|gloves|protest|crime|police|luxury|tourist|wedding|gym|studio)\b/i;

/** Without the model (quota, outage): the best candidate by its description alone. */
function pickByWords(cands: Candidate[]): Candidate | null {
  const scored = cands
    .filter((c) => !AWAY.test(c.description) && !OFF.test(c.description))
    .sort(() => Math.random() - 0.5) // equal scores: a different photo each time
    .map((c) => ({ c, score: (c.id.startsWith('own:') ? 3 : 0) + (PEOPLE.test(c.description) ? 4 : 0) + (HOME.test(c.description) ? 2 : 0) }))
    .filter((x) => x.score >= 4)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.c ?? null;
}

async function pick(cands: Candidate[], post: string): Promise<Candidate | null> {
  try {
    return await pickWithModel(cands, post);
  } catch (e) {
    console.warn('photo pick fell back to keywords:', (e as Error).message.slice(0, 160));
    return pickByWords(cands);
  }
}

async function pickWithModel(cands: Candidate[], post: string): Promise<Candidate | null> {
  if (!cands.length) return null;
  const list = cands.map((c, i) => `${i}. [${c.id.split(':')[0]}] ${c.description}`).join('\n');
  const res = await ai().models.generateContent({
    model: config.gemini.model,
    contents: `POST: ${post}\n\nCANDIDATES:\n${list}`,
    config: {
      systemInstruction: PICK_RULES,
      responseMimeType: 'application/json',
      responseSchema: { type: Type.OBJECT, properties: { index: { type: Type.INTEGER } }, required: ['index'] },
      temperature: 0.4,
    },
  });
  const { index } = JSON.parse(res.text ?? '{}') as { index?: number };
  return index != null && index >= 0 && index < cands.length ? cands[index] : null;
}

export function photosAvailable(): boolean {
  return Boolean(config.photos.pexelsKey) || ownPhotos().length > 0;
}

const USED_KEY = 'photos.used';
const usedIds = (): string[] => JSON.parse(kv.get(USED_KEY) ?? '[]');

/** Remembers a published post's photograph so it is the last to come round again. */
export function markPhotoUsed(card: CardSpec) {
  if (!card.photoId) return;
  kv.set(USED_KEY, JSON.stringify([card.photoId, ...usedIds().filter((id) => id !== card.photoId)].slice(0, 500)));
}

/** Finds a real photograph that fits the post. Returns null if nothing suitable turns up. */
export async function findPhoto(search: string, post: string, layout: string, avoid: string[]): Promise<Pick<CardSpec, 'photoPath' | 'photoId' | 'photoCredit'> | null> {
  const skip = new Set([...usedIds(), ...avoid]);
  const orientation = layout === 'photo' ? 'portrait' : 'landscape';
  const library = ownPhotos();
  let own = library.filter((c) => !skip.has(c.id));
  if (!own.length && library.length) {
    // The whole library has been posted: the half used longest ago comes round again.
    const used = usedIds();
    const avoidSet = new Set(avoid);
    own = library
      .filter((c) => !avoidSet.has(c.id))
      .sort((a, b) => used.indexOf(b.id) - used.indexOf(a.id))
      .slice(0, Math.ceil(library.length / 2));
  }
  const ownIds = new Set(own.map((c) => c.id));
  const searches = [search, ...[...FALLBACK_SEARCHES].sort(() => Math.random() - 0.5).slice(0, 2)].filter(Boolean);
  for (const [i, q] of searches.entries()) {
    let cands: Candidate[] = i === 0 ? [...own] : [];
    try {
      cands.push(...(await pexels(q, orientation)));
    } catch (e) {
      console.warn('photos:', (e as Error).message);
    }
    cands = cands.filter((c) => ownIds.has(c.id) || !skip.has(c.id)).slice(0, 60);
    const chosen = await pick(cands, post);
    if (!chosen) continue;
    try {
      return { photoPath: await chosen.fetch(), photoId: chosen.id, photoCredit: chosen.credit };
    } catch (e) {
      console.warn('photos:', (e as Error).message);
    }
  }
  return null;
}

/**
 * Gives a photo-layout draft its picture: the previous version's unless the founder asked for
 * a different one, otherwise a fresh search. Returns the draft unchanged (no photo) if none fits.
 */
export async function attachPhoto(draft: Draft, previous: Draft | null, wantNew: boolean, recent: CardSpec[]): Promise<Draft> {
  if (!isPhotoLayout(draft.card.layout)) return draft;
  const prev = previous?.card;
  if (!wantNew && prev?.photoPath && existsSync(prev.photoPath)) {
    return { ...draft, photoSearch: previous!.photoSearch, card: { ...draft.card, photoPath: prev.photoPath, photoId: prev.photoId, photoCredit: prev.photoCredit } };
  }
  const avoid = [...recent.map((c) => c.photoId), prev?.photoId].filter((x): x is string => Boolean(x));
  const post = `${draft.card.headline.replace(/\*/g, '')}. ${draft.card.body} Wanted: ${draft.photoSearch ?? ''}`;
  const found = await findPhoto(draft.photoSearch ?? '', post, draft.card.layout, avoid);
  return found ? { ...draft, card: { ...draft.card, ...found } } : draft;
}
