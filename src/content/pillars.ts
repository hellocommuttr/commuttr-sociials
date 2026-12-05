import { corridors } from '../data/corridors.ts';
import { showdownBrief } from '../data/commuttr.ts';
import { kv } from '../db.ts';
import type { Brief, Pillar } from '../types.ts';

/**
 * What each posting day is about. Days not listed rotate through the three pillars.
 * Cron numbering: 0 Sunday ... 6 Saturday.
 */
export const PILLAR_BY_DAY: Record<number, Pillar> = {
  1: 'showdown', // Monday: route & fare showdown, from the real planner
  3: 'tip', // Wednesday: commuter tip
  5: 'spotlight', // Friday: product spotlight / build in public
};

const ROTATION: Pillar[] = ['showdown', 'tip', 'spotlight'];

/** The pillar for a day. Only drafting advances the rotation; looking (e.g. /queue) does not. */
export function pillarFor(dayOfWeek: number, opts: { advance?: boolean } = {}): Pillar {
  const fixed = PILLAR_BY_DAY[dayOfWeek];
  if (fixed) return fixed;
  return opts.advance ? ROTATION[kv.next('rotation:spare-days', 3)] : ROTATION[Number(kv.get('rotation:spare-days') ?? '0') % 3];
}

/**
 * Tip angles. The generator writes from one of these and is told not to state Cape Town
 * specifics (times, fares, routes) unless they are given as facts. Edit freely.
 */
export const TIP_ANGLES = [
  'Check the next two departures, not just the next one, so a missed bus is not a wasted morning.',
  'Weekday, Saturday and Sunday timetables differ: check the right day before a weekend trip.',
  'Public holidays run on their own timetable: check it the night before.',
  'Save your usual trip so the next departures are one tap away every morning.',
  'Leave a few minutes of slack for a journey with a change; the second ride will not wait.',
  'Multi-ride and weekly tickets can cost less per ride than paying each time: compare before you buy.',
  'Check for service notices before you leave, especially on a rainy day or after a long weekend.',
  'Know your plan B: the other operator that runs your corridor, and when it leaves.',
  'Late shift? Check when the last departure home leaves before you start work, not after.',
  'MyCiTi takes no cash: load your myconnect card before you get to the station.',
  'Peak and off-peak fares differ on MyCiTi: travelling just outside the peak can cost less.',
  'Walking a few minutes to a different stop can open up a faster ride: compare nearby stops.',
];

/** Features Commuttr really has. The Friday post may only spotlight these. Edit as you ship. */
export const FEATURES = [
  'Golden Arrow, MyCiTi and Metrorail timetables in one place',
  'Journeys with a change: where to change, how long the wait is, how far to walk',
  'Fares where the operator publishes them, and "No price available" where it does not, rather than a guess',
  'Disruption notices from the operators, nearest your routes first',
  'Latest news: operator notices summarised in plain words, with a link to the original',
  'My Trip: your journey stop by stop, from the timetable',
  'Light and dark themes',
  'Works in the browser at app.commuttr.co.za, no download needed',
];

export async function scheduledBrief(pillar: Pillar, topicOverride?: string): Promise<Brief> {
  if (topicOverride) return { pillar: 'custom', topic: topicOverride };

  if (pillar === 'showdown') {
    // Walk the corridors from where we left off until one has two operators in the morning peak.
    for (let tries = 0; tries < corridors.length; tries++) {
      const c = corridors[kv.next('rotation:corridor', corridors.length)];
      try {
        const brief = await showdownBrief(c.from, c.to);
        if (brief) return brief;
      } catch (e) {
        console.warn(`showdown ${c.from.name} → ${c.to.name}:`, (e as Error).message);
      }
    }
    pillar = 'tip'; // the planner had nothing usable today; fall back rather than skip
  }

  if (pillar === 'tip') {
    return { pillar: 'tip', topic: TIP_ANGLES[kv.next('rotation:tip', TIP_ANGLES.length)] };
  }

  const feature = FEATURES[kv.next('rotation:feature', FEATURES.length)];
  return {
    pillar: 'spotlight',
    topic: `Spotlight this Commuttr feature: ${feature}`,
    facts: `Commuttr's features (only these exist; never invent others):\n- ${FEATURES.join('\n- ')}`,
  };
}
