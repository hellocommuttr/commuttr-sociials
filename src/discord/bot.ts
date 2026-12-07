import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Partials,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Interaction,
  type Message,
  type ModalSubmitInteraction,
} from 'discord.js';
import { config } from '../config.ts';
import { pillarFor } from '../content/pillars.ts';
import { addDays, dayOfWeek, isPostDay, parseDay, pretty, today } from '../dates.ts';
import { overrides, posts } from '../db.ts';
import { configuredPublishers, publishers } from '../publish/index.ts';
import { xConnectLink } from '../publish/x.ts';
import type { Layout, Palette } from '../types.ts';
import { commands } from './commands.ts';
import { Engine } from './engine.ts';
import { PILLAR_LABEL, tweakModal } from './ui.ts';

const APPROVE_WORDS = /^(approve|approved|post it|ship it|publish|publish it|yes|lgtm|go)[.! ]*$/i;
const HELP = [
  'Type any idea here and I will draft a post about it, e.g. *"a post about the new Wynberg trains"*.',
  'Each draft opens in its own thread: reply there with changes, or say **approve** to post it.',
  'I also draft on my own every Monday, Wednesday and Friday at 07:00.',
  'Commands: `/idea`, `/override`, `/queue`, `/draft-now`, `/platforms`.',
].join('\n');
const FRESH_NOTE = 'Start over with a completely different angle: a new hook, a new headline and the other theme.';

export function createBot() {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
    partials: [Partials.Channel],
  });
  const engine = new Engine(client);
  let ownerId = config.discord.ownerId;
  const isOwner = (id: string) => id === ownerId;

  client.once(Events.ClientReady, async (c) => {
    const guild = await c.guilds.fetch(config.discord.guildId());
    if (!ownerId) ownerId = guild.ownerId;
    await c.application.commands.set(commands, guild.id);
    console.log(`Discord: signed in as ${c.user.tag} in "${guild.name}"; commands registered; approver ${ownerId}`);
  });

  client.on(Events.InteractionCreate, async (i: Interaction) => {
    try {
      if ((i.isButton() || i.isModalSubmit() || i.isChatInputCommand()) && !isOwner(i.user.id)) {
        await i.reply({ content: 'Only the founder can do that.', flags: MessageFlags.Ephemeral });
        return;
      }
      if (i.isButton()) await onButton(i);
      else if (i.isModalSubmit()) await onModal(i);
      else if (i.isChatInputCommand()) await onCommand(i);
    } catch (e) {
      console.error('interaction:', e);
      if (i.isRepliable() && !i.replied && !i.deferred) {
        await i.reply({ content: `⚠️ ${(e as Error).message}`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  });

  async function onButton(i: ButtonInteraction) {
    const [action, idText, versionText] = i.customId.split(':');
    const post = posts.get(Number(idText));
    if (!post) return i.reply({ content: 'That post no longer exists.', flags: MessageFlags.Ephemeral });

    if (action === 'retry') {
      await i.deferUpdate();
      return engine.retryFailed(post.id);
    }
    if (action === 'redraft') {
      await i.deferUpdate();
      return engine.redraft(post.id, null);
    }
    if (Number(versionText) !== post.version) {
      return i.reply({ content: `That's v${versionText}; the latest is v${post.version}, further down the thread.`, flags: MessageFlags.Ephemeral });
    }
    if (post.status !== 'pending') {
      return i.reply({ content: `This post is ${post.status}.`, flags: MessageFlags.Ephemeral });
    }

    switch (action) {
      case 'approve':
        await i.deferUpdate();
        return engine.approve(post.id);
      case 'tweak':
        return i.showModal(tweakModal(post));
      case 'fresh':
        await i.reply(`🔁 Trying a fresh angle for v${post.version + 1}…`);
        return engine.redraft(post.id, FRESH_NOTE);
      case 'skip':
        await i.deferUpdate();
        return engine.skip(post.id);
    }
  }

  async function onModal(i: ModalSubmitInteraction) {
    const [, idText, versionText] = i.customId.split(':');
    const post = posts.get(Number(idText));
    if (!post || post.status !== 'pending' || Number(versionText) !== post.version) {
      return i.reply({ content: 'That version has moved on; reply in the thread instead.', flags: MessageFlags.Ephemeral });
    }
    const note = i.fields.getTextInputValue('note').trim();
    await i.reply(`✏️ “${note}”\nWorking on v${post.version + 1}…`);
    await engine.redraft(post.id, note);
  }

  // In the channel, anything the founder types is an idea for a post: it starts a draft.
  // In a post's thread it is feedback on that draft; "approve" / "post it" publishes.
  client.on(Events.MessageCreate, async (m: Message) => {
    if (m.author.bot) return;
    const text = m.content.trim();
    if (!text) return;

    if (!m.channel.isThread()) {
      if (m.channelId !== config.discord.channelId()) return;
      if (!isOwner(m.author.id)) {
        await m.reply(`Only <@${ownerId}> can ask me for posts.`).catch(() => {});
        return;
      }
      if (/^(hi|hello|hey|help|\?)[.!? ]*$/i.test(text)) {
        await m.reply(HELP).catch(() => {});
        return;
      }
      if (/^connect (x|twitter)[.! ]*$/i.test(text)) {
        try {
          await m.reply(`Open this while signed in to X as the Commuttr account, then tap **Authorize app** (the link works once, for 15 minutes):\n<${xConnectLink()}>`);
        } catch (e) {
          await m.reply(`⚠️ ${(e as Error).message}`).catch(() => {});
        }
        return;
      }
      try {
        await m.react('💡').catch(() => {});
        await m.reply('On it. The draft opens in a new thread in a minute; reply there to change it.');
        await engine.start(today(), 'idea', { pillar: 'custom', topic: text });
      } catch (e) {
        console.error('channel message:', e);
        await m.reply(`⚠️ Couldn't start that draft: ${(e as Error).message.slice(0, 1500)}`).catch(() => {});
      }
      return;
    }

    if (!isOwner(m.author.id)) return;
    const post = posts.byThread(m.channel.id);
    if (!post) return;
    if (post.status === 'drafting' && !engine.isBusy(post.id)) {
      // The last attempt failed and nothing is running: this note starts the next try.
      await m.react('✏️').catch(() => {});
      await engine.redraft(post.id, text);
      return;
    }
    if (post.status !== 'pending') {
      if (post.status === 'drafting') await m.reply('Still writing the next version; I’ll take this into account after it lands. Send it again then.');
      return;
    }
    try {
      if (APPROVE_WORDS.test(text)) {
        await m.react('✅').catch(() => {});
        return await engine.approve(post.id);
      }
      await m.react('✏️').catch(() => {});
      await engine.redraft(post.id, text);
    } catch (e) {
      console.error('thread message:', e);
    }
  });

  async function onCommand(i: ChatInputCommandInteraction) {
    switch (i.commandName) {
      case 'idea': {
        const topic = i.options.getString('topic', true);
        const facts = i.options.getString('facts') ?? undefined;
        const palette = (i.options.getString('colour') as Palette | null) ?? undefined;
        const layout = (i.options.getString('layout') as Layout | null) ?? undefined;
        await i.reply({ content: `💡 On it. The draft will open in a new thread.`, flags: MessageFlags.Ephemeral });
        await engine.start(today(), 'idea', { pillar: 'custom', topic, facts, prefer: { palette, layout } });
        return;
      }
      case 'override': {
        const date = parseDay(i.options.getString('day', true));
        if (!date) return i.reply({ content: 'I couldn’t read that day. Try "wed", "friday", "tomorrow" or 2026-12-09.', flags: MessageFlags.Ephemeral });
        if (date < today()) return i.reply({ content: 'That day has passed.', flags: MessageFlags.Ephemeral });
        overrides.set(date, i.options.getString('topic', true));
        const already = posts.scheduledFor(date);
        const note = already
          ? `\nThat day's post is already drafted, so this takes effect only if you run \`/draft-now\` again.`
          : isPostDay(date)
            ? ''
            : `\n${pretty(date)} is not a usual post day; it will get a post anyway.`;
        return i.reply({ content: `📌 ${pretty(date)} at ${config.schedule.time}: your topic replaces the usual post.${note}`, flags: MessageFlags.Ephemeral });
      }
      case 'unoverride': {
        const date = parseDay(i.options.getString('day', true));
        const ok = date ? overrides.remove(date) : false;
        return i.reply({ content: ok ? `Removed. ${pretty(date!)} is back to its usual post.` : 'No override on that day.', flags: MessageFlags.Ephemeral });
      }
      case 'queue': {
        const start = today();
        const lines: string[] = [];
        for (let n = 0; n < 14; n++) {
          const d = addDays(start, n);
          const ov = overrides.get(d);
          const done = posts.scheduledFor(d);
          if (!ov && !isPostDay(d)) continue;
          const what = ov ? `📌 ${ov}` : PILLAR_LABEL[pillarFor(dayOfWeek(d))] ?? 'rotating';
          lines.push(`**${pretty(d)}** · ${what}${done ? ` · *${done.status}*` : ''}`);
        }
        return i.reply({
          content: `Drafts land at **${config.schedule.time}** (${config.schedule.timezone}).\n${lines.join('\n') || 'Nothing scheduled.'}`,
          flags: MessageFlags.Ephemeral,
        });
      }
      case 'draft-now': {
        await i.reply({ content: '⏩ Drafting now. It opens in a new thread.', flags: MessageFlags.Ephemeral });
        await engine.runSlot(today(), { force: true });
        return;
      }
      case 'platforms': {
        const on = configuredPublishers().map((p) => p.name);
        const lines = publishers.map((p) => `${on.includes(p.name) ? '🟢' : '⚪'} ${p.name}`);
        return i.reply({
          content: `${lines.join('\n')}${config.dryRun ? '\n\n🧪 DRY_RUN is on: approving posts nowhere.' : ''}`,
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  }

  return { client, engine, login: () => client.login(config.discord.token()) };
}
