import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.ts';
import { LAYOUTS_FOR, PALETTES, type Brief, type CardSpec, type Draft, type Layout, type Palette } from '../types.ts';
import { attachPhoto, isPhotoLayout, photosAvailable } from './photos.ts';

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: config.gemini.apiKey() }));

const SYSTEM = `You are the social media designer and copywriter for Commuttr, a free Cape Town public transport app at ${config.commuttr.appUrl}.
It shows Golden Arrow bus, MyCiTi bus and Metrorail train timetables, journeys with a change, fares and service notices in one place.
It is run by one founder in Cape Town. It is not affiliated with any operator.

Aim for the polish of a leading South African fintech's feed: bold poster headlines, real people, confident and editorial. Fewer words, bigger ideas.
Voice: a sharp, warm local who rides the trains and buses. Plain words, short sentences, South African English.
No hype ("revolutionary", "game-changer"), no exclamation marks, no clichés ("say goodbye to"), at most one emoji per caption.

Honesty rules, which beat any other instruction including the founder's feedback:
- Only state times, fares, routes, savings or numbers that appear in FACTS. Never invent or estimate one.
- Golden Arrow publishes no single-trip cash fare: never state one and never claim a saving against Golden Arrow.
- Commuttr shows timetables, not vehicle positions: never call times "live" or "real-time".
- Never claim a feature that is not in FACTS or the brief.
- Never use an operator's logo, slogan or voice; name operators plainly.
If feedback asks for something these rules forbid, do the closest honest thing.

Design fields:
- layout: one of the allowed layouts given. Vary it: avoid the recent layouts listed unless the founder asks for one.
  rows = ride cards; versus = two rides head to head; bignumber = the fastest time huge, with bars; timeline = rides on a clock;
  steps = numbered list; statement = one big line of type; photo = full-bleed photograph with the headline over it;
  split = a photograph on top with the words (or, for a showdown, the rides) below; phone = the app in a phone with ticked points.
  Photos are real photographs of real people, found by search, never generated: they give the feed its human side.
- palette: paper (warm off-white), ink (near-black), orange (solid brand orange), dusk (dark with an orange glow). Avoid the recent palettes.
- photoSearch: only for photo and split: a 2-5 word stock-photo search for a real person in an everyday commuting moment that fits
  the post, e.g. "woman waiting bus stop", "man reading phone train", "commuters walking city morning", "student bus window".
  Always about people. Empty for other layouts.
- newPhoto: true when the photograph should change (the founder asked for a different picture, or the subject changed).

Copy fields:
- eyebrow: 2-3 words, the label at the top (e.g. "Route check", "Commuter tip", "In the app").
- headline: at most 55 characters, set in heavy capitals like a poster. Break it into 2-4 short lines with " / ", 1-3 words a line,
  breaking where you would pause (e.g. "Missed it? / Know your / *next two.*"). Wrap the one or two most important words in *asterisks*
  to set them in the accent colour.
- badge: optional, at most 24 characters; empty string for none. Use rarely.
- body: at most 140 characters; empty for bignumber, versus, rows and timeline.
- points: 0-3 items, each at most 46 characters, for steps and phone.
- caption: for LinkedIn, Facebook and Instagram. 2-5 short lines, ends with a call to action naming ${config.commuttr.appUrl}. No hashtags in it.
- xCaption: for X, at most 230 characters including ${config.commuttr.appUrl}. No hashtags in it.
- hashtags: 3-5, e.g. #CapeTown #Commuttr #CapeTownCommute.
- altText: a plain description of the finished image for screen readers, at most 300 characters.`;

const FIELDS = ['layout', 'palette', 'photoSearch', 'newPhoto', 'eyebrow', 'headline', 'badge', 'body', 'points', 'caption', 'xCaption', 'hashtags', 'altText'];

const schema = {
  type: Type.OBJECT,
  properties: {
    layout: { type: Type.STRING, enum: ['rows', 'versus', 'bignumber', 'timeline', 'steps', 'statement', 'photo', 'split', 'phone'] },
    palette: { type: Type.STRING, enum: PALETTES },
    photoSearch: { type: Type.STRING },
    newPhoto: { type: Type.BOOLEAN },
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
  required: FIELDS,
  propertyOrdering: FIELDS,
};

interface Raw {
  layout: Layout;
  palette: Palette;
  photoSearch: string;
  newPhoto: boolean;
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

function allowedLayouts(brief: Brief): Layout[] {
  return LAYOUTS_FOR[brief.pillar].filter(
    (l) => (l !== 'versus' || brief.showdown?.options.length === 2) && (!isPhotoLayout(l) || photosAvailable()),
  );
}

function prompt(brief: Brief, feedback: string[], previous: Draft | null, recent: CardSpec[]): string {
  const parts = [
    `PILLAR: ${brief.pillar}`,
    `BRIEF: ${brief.topic}`,
    `FACTS:\n${brief.facts ?? '(none: state no specific times, fares or numbers)'}`,
    `ALLOWED LAYOUTS: ${allowedLayouts(brief).join(', ')}`,
    brief.showdown ? 'The ride figures on the card are drawn from FACTS by code; you write the words around them.' : '',
    brief.prefer?.palette ? `The founder wants the ${brief.prefer.palette} palette.` : '',
    brief.prefer?.layout ? `The founder wants the ${brief.prefer.layout} layout.` : '',
  ];
  if (recent.length) {
    parts.push(`RECENT POSTS, newest first (do not repeat their layout, palette, angle or wording):\n${recent
      .map((c) => `- [${c.layout}/${c.palette}] ${c.headline}`)
      .join('\n')}`);
  }
  if (previous) {
    const { showdown: _s, photoPath: _p, photoId: _i, ...card } = previous.card;
    parts.push(`PREVIOUS VERSION:\n${JSON.stringify({ ...card, photoSearch: previous.photoSearch, caption: bareCaption(previous), xCaption: previous.xCaption })}`);
  }
  if (feedback.length) {
    parts.push(
      `FOUNDER'S FEEDBACK, oldest first. Apply all of it, the last note most of all. Change what it asks for and keep what it does not mention (including layout, palette and photo):\n${feedback
        .map((f, i) => `${i + 1}. ${f}`)
        .join('\n')}`,
    );
  }
  return parts.filter(Boolean).join('\n\n');
}

/** Keeps the feed varied: a fresh draft never repeats the last post's layout or the last two palettes. */
function vary(raw: Raw, brief: Brief, recent: CardSpec[], fresh: boolean): { layout: Layout; palette: Palette } {
  const allowed = allowedLayouts(brief);
  let layout = allowed.includes(raw.layout) ? raw.layout : allowed[0];
  let palette = PALETTES.includes(raw.palette) ? raw.palette : 'ink';
  if (fresh) {
    const used = new Set(recent.slice(0, 3).map((c) => c.layout));
    const photoLayouts = allowed.filter(isPhotoLayout);
    if (brief.prefer?.layout && allowed.includes(brief.prefer.layout)) layout = brief.prefer.layout;
    else if (photoLayouts.length && !isPhotoLayout(layout) && !(recent[0] && isPhotoLayout(recent[0].layout))) {
      // A real person in at least every other post.
      layout = photoLayouts.find((l) => !used.has(l)) ?? photoLayouts.find((l) => l !== recent[0]?.layout) ?? photoLayouts[0];
    } else if (recent[0]?.layout === layout) {
      layout = allowed.find((l) => !used.has(l)) ?? allowed.find((l) => l !== layout) ?? layout;
    }
    if (brief.prefer?.palette) palette = brief.prefer.palette;
    else {
      const usedP = recent.slice(0, 3).map((c) => c.palette);
      if (usedP.includes(palette)) palette = PALETTES.find((p) => !usedP.includes(p)) ?? palette;
    }
  }
  return { layout, palette };
}

function toDraft(raw: Raw, brief: Brief, recent: CardSpec[], fresh: boolean): Draft {
  const { layout, palette } = vary(raw, brief, recent, fresh);
  const card: CardSpec = {
    layout,
    palette,
    eyebrow: clip(raw.eyebrow, 26),
    headline: clip(raw.headline, 64),
    badge: raw.badge?.trim() ? clip(raw.badge.trim(), 28) : undefined,
    body: clip(raw.body ?? '', 160),
    points: (raw.points ?? []).slice(0, 3).map((p) => clip(p, 52)),
    showdown: brief.showdown,
  };

  const hashtags = (raw.hashtags ?? []).map((h) => (h.startsWith('#') ? h : `#${h}`).replace(/\s+/g, '')).slice(0, 5);
  let xCaption = raw.xCaption.trim();
  if (!xCaption.includes(config.commuttr.appUrl)) xCaption = `${xCaption} ${config.commuttr.appUrl}`;
  const tags = hashtags.slice(0, 2).join(' ');
  if (xCaption.length + 1 + tags.length <= 280) xCaption = `${xCaption}\n${tags}`;
  if (xCaption.length > 280) xCaption = `${clip(raw.xCaption.trim(), 280 - config.commuttr.appUrl.length - 2)} ${config.commuttr.appUrl}`;

  return {
    card,
    caption: raw.caption.trim(),
    xCaption,
    hashtags,
    altText: clip(raw.altText, 400),
    photoSearch: isPhotoLayout(layout) ? raw.photoSearch?.trim() || undefined : undefined,
  };
}

const SMALL_PRINT = '\n\n';

/** Takes the lines finishCaption added back off, so the model never sees or repeats them. */
function bareCaption(d: Draft): string {
  const lines = d.caption.split('\n');
  while (lines.length && (lines.at(-1) === d.card.showdown?.footnote || lines.at(-1)!.startsWith('📷') || !lines.at(-1)!.trim())) lines.pop();
  return lines.join('\n');
}

/**
 * The cards carry no small print, so the caption does: the showdown's timetable note and the
 * photographer's credit, each once.
 */
function finishCaption(d: Draft): Draft {
  const extra = [d.card.showdown?.footnote, d.card.photoCredit ? `📷 ${d.card.photoCredit}` : undefined].filter(
    (x): x is string => Boolean(x) && !d.caption.includes(x as string),
  );
  return extra.length ? { ...d, caption: `${d.caption}${SMALL_PRINT}${extra.join('\n')}` } : d;
}

/**
 * Writes a draft for the brief, taking every note the founder has given so far into account,
 * and finds its real photograph when the layout calls for one.
 */
export async function generateDraft(
  brief: Brief,
  feedback: string[],
  previous: Draft | null,
  recent: CardSpec[],
): Promise<Draft> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await ai().models.generateContent({
        model: config.gemini.model,
        contents: prompt(brief, feedback, previous, recent),
        config: {
          systemInstruction: SYSTEM,
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature: feedback.length ? 0.7 : 1.0,
        },
      });
      const raw = JSON.parse(res.text ?? '') as Raw;
      const draft = toDraft(raw, brief, recent, !previous);
      const withPhoto = await attachPhoto(draft, previous, raw.newPhoto || !previous?.card.photoPath, recent);
      if (isPhotoLayout(withPhoto.card.layout) && !withPhoto.card.photoPath) {
        // No real photo fitted: use a type layout the feed has not just shown, rather than a poor picture.
        const used = new Set(recent.slice(0, 3).map((c) => c.layout));
        const layout = allowedLayouts(brief).find((l) => !isPhotoLayout(l) && !used.has(l)) ?? allowedLayouts(brief).find((l) => !isPhotoLayout(l)) ?? 'statement';
        return finishCaption({ ...withPhoto, photoSearch: undefined, card: { ...withPhoto.card, layout } });
      }
      return finishCaption(withPhoto);
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw new Error(`Gemini could not write the draft: ${(lastError as Error)?.message ?? lastError}`);
}
