import { config } from './config.ts';

const tz = () => config.schedule.timezone;

/** YYYY-MM-DD in the schedule's time zone. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date());
}

/** Minutes since midnight in the schedule's time zone. */
export function nowMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}

export function dayOfWeek(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function pretty(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/**
 * Reads "2026-12-09", "wed", "wednesday", "today" or "tomorrow". A weekday means its next
 * occurrence, today included if the draft time has not passed yet.
 */
export function parseDay(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Number.isNaN(Date.parse(s)) ? null : s;
  if (s === 'today') return today();
  if (s === 'tomorrow') return addDays(today(), 1);
  const idx = DAYS.findIndex((d) => s.length >= 3 && d.startsWith(s));
  if (idx < 0) return null;
  let date = today();
  const [h, m] = config.schedule.time.split(':').map(Number);
  if (dayOfWeek(date) === idx && nowMinutes() >= h * 60 + m) date = addDays(date, 1);
  while (dayOfWeek(date) !== idx) date = addDays(date, 1);
  return date;
}

export const isPostDay = (date: string) => config.schedule.days.includes(dayOfWeek(date));
