import { INTERVAL_IDS, isChooseIntervalId, isIntervalId, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction } from './modes';
import { MAX_POINTS, type Points } from './score';
import type { Practice } from '../storage';

/** Ascolto: [tentativi, riusciti] */
export type ChooseTally = [attempts: number, correct: number];
/** Canto: [quesiti, giusti al primo tentativo, giusti entro tre tentativi, giusti con aiuti] */
export type SingTally = [rounds: number, first: number, within3: number, helped: number];

/**
 * Key of results recorded before directions were tracked (statistics v2): they count in every total
 * but prove nothing about a specific direction.
 */
export const UNKNOWN_DIRECTION = 'unknown';
export type DirectionKey = Direction | typeof UNKNOWN_DIRECTION;
/** Tallies of one interval, per direction. */
export type ByDirection<T> = Partial<Record<DirectionKey, T>>;

/** Results of one day, per practice, interval and direction. */
export interface DayRecord {
  choose?: Partial<Record<IntervalId, ByDirection<ChooseTally>>>;
  sing?: Partial<Record<IntervalId, ByDirection<SingTally>>>;
}

/** Storico aggregato per giorno (chiave: data locale YYYY-MM-DD). */
export interface StatsHistory {
  days: Record<string, DayRecord>;
}

/** One result. Without `direction` it is recorded as UNKNOWN_DIRECTION. */
export type Attempt =
  | { practice: 'choose'; intervalId: IntervalId; direction?: Direction; correct: boolean; date: Date }
  | { practice: 'sing'; intervalId: IntervalId; direction?: Direction; points: Points; date: Date };

/**
 * Totali di un insieme di risultati: `correct` conta i quesiti riusciti, `points` il punteggio
 * (ascolto: 1 per risposta giusta; canto: 3/2/1 punti) su un massimo di `maxPoints`.
 */
export interface Totals {
  attempts: number;
  correct: number;
  points: number;
  maxPoints: number;
}

export interface DayPoint extends Totals {
  key: string;
}

export interface IntervalPoint extends Totals {
  id: IntervalId;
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

function addChoose([attempts, correct]: ChooseTally, hit: boolean): ChooseTally {
  return [attempts + 1, correct + (hit ? 1 : 0)];
}

function addSing([rounds, first, within3, helped]: SingTally, points: Points): SingTally {
  return [rounds + 1, first + (points === 3 ? 1 : 0), within3 + (points === 2 ? 1 : 0), helped + (points === 1 ? 1 : 0)];
}

export function recordAttempt(history: StatsHistory, attempt: Attempt): StatsHistory {
  const key = dayKey(attempt.date);
  const day = history.days[key] ?? {};
  const { intervalId } = attempt;
  const dir: DirectionKey = attempt.direction ?? UNKNOWN_DIRECTION;
  let next: DayRecord;
  if (attempt.practice === 'choose') {
    const entry = day.choose?.[intervalId] ?? {};
    const tally = addChoose(entry[dir] ?? [0, 0], attempt.correct);
    next = { ...day, choose: { ...day.choose, [intervalId]: { ...entry, [dir]: tally } } };
  } else {
    const entry = day.sing?.[intervalId] ?? {};
    const tally = addSing(entry[dir] ?? [0, 0, 0, 0], attempt.points);
    next = { ...day, sing: { ...day.sing, [intervalId]: { ...entry, [dir]: tally } } };
  }
  return { days: { ...history.days, [key]: next } };
}

const ZERO: Readonly<Totals> = Object.freeze({ attempts: 0, correct: 0, points: 0, maxPoints: 0 });

function chooseTotals([attempts, correct]: ChooseTally): Totals {
  return { attempts, correct, points: correct, maxPoints: attempts };
}

function singTotals([rounds, first, within3, helped]: SingTally): Totals {
  return {
    attempts: rounds,
    correct: first + within3 + helped,
    points: 3 * first + 2 * within3 + helped,
    maxPoints: MAX_POINTS * rounds,
  };
}

function sum(a: Totals, b: Totals): Totals {
  return {
    attempts: a.attempts + b.attempts,
    correct: a.correct + b.correct,
    points: a.points + b.points,
    maxPoints: a.maxPoints + b.maxPoints,
  };
}

/** Totals of the tallies of one interval, over the given directions (all of them by default). */
function entryTotals(
  practice: Practice,
  entry: ByDirection<ChooseTally | SingTally> | undefined,
  directions?: readonly DirectionKey[],
): Totals {
  if (!entry) return ZERO;
  let total: Totals = ZERO;
  for (const [dir, tally] of Object.entries(entry) as [DirectionKey, ChooseTally | SingTally][]) {
    if (directions && !directions.includes(dir)) continue;
    total = sum(total, practice === 'choose' ? chooseTotals(tally as ChooseTally) : singTotals(tally as SingTally));
  }
  return total;
}

/** Totals of one day per interval, for a practice (every direction). */
function byInterval(day: DayRecord | undefined, practice: Practice): [IntervalId, Totals][] {
  const entries = Object.entries(day?.[practice] ?? {}) as [IntervalId, ByDirection<ChooseTally | SingTally>][];
  return entries.map(([id, entry]) => [id, entryTotals(practice, entry)]);
}

/** Totals of one interval in one day, for a practice, over the given directions (all of them by default). */
export function dayTotals(
  day: DayRecord | undefined,
  practice: Practice,
  intervalId: IntervalId,
  directions?: readonly DirectionKey[],
): Totals {
  return entryTotals(practice, day?.[practice]?.[intervalId], directions);
}

function dayTotal(day: DayRecord | undefined, practices: readonly Practice[] = PRACTICES): Totals {
  let total: Totals = ZERO;
  for (const p of practices) for (const [, t] of byInterval(day, p)) total = sum(total, t);
  return total;
}

function isActive(history: StatsHistory, key: string): boolean {
  return dayTotal(history.days[key]).attempts > 0;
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

export interface BestDay {
  key: string;
  points: number;
}

/**
 * Record of a practice: the day with the most points (listening: right answers; singing: stars).
 * With a tie the earliest day keeps the record, so matching it is not "beating" it. Null without points.
 */
export function bestDay(history: StatsHistory, practice: Practice): BestDay | null {
  let best: BestDay | null = null;
  for (const key of Object.keys(history.days).sort()) {
    const { points } = dayTotal(history.days[key], [practice]);
    if (points > 0 && (best === null || points > best.points)) best = { key, points };
  }
  return best;
}

/** Points of one day for a practice. */
export function dayPoints(history: StatsHistory, practice: Practice, date: Date): number {
  return dayTotal(history.days[dayKey(date)], [practice]).points;
}

/** Un punto per giorno, dal più vecchio a oggi compreso. */
export function dailySeries(history: StatsHistory, practice: Practice, today: Date, days = 30): DayPoint[] {
  const end = dayKey(today);
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDays(end, -i);
    out.push({ key, ...dayTotal(history.days[key], [practice]) });
  }
  return out;
}

/** Punti accumulati giorno per giorno lungo la serie (ascolto: risposte giuste; canto: stelle). */
export function cumulativePoints(series: readonly DayPoint[]): number[] {
  let total = 0;
  return series.map((p) => (total += p.points));
}

/** Totali per intervallo su tutto lo storico, in ordine di ampiezza; solo gli intervalli provati. */
export function intervalTotals(history: StatsHistory, practice: Practice): IntervalPoint[] {
  const sums = new Map<IntervalId, Totals>();
  for (const day of Object.values(history.days)) {
    for (const [id, t] of byInterval(day, practice)) sums.set(id, sum(sums.get(id) ?? ZERO, t));
  }
  return INTERVAL_IDS.filter((id) => (sums.get(id)?.attempts ?? 0) > 0).map((id) => ({
    id,
    ...(sums.get(id) as Totals),
  }));
}

export function practiceTotals(history: StatsHistory, practice: Practice): Totals {
  let total: Totals = ZERO;
  for (const day of Object.values(history.days)) total = sum(total, dayTotal(day, [practice]));
  return total;
}

/** Punteggio in percentuale del massimo, o null senza dati. */
export function scorePercent(totals: Pick<Totals, 'points' | 'maxPoints'>): number | null {
  return totals.maxPoints > 0 ? Math.round((totals.points / totals.maxPoints) * 100) : null;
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

function isChooseTally(t: unknown): t is ChooseTally {
  if (!Array.isArray(t) || t.length !== 2 || !t.every(isCount)) return false;
  const [a, c] = t as number[];
  return a! > 0 && c! <= a!;
}

function isSingTally(t: unknown): t is SingTally {
  if (!Array.isArray(t) || t.length !== 4 || !t.every(isCount)) return false;
  const [rounds, first, within3, helped] = t as number[];
  return rounds! > 0 && first! + within3! + helped! <= rounds!;
}

function isDirectionKey(v: string): v is DirectionKey {
  return v === UNKNOWN_DIRECTION || DIRECTIONS.some((d) => d === v);
}

/** Keeps, of an object { interval: { direction: tally } }, only the valid entries. */
function cleanTallies<T>(raw: unknown, isId: (id: unknown) => boolean, isTally: (t: unknown) => t is T) {
  const clean: Partial<Record<IntervalId, ByDirection<T>>> = {};
  if (typeof raw !== 'object' || raw === null) return clean;
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!isId(id) || typeof entry !== 'object' || entry === null) continue;
    const byDir: ByDirection<T> = {};
    for (const [dir, tally] of Object.entries(entry as Record<string, unknown>)) {
      if (isDirectionKey(dir) && isTally(tally)) byDir[dir] = tally;
    }
    if (Object.keys(byDir).length > 0) clean[id as IntervalId] = byDir;
  }
  return clean;
}

/** Valida lo storico letto da localStorage: ciò che non è valido viene scartato. */
export function sanitizeHistory(raw: unknown): StatsHistory {
  const out = emptyHistory();
  if (typeof raw !== 'object' || raw === null) return out;
  const days = (raw as { days?: unknown }).days;
  if (typeof days !== 'object' || days === null) return out;
  for (const [key, day] of Object.entries(days as Record<string, unknown>)) {
    if (!isValidDayKey(key) || typeof day !== 'object' || day === null) continue;
    const d = day as Record<string, unknown>;
    const record: DayRecord = {};
    const choose = cleanTallies(d.choose, isChooseIntervalId, isChooseTally);
    const sing = cleanTallies(d.sing, isIntervalId, isSingTally);
    if (Object.keys(choose).length > 0) record.choose = choose;
    if (Object.keys(sing).length > 0) record.sing = sing;
    if (Object.keys(record).length > 0) out.days[key] = record;
  }
  return out;
}
