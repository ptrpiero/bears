import { INTERVAL_IDS, isIntervalId, type IntervalId } from './intervals';
import type { Practice } from '../storage';

/** [tentativi, riusciti] */
export type Tally = [attempts: number, correct: number];

/** Risultati di un giorno, per tipo di esercizio e per intervallo. */
export type DayRecord = Partial<Record<Practice, Partial<Record<IntervalId, Tally>>>>;

/** Storico aggregato per giorno (chiave: data locale YYYY-MM-DD). */
export interface StatsHistory {
  days: Record<string, DayRecord>;
}

export interface Attempt {
  practice: Practice;
  intervalId: IntervalId;
  correct: boolean;
  date: Date;
}

export interface DayPoint {
  key: string;
  attempts: number;
  correct: number;
}

export interface IntervalPoint {
  id: IntervalId;
  attempts: number;
  correct: number;
}

const PRACTICES: readonly Practice[] = ['choose', 'sing'];
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function emptyHistory(): StatsHistory {
  return { days: {} };
}

/** Data locale in formato YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Data locale (a mezzogiorno, per non risentire dei cambi d'ora) di una chiave. */
export function keyToDate(key: string): Date {
  const match = DAY_KEY.exec(key);
  if (!match) throw new Error(`Data non valida: ${key}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

export function addDays(key: string, n: number): string {
  const date = keyToDate(key);
  date.setDate(date.getDate() + n);
  return dayKey(date);
}

export function recordAttempt(history: StatsHistory, { practice, intervalId, correct, date }: Attempt): StatsHistory {
  const key = dayKey(date);
  const day = history.days[key] ?? {};
  const byInterval = day[practice] ?? {};
  const [attempts, hits] = byInterval[intervalId] ?? [0, 0];
  return {
    days: {
      ...history.days,
      [key]: {
        ...day,
        [practice]: { ...byInterval, [intervalId]: [attempts + 1, hits + (correct ? 1 : 0)] },
      },
    },
  };
}

function dayTotal(day: DayRecord | undefined, practices: readonly Practice[] = PRACTICES): [number, number] {
  let attempts = 0;
  let correct = 0;
  if (!day) return [attempts, correct];
  for (const p of practices) {
    for (const tally of Object.values(day[p] ?? {})) {
      attempts += tally[0];
      correct += tally[1];
    }
  }
  return [attempts, correct];
}

function isActive(history: StatsHistory, key: string): boolean {
  return dayTotal(history.days[key])[0] > 0;
}

/**
 * Giorni consecutivi di allenamento fino a oggi. Se oggi non ci si è ancora allenati
 * la serie resta valida fino a ieri.
 */
export function currentStreak(history: StatsHistory, today: Date): number {
  let key = dayKey(today);
  if (!isActive(history, key)) key = addDays(key, -1);
  let count = 0;
  while (isActive(history, key)) {
    count += 1;
    key = addDays(key, -1);
  }
  return count;
}

export function bestStreak(history: StatsHistory): number {
  const keys = Object.keys(history.days)
    .filter((k) => isActive(history, k))
    .sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const key of keys) {
    run = previous !== null && addDays(previous, 1) === key ? run + 1 : 1;
    best = Math.max(best, run);
    previous = key;
  }
  return best;
}

/** Un punto per giorno, dal più vecchio a oggi compreso. */
export function dailySeries(history: StatsHistory, practice: Practice, today: Date, days = 30): DayPoint[] {
  const end = dayKey(today);
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDays(end, -i);
    const [attempts, correct] = dayTotal(history.days[key], [practice]);
    out.push({ key, attempts, correct });
  }
  return out;
}

/** Riusciti accumulati giorno per giorno lungo la serie. */
export function cumulativeCorrect(series: readonly DayPoint[]): number[] {
  let total = 0;
  return series.map((p) => (total += p.correct));
}

/** Totali per intervallo su tutto lo storico, in ordine di ampiezza; solo gli intervalli provati. */
export function intervalTotals(history: StatsHistory, practice: Practice): IntervalPoint[] {
  const sums = new Map<IntervalId, [number, number]>();
  for (const day of Object.values(history.days)) {
    for (const [id, tally] of Object.entries(day[practice] ?? {}) as [IntervalId, Tally][]) {
      const prev = sums.get(id) ?? [0, 0];
      sums.set(id, [prev[0] + tally[0], prev[1] + tally[1]]);
    }
  }
  return INTERVAL_IDS.filter((id) => (sums.get(id)?.[0] ?? 0) > 0).map((id) => {
    const [attempts, correct] = sums.get(id) as [number, number];
    return { id, attempts, correct };
  });
}

export function practiceTotals(history: StatsHistory, practice: Practice): { attempts: number; correct: number } {
  let attempts = 0;
  let correct = 0;
  for (const day of Object.values(history.days)) {
    const [a, c] = dayTotal(day, [practice]);
    attempts += a;
    correct += c;
  }
  return { attempts, correct };
}

export function isEmptyHistory(history: StatsHistory): boolean {
  return Object.keys(history.days).every((k) => !isActive(history, k));
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

/** Chiave nel formato giusto e data realmente esistente (niente 2026-02-30). */
function isValidDayKey(key: string): boolean {
  const match = DAY_KEY.exec(key);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (y < 1970 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
}

/** Valida lo storico letto da localStorage: ciò che non è valido viene scartato. */
export function sanitizeHistory(raw: unknown): StatsHistory {
  const out = emptyHistory();
  if (typeof raw !== 'object' || raw === null) return out;
  const days = (raw as { days?: unknown }).days;
  if (typeof days !== 'object' || days === null) return out;
  for (const [key, day] of Object.entries(days as Record<string, unknown>)) {
    if (!isValidDayKey(key) || typeof day !== 'object' || day === null) continue;
    const record: DayRecord = {};
    for (const practice of PRACTICES) {
      const byInterval = (day as Record<string, unknown>)[practice];
      if (typeof byInterval !== 'object' || byInterval === null) continue;
      const clean: Partial<Record<IntervalId, Tally>> = {};
      for (const [id, tally] of Object.entries(byInterval as Record<string, unknown>)) {
        if (!isIntervalId(id) || !Array.isArray(tally) || tally.length !== 2) continue;
        const [a, c] = tally as unknown[];
        if (isCount(a) && isCount(c) && c <= a && a > 0) clean[id] = [a, c];
      }
      if (Object.keys(clean).length > 0) record[practice] = clean;
    }
    if (Object.keys(record).length > 0) out.days[key] = record;
  }
  return out;
}
