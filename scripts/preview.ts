/**
 * Renders cards to out/ without Discord, to check the look.
 *
 *   npm run preview              every layout once, sample words, real planner data
 *   npm run preview -- --photo   the same, plus a generated photograph (needs GEMINI_API_KEY)
 *   npm run preview -- --ai      the full writer, several drafts in a row (needs GEMINI_API_KEY)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../src/config.ts';
import { corridors } from '../src/data/corridors.ts';
import { showdownBrief } from '../src/data/commuttr.ts';
import { renderCard, closeRenderer } from '../src/render/render.ts';
import type { CardSpec } from '../src/types.ts';

mkdirSync(config.outDir, { recursive: true });

async function save(name: string, card: CardSpec) {
  const file = join(config.outDir, `${name}.png`);
  writeFileSync(file, await renderCard(card));
  console.log('wrote', file);
}

async function samples() {
  const two = (await showdownBrief(corridors[0].from, corridors[0].to))!.showdown!; // Bellville: train vs bus
  const three = (await showdownBrief(corridors[1].from, corridors[1].to))!.showdown!; // Khayelitsha: three operators
  const base = { badge: undefined, body: '', points: [] as string[] };

  await save('1-rows-ink', { ...base, layout: 'rows', palette: 'ink', eyebrow: 'Route check', headline: 'Khayelitsha to town: *three ways* in', showdown: three });
  await save('2-versus-paper', { ...base, layout: 'versus', palette: 'paper', eyebrow: 'Route check', headline: 'Bellville to town. *Train or bus?*', showdown: two });
  await save('3-bignumber-orange', { ...base, layout: 'bignumber', palette: 'orange', eyebrow: 'Route check', headline: 'Bellville to the CBD, before 8', showdown: two });
  await save('4-timeline-dusk', { ...base, layout: 'timeline', palette: 'dusk', eyebrow: 'Route check', headline: 'Same trip. *Three clocks.*', showdown: three });
  await save('5-steps-paper', {
    ...base,
    layout: 'steps',
    palette: 'paper',
    eyebrow: 'Commuter tip',
    headline: 'Missed it? Know your *next two*.',
    body: 'One missed bus should not cost you the morning.',
    points: ['Save your usual trip', 'Check the next two departures', 'Know the other operator on your route'],
  });
  await save('6-statement-orange', {
    ...base,
    layout: 'statement',
    palette: 'orange',
    eyebrow: 'Commuter tip',
    headline: 'Sunday runs on a *different* timetable.',
    body: 'Check the right day before a weekend trip.',
  });
  await save('7-phone-dusk', {
    ...base,
    layout: 'phone',
    palette: 'dusk',
    eyebrow: 'In the app',
    headline: 'Train, MyCiTi and Golden Arrow. *One search.*',
    points: ['Every operator side by side', 'Journeys with a change', 'Fares where they are published'],
  });

  if (process.argv.includes('--photo')) {
    const { generatePhoto } = await import('../src/content/photo.ts');
    const photoPath = await generatePhoto('A commuter on a Cape Town train platform at sunrise, Table Mountain in soft haze behind', 'preview-photo');
    await save('8-photo', {
      ...base,
      layout: 'photo',
      palette: 'ink',
      eyebrow: 'Commuter tip',
      headline: 'The 07:15 is not your *only* way in.',
      body: 'Know the next two rides before you leave home.',
      photoPath,
    });
  }
}

async function withAi() {
  const { generateDraft } = await import('../src/content/generate.ts');
  const { scheduledBrief } = await import('../src/content/pillars.ts');
  const recent: CardSpec[] = [];
  const pillars = ['showdown', 'tip', 'spotlight', 'showdown', 'tip', 'spotlight'] as const;
  for (const [i, pillar] of pillars.entries()) {
    const draft = await generateDraft(await scheduledBrief(pillar), [], null, recent, `ai-${i}`);
    recent.unshift(draft.card);
    await save(`ai-${i + 1}-${pillar}-${draft.card.layout}-${draft.card.palette}`, draft.card);
    console.log(`\n--- ${pillar} (${draft.card.layout} / ${draft.card.palette}) ---\n${draft.caption}\n\nX: ${draft.xCaption}\n`);
  }
}

try {
  await (process.argv.includes('--ai') ? withAi() : samples());
} finally {
  await closeRenderer();
}
