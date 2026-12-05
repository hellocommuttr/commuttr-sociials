/**
 * Renders cards to out/ without Discord, to check the look.
 *
 *   npm run preview            sample text, real Commuttr data, both themes
 *   npm run preview -- --ai    the full generator (needs GEMINI_API_KEY): one draft per pillar
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../src/config.ts';
import { corridors } from '../src/data/corridors.ts';
import { showdownBrief } from '../src/data/commuttr.ts';
import { renderCard, closeRenderer } from '../src/render/render.ts';
import type { CardSpec, Theme } from '../src/types.ts';

mkdirSync(config.outDir, { recursive: true });

async function save(name: string, card: CardSpec) {
  const file = join(config.outDir, `${name}.png`);
  writeFileSync(file, await renderCard(card));
  console.log('wrote', file);
}

async function samples() {
  const brief = await showdownBrief(corridors[0].from, corridors[0].to);
  for (const theme of ['daylight', 'obsidian'] as Theme[]) {
    if (brief?.showdown) {
      await save(`showdown-${theme}`, {
        kind: 'showdown',
        theme,
        eyebrow: 'Monday route check',
        headline: 'Bellville to town before 8? The train wins.',
        badge: undefined,
        ...brief.showdown,
      });
    }
    await save(`tip-${theme}`, {
      kind: 'tip',
      theme,
      eyebrow: 'Commuter tip',
      headline: 'Miss the 07:15? Know your next two rides.',
      body: 'Save your usual trip and Commuttr lines up the next departures for you, train and bus side by side.',
      points: ['Save your home and work stops', 'Check the next two departures', 'Have a plan B before you leave'],
    });
    await save(`spotlight-${theme}`, {
      kind: 'spotlight',
      theme,
      eyebrow: 'New in Commuttr',
      headline: 'Journeys with a change, worked out for you.',
      body: 'No direct bus? Commuttr finds the trip with one change, where to change, and how long you wait.',
      points: ['Train, MyCiTi and Golden Arrow together', 'Where to change and how far to walk', 'Every ride’s fare where it is published'],
      badge: 'Free on app.commuttr.co.za',
    });
  }
}

async function withAi() {
  const { generateDraft } = await import('../src/content/generate.ts');
  const { scheduledBrief } = await import('../src/content/pillars.ts');
  for (const pillar of ['showdown', 'tip', 'spotlight'] as const) {
    const brief = await scheduledBrief(pillar);
    const draft = await generateDraft(brief, []);
    await save(`ai-${pillar}`, draft.card);
    console.log(`\n--- ${pillar} ---\n${draft.caption}\n\nX: ${draft.xCaption}\n${draft.hashtags.join(' ')}\n`);
  }
}

try {
  await (process.argv.includes('--ai') ? withAi() : samples());
} finally {
  await closeRenderer();
}
