/**
 * Local-day helpers shared by both domains (intervals and functional): day keys (`YYYY-MM-DD`, local
 * date), date arithmetic and the day streak over a set of practice days. Pure and domain-neutral:
 * `core/intervals/logic/stats.ts` re-exports the key helpers, the functional domain imports this module directly.
 */

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local date in YYYY-MM-DD format. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local date of a key (at noon, so that DST changes do not affect it). */
export function keyToDate(key: string): Date {
  const match = DAY_KEY.exec(key);
  if (!match) throw new Error(`Invalid date: ${key}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

/** Key in the right format and a date that really exists (no 2026-02-30). */
export function isValidDayKey(key: string): boolean {
  const match = DAY_KEY.exec(key);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (y < 1970 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
}

/** Milliseconds from `now` to the next local midnight (DST-aware: days can be 23 or 25 hours long). */
export function msUntilNextDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function addDays(key: string, n: number): string {
  const date = keyToDate(key);
  date.setDate(date.getDate() + n);
  return dayKey(date);
}

/**
 * Consecutive practice days up to today. If the user has not practised yet today,
 * the streak still holds up to yesterday.
 */
export function streakFromDays(days: ReadonlySet<string>, today: Date): number {
  let key = dayKey(today);
  if (!days.has(key)) key = addDays(key, -1);
  let count = 0;
  while (days.has(key)) {
    count += 1;
    key = addDays(key, -1);
  }
  return count;
}

/** Length of the statistics charts, in days. */
export const CHART_DAYS = 30;

/** Points accumulated day by day along a series (one entry per day, oldest first). */
export function cumulativePoints(series: readonly { points: number }[]): number[] {
  let total = 0;
  return series.map((p) => (total += p.points));
}
