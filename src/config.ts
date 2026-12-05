import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Node reads .env itself; no dotenv needed.
const envFile = resolve(process.cwd(), '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

function opt(name: string, fallback = ''): string {
  return (process.env[name] ?? fallback).trim();
}

function req(name: string): string {
  const v = opt(name);
  if (!v) throw new Error(`Missing ${name} in .env (see .env.example)`);
  return v;
}

export const config = {
  discord: {
    token: () => req('DISCORD_TOKEN'),
    appId: () => req('DISCORD_APP_ID'),
    guildId: () => req('DISCORD_GUILD_ID'),
    channelId: () => req('DISCORD_CHANNEL_ID'),
    // Only this person's clicks and replies count. Blank means the server's owner.
    ownerId: opt('DISCORD_OWNER_ID'),
  },
  gemini: {
    apiKey: () => req('GEMINI_API_KEY'),
    model: opt('GEMINI_MODEL', 'gemini-3.5-flash'),
    // Tried in turn when the main model is out of free quota or overloaded.
    fallbacks: opt('GEMINI_FALLBACK_MODELS', 'gemini-3-flash-preview,gemini-flash-latest,gemini-3.5-flash-lite')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean),
  },
  photos: {
    // Real photographs only, never generated. Free key at pexels.com/api.
    pexelsKey: opt('PEXELS_API_KEY'),
    // The founder's own photos (jpg/png/webp), preferred when they fit.
    dir: opt('PHOTOS_DIR', resolve(process.cwd(), 'photos')),
  },
  schedule: {
    // Cron day-of-week numbers, 0 = Sunday. Default Monday, Wednesday, Friday.
    days: opt('POST_DAYS', '1,3,5')
      .split(',')
      .map((d) => Number(d.trim()))
      .filter((d) => d >= 0 && d <= 6),
    // When the draft lands in Discord (it is published when you approve it).
    time: opt('DRAFT_TIME', '07:00'),
    timezone: opt('TIMEZONE', 'Africa/Johannesburg'),
  },
  commuttr: {
    apiBase: opt('COMMUTTR_API', 'https://app.commuttr.co.za/api'),
    appUrl: opt('COMMUTTR_APP_URL', 'app.commuttr.co.za'),
  },
  dbPath: opt('DB_PATH', resolve(process.cwd(), 'data', 'socials.db')),
  outDir: opt('OUT_DIR', resolve(process.cwd(), 'out')),
  // Set DRY_RUN=1 to go through the whole approve flow without posting anywhere.
  dryRun: opt('DRY_RUN') === '1',
};

export { opt };
