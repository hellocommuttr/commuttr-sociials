/** The colour mood of a card. Rotated so the feed never shows the same look twice in a row. */
export type Palette = 'paper' | 'ink' | 'orange' | 'dusk';
export const PALETTES: Palette[] = ['paper', 'ink', 'orange', 'dusk'];

/**
 * Layout families. Each pillar may use several, so posts about the same kind of thing
 * still look different from week to week.
 */
export type Layout =
  | 'rows' // showdown: one card per ride
  | 'versus' // showdown: two rides side by side
  | 'bignumber' // showdown: the fastest time, huge
  | 'timeline' // showdown: each ride drawn on a clock axis
  | 'steps' // tip / spotlight: numbered list
  | 'statement' // any: one big line of type
  | 'photo' // any: full-bleed photograph, type over it
  | 'phone'; // spotlight: the app in a phone frame

export type Pillar = 'showdown' | 'tip' | 'spotlight' | 'custom';

export const LAYOUTS_FOR: Record<Pillar, Layout[]> = {
  showdown: ['rows', 'versus', 'bignumber', 'timeline'],
  tip: ['steps', 'photo', 'statement'],
  spotlight: ['phone', 'photo', 'statement', 'steps'],
  custom: ['photo', 'statement', 'steps'],
};

/** One way to make the trip, as the Commuttr planner reported it. Never written by the model. */
export interface RideOption {
  mode: 'train' | 'bus';
  operator: string; // "Metrorail", "Golden Arrow", "MyCiTi" - names, never logos
  line: string; // "Northern Line", "Route 101"
  departs: string; // "07:05"
  arrives: string; // "07:41"
  minutes: number;
  fareText: string; // "R12.00 single" or "No price available"
  fareCents: number | null;
}

export interface ShowdownData {
  from: string;
  to: string;
  dayLabel: string;
  options: RideOption[];
  footnote: string;
}

export interface CardSpec {
  layout: Layout;
  palette: Palette;
  eyebrow: string; // small label at the top
  headline: string; // *words in asterisks* are set in the accent colour
  badge?: string;
  body: string;
  points: string[];
  showdown?: ShowdownData; // drawn by code from the planner, never by the model
  photoPath?: string; // the generated photograph, for the photo layout
}

export interface Draft {
  card: CardSpec;
  caption: string; // LinkedIn / Facebook / Instagram
  xCaption: string; // X, 280 characters with the link
  hashtags: string[];
  altText: string;
  imagePrompt?: string; // what the photograph shows, kept so a tweak can keep or change it
}

/** What the generator is given to write about. */
export interface Brief {
  pillar: Pillar;
  topic: string; // what this post is about, in plain words
  facts?: string; // checked data the post may quote; nothing else may be quoted as fact
  showdown?: ShowdownData;
  prefer?: { palette?: Palette; layout?: Layout };
}
