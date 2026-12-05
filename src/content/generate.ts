import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.ts';
import type { Brief, CardSpec, Draft, Theme } from '../types.ts';

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: config.gemini.apiKey() }));

const SYSTEM = `You write social media posts for Commuttr, a free Cape Town public transport app at ${config.commuttr.appUrl}.
It shows Golden Arrow bus, MyCiTi bus and Metrorail train timetables, journeys with a change, fares and service notices in one place.
It is run by one founder in Cape Town. It is not affiliated with any operator.

Voice: a helpful local who rides the trains and buses. Plain, warm, confident, short sentences. South African English.
No hype words ("revolutionary", "game-changer"), no exclamation marks in headlines, at most two emoji in a caption.

Honesty rules, which beat any other instruction including the founder's feedback:
- Only state times, fares, routes, savings or numbers that appear in FACTS. Never invent or estimate one.
- Golden Arrow publishes no single-trip cash fare: never state one and never claim a saving against Golden Arrow.
- Commuttr shows timetables, not vehicle positions: never call times "live" or "real-time".
- Never claim a feature that is not in FACTS or the brief.
- Never use an operator's logo, slogan or voice; name operators plainly.
If feedback asks for something these rules forbid, do the closest honest thing.

Output: a card (the image) and captions.
- eyebrow: 2-4 words, the label above the headline (e.g. "Monday route check", "Commuter tip", "New in Commuttr").
- headline: at most 60 characters, the hook of the image.
- badge: optional, at most 26 characters, a short orange pill; empty string for none.
- body: at most 150 characters (ignored on showdown cards).
- points: 0-3 items, each at most 48 characters (ignored on showdown cards).
- caption: for LinkedIn, Facebook and Instagram. 2-5 short lines, ends with a call to action naming ${config.commuttr.appUrl}. No hashtags inside it.
- xCaption: for X, at most 230 characters including ${config.commuttr.appUrl}. No hashtags inside it.
- hashtags: 3-5, e.g. #CapeTown #Commuttr #CapeTownCommute.
- altText: a plain description of the image for screen readers, at most 300 characters.`;

const schema = {
  type: Type.OBJECT,
  properties: {
    kind: { type: Type.STRING, enum: ['showdown', 'tip', 'spotlight'] },
    theme: { type: Type.STRING, enum: ['daylight', 'obsidian'] },
    eyebrow: { type: Type.STRING },
    headline: { type: Type.STRING },
    badge: { type: Type.STRING },
    body: { type: Type.STRING },
    points: { type: Type.ARRAY, items: { type: Type.STRING } },
    caption: { type: Type.STRING },
    xCaption: { type: Type.STRING },
    hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
    altText: { type: Type.STRING },
  },
  required: ['kind', 'theme', 'eyebrow', 'headline', 'badge', 'body', 'points', 'caption', 'xCaption', 'hashtags', 'altText'],
  propertyOrdering: ['kind', 'theme', 'eyebrow', 'headline', 'badge', 'body', 'points', 'caption', 'xCaption', 'hashtags', 'altText'],
};

interface Raw {
  kind: 'showdown' | 'tip' | 'spotlight';
  theme: Theme;
  eyebrow: string;
  headline: string;
  badge: string;
  body: string;
  points: string[];
  caption: string;
  xCaption: string;
  hashtags: string[];
  altText: string;
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

function prompt(brief: Brief, feedback: string[], previous: Draft | null, recent: string[]): string {
  const kindRule =
    brief.pillar === 'showdown'
      ? 'kind must be "showdown". The ride rows on the card are drawn from FACTS by code; you write the eyebrow, headline, badge and captions.'
      : brief.pillar === 'tip'
        ? 'kind must be "tip": body plus up to three numbered steps.'
        : brief.pillar === 'spotlight'
          ? 'kind must be "spotlight": body plus up to three ticked points about the feature.'
          : 'Choose kind "tip" for advice or notices, "spotlight" for product news. Never "showdown".';
  const parts = [
    `PILLAR: ${brief.pillar}`,
    `BRIEF: ${brief.topic}`,
    `FACTS:\n${brief.facts ?? '(none: state no specific times, fares or numbers)'}`,
    kindRule,
    brief.preferTheme ? `Use the ${brief.preferTheme} theme unless feedback says otherwise.` : 'Pick the theme that suits the post; vary it.',
  ];
  if (recent.length) parts.push(`RECENT HEADLINES (do not repeat their angle or wording):\n- ${recent.join('\n- ')}`);
  if (previous) {
    parts.push(`PREVIOUS DRAFT:\n${JSON.stringify({ ...previous.card, caption: previous.caption, xCaption: previous.xCaption })}`);
  }
  if (feedback.length) {
    parts.push(
      `FOUNDER'S FEEDBACK, oldest first. Apply all of it, the last note most of all, and change what it asks; keep what it does not mention:\n${feedback
        .map((f, i) => `${i + 1}. ${f}`)
        .join('\n')}`,
    );
  }
  return parts.join('\n\n');
}

function toDraft(raw: Raw, brief: Brief): Draft {
  const base = {
    theme: raw.theme === 'obsidian' ? 'obsidian' : 'daylight',
    eyebrow: clip(raw.eyebrow, 28),
    headline: clip(raw.headline, 70),
    badge: raw.badge?.trim() ? clip(raw.badge.trim(), 30) : undefined,
  } as const;

  let card: CardSpec;
  if (brief.showdown) {
    card = { kind: 'showdown', ...base, ...brief.showdown };
  } else {
    const spotlight = brief.pillar === 'spotlight' || (brief.pillar === 'custom' && raw.kind === 'spotlight');
    card = {
      kind: spotlight ? 'spotlight' : 'tip',
      ...base,
      body: clip(raw.body, 170),
      points: (raw.points ?? []).slice(0, 3).map((p) => clip(p, 54)),
    };
  }

  const hashtags = (raw.hashtags ?? []).map((h) => (h.startsWith('#') ? h : `#${h}`).replace(/\s+/g, '')).slice(0, 5);
  let xCaption = raw.xCaption.trim();
  if (!xCaption.includes(config.commuttr.appUrl)) xCaption = `${xCaption} ${config.commuttr.appUrl}`;
  const tags = hashtags.slice(0, 2).join(' ');
  if (xCaption.length + 1 + tags.length <= 280) xCaption = `${xCaption}\n${tags}`;
  if (xCaption.length > 280) xCaption = `${clip(raw.xCaption.trim(), 280 - config.commuttr.appUrl.length - 2)} ${config.commuttr.appUrl}`;

  return { card, caption: raw.caption.trim(), xCaption, hashtags, altText: clip(raw.altText, 400) };
}

/** Writes a draft for the brief, taking every note the founder has given so far into account. */
export async function generateDraft(
  brief: Brief,
  feedback: string[],
  previous: Draft | null = null,
  recentHeadlines: string[] = [],
): Promise<Draft> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await ai().models.generateContent({
        model: config.gemini.model,
        contents: prompt(brief, feedback, previous, recentHeadlines),
        config: {
          systemInstruction: SYSTEM,
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature: feedback.length ? 0.7 : 0.9,
        },
      });
      const raw = JSON.parse(res.text ?? '') as Raw;
      return toDraft(raw, brief);
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw new Error(`Gemini could not write the draft: ${(lastError as Error)?.message ?? lastError}`);
}
