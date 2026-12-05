import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { pretty } from '../dates.ts';
import type { Post } from '../db.ts';
import type { PublishResult } from '../publish/index.ts';

const ORANGE = 0xff4a1c;

export const PILLAR_LABEL: Record<string, string> = {
  showdown: 'Route showdown',
  tip: 'Commuter tip',
  spotlight: 'Product spotlight',
  custom: 'Your idea',
};

export function title(post: Post): string {
  const what = post.source === 'override' ? `Override: ${PILLAR_LABEL.custom}` : PILLAR_LABEL[post.brief.pillar];
  return `${pretty(post.slotDate)} · ${what}`;
}

export function draftMessage(post: Post, png: Buffer) {
  const d = post.draft!;
  const file = new AttachmentBuilder(png, { name: `commuttr-${post.slotDate}-v${post.version}.png` });
  const embed = new EmbedBuilder()
    .setColor(ORANGE)
    .setTitle(`Draft v${post.version} · ${title(post)}`)
    .setDescription(d.caption.slice(0, 4000))
    .addFields(
      { name: 'X', value: d.xCaption.slice(0, 1024) },
      { name: 'Hashtags', value: d.hashtags.join(' ') || '—', inline: true },
      { name: 'Look', value: `${d.card.layout} · ${d.card.palette}`, inline: true },
      ...(d.card.photoId ? [{ name: 'Photo', value: (d.card.photoCredit ?? 'Your own photo') + (d.card.photoId.startsWith('pexels:') ? ` · pexels.com/photo/${d.card.photoId.slice(7)}` : ''), inline: true }] : []),
    )
    .setImage(`attachment://${file.name}`)
    .setFooter({ text: 'Approve to post everywhere · Tweak, or just reply in this thread with what to change' });
  return { embeds: [embed], files: [file], components: [buttons(post)] };
}

export function buttons(post: Post, disabled = false) {
  const id = (action: string) => `${action}:${post.id}:${post.version}`;
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(id('approve')).setLabel('Approve & publish').setEmoji('✅').setStyle(ButtonStyle.Success).setDisabled(disabled),
    new ButtonBuilder().setCustomId(id('tweak')).setLabel('Tweak').setEmoji('✏️').setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId(id('fresh')).setLabel('Fresh angle').setEmoji('🔁').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId(id('skip')).setLabel('Skip').setStyle(ButtonStyle.Danger).setDisabled(disabled),
  );
}

export function tweakModal(post: Post) {
  return new ModalBuilder()
    .setCustomId(`tweak-modal:${post.id}:${post.version}`)
    .setTitle(`What should change in v${post.version}?`)
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('note')
          .setLabel('Your note')
          .setPlaceholder('e.g. orange look, a different photo, a photo of someone at a bus stop, shorter caption, lead with the time saved')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(1000),
      ),
    );
}

export function resultsText(results: PublishResult[], dryRun: boolean): string {
  if (!results.length) {
    return 'Approved. No platforms are connected yet, so nothing was posted: the caption above and the image are ready to copy. Add keys to `.env` to post automatically (see the README).';
  }
  const lines = results.map((r) =>
    r.ok ? `✅ **${r.platform}**${r.url ? ` · <${r.url}>` : ''}${r.error ? ` (${r.error})` : ''}` : `❌ **${r.platform}**: ${r.error}`,
  );
  const failed = results.filter((r) => !r.ok).length;
  const head = dryRun ? '🧪 Dry run: nothing was posted.' : failed ? `Posted with ${failed} failure${failed > 1 ? 's' : ''}.` : 'Published 🎉';
  return `${head}\n${lines.join('\n')}`;
}

export function retryButton(postId: number) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`retry:${postId}:0`).setLabel('Retry the failed ones').setEmoji('🔁').setStyle(ButtonStyle.Primary),
  );
}

export function redraftButton(postId: number) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`redraft:${postId}:0`).setLabel('Try again').setEmoji('🔁').setStyle(ButtonStyle.Primary),
  );
}
