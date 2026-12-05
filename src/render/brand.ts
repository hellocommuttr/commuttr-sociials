import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Palette } from '../types.ts';

// The app's own tokens (mobile/lib/ui/theme/app_theme.dart, Dec 2026 redesign).
export const brand = {
  orange: '#FF4A1C',
  ink: '#131718',
};

export interface Colours {
  bg: string; // CSS background, may be a gradient
  text: string;
  muted: string;
  line: string;
  surface: string; // cards on the page
  surfaceText: string;
  surfaceMuted: string;
  surfaceLine: string;
  accent: string; // highlighted words, tags, bars
  onAccent: string;
  ghost: string; // the big outline shapes behind the type
  dark: boolean;
}

export const palettes: Record<Palette, Colours> = {
  paper: {
    bg: '#F5F3EF',
    text: '#101418',
    muted: '#61666C',
    line: '#DED8CF',
    surface: '#FFFFFF',
    surfaceText: '#101418',
    surfaceMuted: '#61666C',
    surfaceLine: '#EAE6E0',
    accent: brand.orange,
    onAccent: '#FFFFFF',
    ghost: 'rgba(16,20,24,0.06)',
    dark: false,
  },
  ink: {
    bg: '#0D1013',
    text: '#FFFFFF',
    muted: '#9DA3A9',
    line: '#252A30',
    surface: '#171B1F',
    surfaceText: '#FFFFFF',
    surfaceMuted: '#9DA3A9',
    surfaceLine: '#252A30',
    accent: brand.orange,
    onAccent: '#FFFFFF',
    ghost: 'rgba(255,255,255,0.06)',
    dark: true,
  },
  orange: {
    bg: brand.orange,
    text: brand.ink,
    muted: 'rgba(19,23,24,0.72)',
    line: 'rgba(19,23,24,0.22)',
    surface: '#FFFFFF',
    surfaceText: '#101418',
    surfaceMuted: '#61666C',
    surfaceLine: '#EAE6E0',
    accent: '#FFFFFF',
    onAccent: brand.ink,
    ghost: 'rgba(255,255,255,0.16)',
    dark: false,
  },
  dusk: {
    bg: `radial-gradient(120% 80% at 100% 105%, rgba(255,74,28,0.62) 0%, rgba(255,74,28,0.16) 38%, rgba(13,16,19,0) 62%), linear-gradient(160deg, #1A1F24 0%, #0D1013 60%)`,
    text: '#FFFFFF',
    muted: 'rgba(255,255,255,0.66)',
    line: 'rgba(255,255,255,0.14)',
    surface: 'rgba(255,255,255,0.07)',
    surfaceText: '#FFFFFF',
    surfaceMuted: 'rgba(255,255,255,0.62)',
    surfaceLine: 'rgba(255,255,255,0.12)',
    accent: '#FF6A40',
    onAccent: '#FFFFFF',
    ghost: 'rgba(255,255,255,0.07)',
    dark: true,
  },
};

const logoPath = fileURLToPath(new URL('../../assets/logo_mark.png', import.meta.url));
export const logoDataUri = `data:image/png;base64,${readFileSync(logoPath).toString('base64')}`;
