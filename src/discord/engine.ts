import { AttachmentBuilder, type Client, type TextChannel, type ThreadChannel } from 'discord.js';
import { config } from '../config.ts';
import { generateDraft } from '../content/generate.ts';
import { markPhotoUsed } from '../content/photos.ts';
import { pillarFor, scheduledBrief } from '../content/pillars.ts';
import { dayOfWeek, isPostDay } from '../dates.ts';
import { overrides, posts, type Post } from '../db.ts';
import { publishEverywhere } from '../publish/index.ts';
import { renderCard } from '../render/render.ts';
import type { Brief } from '../types.ts';
import { buttons, draftMessage, redraftButton, resultsText, retryButton, title } from './ui.ts';

/**
 * The draft -> feedback -> redraft -> approve loop. Each post lives in its own Discord
 * thread; every version is a message there with buttons, and anything the founder types
 * in the thread is feedback for the next version.
 */
export class Engine {
  private busy = new Set<number>();

  isBusy(postId: number): boolean {
    return this.busy.has(postId);
  }

  constructor(private client: Client) {}

  private async channel(): Promise<TextChannel> {
    const ch = await this.client.channels.fetch(config.discord.channelId());
    if (!ch?.isTextBased() || ch.isDMBased() || ch.isThread()) throw new Error('DISCORD_CHANNEL_ID is not a server text channel');
    return ch as TextChannel;
  }

  /** A plain message in the drafts channel. */
  async notify(content: string) {
    await (await this.channel()).send(content);
  }

  private async thread(post: Post): Promise<ThreadChannel> {
    const t = await this.client.channels.fetch(post.threadId!);
    if (!t?.isThread()) throw new Error(`Thread for post ${post.id} is gone`);
    if (t.archived) await t.setArchived(false).catch(() => {});
    return t;
  }

  /** Updates the line in the main channel that opens the post's thread. */
  private async setHeadline(post: Post, text: string) {
    if (!post.threadId) return;
    const ch = await this.channel();
    await ch.messages.edit(post.threadId, { content: text }).catch(() => {});
  }

  private async disableButtons(post: Post) {
    if (!post.messageId || !post.threadId) return;
    const t = await this.thread(post);
    await t.messages.edit(post.messageId, { components: [buttons(post, true)] }).catch(() => {});
  }

  /** Today's (or any date's) scheduled slot. Skips quietly when there is nothing to do. */
  async runSlot(date: string, opts: { force?: boolean } = {}): Promise<Post | null> {
    if (!opts.force && posts.scheduledFor(date)) return null; // already drafted (e.g. after a restart)
    const override = overrides.get(date);
    if (!override && !isPostDay(date) && !opts.force) return null;
    const brief = await scheduledBrief(override ? 'custom' : pillarFor(dayOfWeek(date), { advance: true }), override ?? undefined);
    return this.start(date, override ? 'override' : 'schedule', brief);
  }

  async start(date: string, source: Post['source'], brief: Brief): Promise<Post> {
    let post = posts.create(date, source, brief);
    const ch = await this.channel();
    const starter = await ch.send({ content: `📝 **${title(post)}** · drafting…` });
    const t = await starter.startThread({ name: title(post).slice(0, 100), autoArchiveDuration: 1440 });
    posts.update(post.id, { threadId: t.id });
    post = posts.get(post.id)!;
    await this.redraft(post.id, null);
    return posts.get(post.id)!;
  }

  /** Writes and posts the next version, with the note (if any) added to the feedback. */
  async redraft(postId: number, note: string | null): Promise<void> {
    if (this.busy.has(postId)) return;
    this.busy.add(postId);
    let post = posts.get(postId)!;
    const t = await this.thread(post);
    try {
      await t.sendTyping().catch(() => {});
      const feedback = note ? [...post.feedback, note] : post.feedback;
      posts.update(postId, { feedback, status: 'drafting' });
      const draft = await generateDraft(post.brief, feedback, post.draft, posts.recentCards(post.id));
      const png = await renderCard(draft.card);

      await this.disableButtons(post);
      posts.update(postId, { draft, version: post.version + 1 });
      post = posts.get(postId)!;
      const msg = await t.send(draftMessage(post, png));
      posts.update(postId, { messageId: msg.id, imageUrl: msg.attachments.first()?.url ?? null, status: 'pending' });
      await this.setHeadline(post, `📝 **${title(post)}** · v${post.version} waiting for you`);
    } catch (e) {
      console.error(`redraft ${postId}:`, e);
      posts.update(postId, { status: post.draft ? 'pending' : 'drafting' });
      await t.send({ content: `⚠️ Couldn't write that version: ${(e as Error).message.slice(0, 1500)}`, components: [redraftButton(postId)] });
    } finally {
      this.busy.delete(postId);
    }
  }

  async approve(postId: number, onlyPlatforms?: string[]): Promise<void> {
    if (this.busy.has(postId)) return;
    this.busy.add(postId);
    let post = posts.get(postId)!;
    const t = await this.thread(post);
    try {
      posts.update(postId, { status: 'publishing' });
      await this.disableButtons(post);
      await t.sendTyping().catch(() => {});
      const d = post.draft!;
      const png = await renderCard(d.card);
      let jpegUrl: string | null = null;
      const results = await publishEverywhere(
        {
          png,
          caption: d.caption,
          xCaption: d.xCaption,
          hashtags: d.hashtags,
          altText: d.altText,
          // Instagram downloads the image from a public address and takes JPEG only:
          // the thread's own copy on Discord's CDN serves.
          jpegUrl: async () => {
            if (jpegUrl) return jpegUrl;
            const jpeg = await renderCard(d.card, 'jpeg');
            const m = await t.send({ content: 'Instagram copy', files: [new AttachmentBuilder(jpeg, { name: `commuttr-${post.slotDate}.jpg` })] });
            jpegUrl = m.attachments.first()!.url;
            return jpegUrl;
          },
        },
        onlyPlatforms,
      );

      // Keep earlier successes when retrying only the failures.
      const merged = onlyPlatforms ? [...post.results.filter((r) => !onlyPlatforms.includes(r.platform)), ...results] : results;
      const failed = merged.filter((r) => !r.ok);
      posts.update(postId, { results: merged, status: failed.length ? 'failed' : 'published' });
      if (!config.dryRun && merged.some((r) => r.ok)) markPhotoUsed(d.card);
      post = posts.get(postId)!;

      await t.send({ content: resultsText(results, config.dryRun), components: failed.length ? [retryButton(postId)] : [] });
      const mark = failed.length ? '⚠️' : '✅';
      const what = failed.length ? `posted, ${failed.length} failed` : config.dryRun ? 'approved (dry run)' : 'published';
      await this.setHeadline(post, `${mark} **${title(post)}** · v${post.version} ${what}`);
      if (!failed.length) await t.setArchived(true).catch(() => {});
    } catch (e) {
      console.error(`approve ${postId}:`, e);
      posts.update(postId, { status: 'pending' });
      await t.send({ content: `⚠️ Publishing stopped: ${(e as Error).message.slice(0, 1500)}`, components: [buttons(posts.get(postId)!)] });
    } finally {
      this.busy.delete(postId);
    }
  }

  async retryFailed(postId: number) {
    const post = posts.get(postId)!;
    const failed = post.results.filter((r) => !r.ok).map((r) => r.platform);
    if (failed.length) await this.approve(postId, failed);
  }

  async skip(postId: number) {
    const post = posts.get(postId)!;
    posts.update(postId, { status: 'skipped' });
    await this.disableButtons(post);
    const t = await this.thread(post);
    await t.send('⏭️ Skipped. Nothing was posted.');
    await this.setHeadline(post, `⏭️ **${title(post)}** · skipped`);
    await t.setArchived(true).catch(() => {});
  }
}
