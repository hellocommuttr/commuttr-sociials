import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Theme } from '../types.ts';

// The app's own tokens (mobile/lib/ui/theme/app_theme.dart, Dec 2026 redesign).
export const brand = {
  orange: '#FF4A1C',
  orangeDeep: '#D93C14',
  ink: '#131718',
};

export const palettes: Record<Theme, Record<string, string>> = {
  daylight: {
    page: '#F5F3EF',
    card: '#FFFFFF',
    border: '#EAE6E0',
    text: '#101418',
    muted: '#61666C',
    soft: '#F0EDE8',
    pill: brand.ink,
    pillText: '#FFFFFF',
    shadow: '0 18px 48px rgba(16,20,24,0.08)',
  },
  obsidian: {
    page: '#0D1013',
    card: '#171B1F',
    border: '#252A30',
    text: '#FFFFFF',
    muted: '#9DA3A9',
    soft: '#1D2227',
    pill: '#22282E',
    pillText: '#FFFFFF',
    shadow: 'none',
  },
};

const logoPath = fileURLToPath(new URL('../../assets/logo_mark.png', import.meta.url));
export const logoDataUri = `data:image/png;base64,${readFileSync(logoPath).toString('base64')}`;
