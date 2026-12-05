/**
 * Renders cards to out/ without Discord, to check the look.
 *
 *   npm run preview              every layout once, sample words, real planner data
 *   npm run preview -- --photo   the same, plus the photo layouts with a real photo (PEXELS_API_KEY or PHOTOS_DIR, and GEMINI_API_KEY)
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

  await save('1-rows-ink', { ...base, layout: 'rows', palette: 'ink', eyebrow: 'Route check', headline: 'Khayelitsha / to town. *Three* / *ways in.*', showdown: three });
  await save('2-versus-paper', { ...base, layout: 'versus', palette: 'paper', eyebrow: 'Route check', headline: 'Bellville / to town. / *Train or bus?*', showdown: two });
  await save('3-bignumber-orange', { ...base, layout: 'bignumber', palette: 'orange', eyebrow: 'Route check', headline: 'Bellville to the CBD, before 8', showdown: two });
  await save('4-timeline-dusk', { ...base, layout: 'timeline', palette: 'dusk', eyebrow: 'Route check', headline: 'Same trip. / *Three clocks.*', showdown: three });
  await save('5-steps-paper', {
    ...base,
    layout: 'steps',
    palette: 'paper',
    eyebrow: 'Commuter tip',
    headline: 'Missed it? / Know your / *next two.*',
    body: 'One missed bus should not cost you the morning.',
    points: ['Save your usual trip', 'Check the next two departures', 'Know the other operator on your route'],
  });
  await save('6-statement-orange', {
    ...base,
    layout: 'statement',
    palette: 'orange',
    eyebrow: 'Commuter tip',
    headline: 'Sunday runs / on a *different* / timetable.',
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
    const { findPhoto } = await import('../src/content/photos.ts');
    const shots = [
      { search: 'woman waiting bus stop', layout: 'photo', post: 'The 07:15 is not your only way in. Know the next two rides.' },
      { search: 'commuters train station', layout: 'split', post: 'Khayelitsha to town, three ways in, a commuter on the platform' },
      { search: 'man reading phone street', layout: 'split', post: 'Plan tomorrow tonight, a rider checking his phone' },
    ];
    const got: Awaited<ReturnType<typeof findPhoto>>[] = [];
    for (const shot of shots) {
      const p = await findPhoto(shot.search, shot.post, shot.layout, got.flatMap((g) => (g?.photoId ? [g.photoId] : [])));
      if (!p) console.log('no photo fitted:', shot.search);
      got.push(p);
    }
    if (got[0]) await save('8-photo-ink', { ...base, ...got[0], layout: 'photo', palette: 'ink', eyebrow: 'Commuter tip', headline: 'The 07:15 / is not your / *only* way in.', body: 'Know the next two rides before you leave home.' });
    if (got[1]) await save('9-split-paper-showdown', { ...base, ...got[1], layout: 'split', palette: 'paper', eyebrow: 'Route check', headline: 'Khayelitsha / to town. *Three* / *ways in.*', showdown: three });
    if (got[2]) await save('10-split-dusk', {
      ...base,
      ...got[2],
      layout: 'split',
      palette: 'dusk',
      eyebrow: 'Commuter tip',
      headline: "Plan tomorrow's / ride *tonight.*",
      body: 'Two minutes after supper saves ten at the stop.',
    });
    if (got[1]) await save('11-split-orange-two', { ...base, ...got[1], layout: 'split', palette: 'orange', eyebrow: 'Route check', headline: 'Bellville / to town. / *Train or bus?*', showdown: two });
  }
}

async function withAi() {
  const { generateDraft } = await import('../src/content/generate.ts');
  const { scheduledBrief } = await import('../src/content/pillars.ts');
  const recent: CardSpec[] = [];
  const pillars = ['showdown', 'tip', 'spotlight', 'showdown', 'tip', 'spotlight'] as const;
  for (const [i, pillar] of pillars.entries()) {
    const draft = await generateDraft(await scheduledBrief(pillar), [], null, recent);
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
