export type Theme = 'daylight' | 'obsidian';

export type Pillar = 'showdown' | 'tip' | 'spotlight' | 'custom';

/** One way to make the trip, as the Commuttr planner reported it. Never written by the model. */
export interface RideOption {
  mode: 'train' | 'bus';
  operator: string; // "Metrorail", "Golden Arrow", "MyCiTi" - names, never logos
  line: string; // "Northern Line", "Route 101"
  departs: string; // "07:05"
  arrives: string; // "07:41"
  minutes: number;
  fareText: string; // "R12.00 cash" or "No price available"
  fareCents: number | null;
}

interface CardBase {
  theme: Theme;
  eyebrow: string; // small label above the headline
  headline: string;
  badge?: string; // short orange pill, e.g. "Save R29.50"
}

export interface ShowdownCard extends CardBase {
  kind: 'showdown';
  from: string;
  to: string;
  dayLabel: string; // "Weekday morning"
  options: RideOption[];
  footnote: string;
}

export interface TipCard extends CardBase {
  kind: 'tip';
  body: string;
  points: string[];
}

export interface SpotlightCard extends CardBase {
  kind: 'spotlight';
  body: string;
  points: string[];
}

export type CardSpec = ShowdownCard | TipCard | SpotlightCard;

export interface Draft {
  card: CardSpec;
  caption: string; // LinkedIn / Facebook / Instagram
  xCaption: string; // X, 280 characters with the link
  hashtags: string[];
  altText: string;
}

/** What the generator is given to write about. */
export interface Brief {
  pillar: Pillar;
  topic: string; // what this post is about, in plain words
  facts?: string; // checked data the post may quote; nothing else may be quoted as fact
  showdown?: Omit<ShowdownCard, 'theme' | 'eyebrow' | 'headline' | 'badge' | 'footnote' | 'kind'> & {
    footnote: string;
  };
  preferTheme?: Theme;
}
