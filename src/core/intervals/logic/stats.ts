/** History stores listening and singing tallies by local day, interval and direction, plus a bounded recent log. */
import { isLevelNumber, type LevelNumber } from './levels';
import { INTERVAL_IDS, isChooseIntervalId, isIntervalId, isSingIntervalId, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction } from './modes';
import { MAX_POINTS, type Points } from './score';
import { PRACTICES, type Practice } from '../../settings/logic/settings';
import { addDays, CHART_DAYS, dayKey, isValidDayKey } from '../../../shared/logic/days';

// The day helpers live in `days.ts` (shared with the functional domain); re-exported for the interval code.
export { addDays, dayKey, keyToDate, msUntilNextDay } from '../../../shared/logic/days';

/** Listening: [attempts, correct] */
export type ChooseTally = [attempts: number, correct: number];
/** Singing: [rounds, right at the first attempt, right within three attempts, right with hints] */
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
  /** Listening misses, keyed first by asked interval, then chosen interval. */
  confused?: Partial<Record<IntervalId, Partial<Record<IntervalId, number>>>>;
  choose?: Partial<Record<IntervalId, ByDirection<ChooseTally>>>;
  sing?: Partial<Record<IntervalId, ByDirection<SingTally>>>;
}

export const RECENT_CAP = 400;
export const TREND_WINDOW = 20;
export const TREND_MIN = 8;
export const TREND_THRESHOLD = 10;
export const CONFUSED_MIN = 2;

export interface RecentResult {
  practice: Practice;
  id: IntervalId;
  direction: Direction;
  score: Points;
  day: string;
  level?: LevelNumber;
  chosen?: IntervalId;
}

/** History aggregated per day (key: local date YYYY-MM-DD). */
export interface StatsHistory {
  recent: RecentResult[];
  /** Last eligible attempts per interval, including retries within a round. */
  drift?: Partial<Record<IntervalId, number[]>>;
  days: Record<string, DayRecord>;
}

/** One result. Without `direction` it is recorded as UNKNOWN_DIRECTION. */
export type Attempt = {
  intervalId: IntervalId;
  direction?: Direction;
  level?: LevelNumber;
  date: Date;
} & (
  | { practice: 'choose'; chosen?: IntervalId; correct: boolean }
  | { practice: 'sing'; points: Points }
);

/**
 * Totals of a set of results: `correct` counts the rounds got right, `points` the score
 * (listening: 1 per right answer; singing: 3/2/1 points) out of a maximum of `maxPoints`.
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

export function emptyHistory(): StatsHistory {
  return { days: {}, recent: [] };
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
    const { chosen } = attempt;
    if (!attempt.correct && chosen && chosen !== intervalId) {
      const row = day.confused?.[intervalId];
      next.confused = { ...day.confused, [intervalId]: { ...row, [chosen]: (row?.[chosen] ?? 0) + 1 } };
    }
  } else {
    const entry = day.sing?.[intervalId] ?? {};
    const tally = addSing(entry[dir] ?? [0, 0, 0, 0], attempt.points);
    next = { ...day, sing: { ...day.sing, [intervalId]: { ...entry, [dir]: tally } } };
  }
  const recent = [...history.recent];
  if (attempt.direction) {
    recent.push({
      practice: attempt.practice, id: intervalId, direction: attempt.direction, level: attempt.level, day: key,
      score: attempt.practice === 'choose' ? (attempt.correct ? 1 : 0) : attempt.points,
      ...(attempt.practice === 'choose' && attempt.chosen && { chosen: attempt.chosen }),
    });
    if (recent.length > RECENT_CAP && recent.filter(r => r.practice === attempt.practice).length > RECENT_CAP) {
      recent.splice(recent.findIndex(r => r.practice === attempt.practice), 1);
    }
  }
  return { ...history, recent, days: { ...history.days, [key]: next } };
}

export function confusedWith(history: StatsHistory, id: IntervalId, limit = 3) {
  const counts = new Map<IntervalId, number>();
  for (const { confused } of Object.values(history.days)) {
    if (!confused) continue;
    for (const other of INTERVAL_IDS) {
      const n = (confused[id]?.[other] ?? 0) + (confused[other]?.[id] ?? 0);
      if (n) counts.set(other, (counts.get(other) ?? 0) + n);
    }
  }
  return Array.from(counts, ([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || INTERVAL_IDS.indexOf(a.id) - INTERVAL_IDS.indexOf(b.id)).slice(0, limit);
}

/** The pair mixed up most, in either order, once it happened `CONFUSED_MIN` times; null before that. */
export function topConfusion(history: StatsHistory): [IntervalId, IntervalId] | null {
  let top: { pair: [IntervalId, IntervalId]; count: number } | null = null;
  for (const id of INTERVAL_IDS) {
    const other = confusedWith(history, id, 1)[0];
    if (other && other.count >= CONFUSED_MIN && other.count > (top?.count ?? 0)) top = { pair: [id, other.id], count: other.count };
  }
  return top && top.pair;
}

/**
 * The listening score of the latest `TREND_WINDOW` answers at the last numbered level and of the same number before them:
 * a level fixes the directions and the choices, so only answers given at one level are compared. Null without both groups.
 */
export function levelTrend(recent: readonly RecentResult[]): { level: LevelNumber; n: number; before: number; latest: number } | null {
  const level = recent.filter((r) => r.practice === 'choose' && r.level !== undefined).at(-1)?.level;
  if (level === undefined) return null;
  const scores = recent.filter((r) => r.practice === 'choose' && r.level === level).slice(-2 * TREND_WINDOW).map((r) => r.score);
  if (scores.length < 2 * TREND_WINDOW) return null;
  const percent = (group: readonly number[]) => (group.reduce((sum, score) => sum + score, 0) / group.length) * 100;
  return { level, n: TREND_WINDOW, before: percent(scores.slice(0, TREND_WINDOW)), latest: percent(scores.slice(TREND_WINDOW)) };
}

function validCents(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 100;
}

export function recordPitch(history: StatsHistory, id: IntervalId, cents: number): StatsHistory {
  if (!validCents(cents)) return history;
  const values = [...(history.drift?.[id] ?? []), cents].slice(-TREND_WINDOW);
  return { ...history, drift: { ...history.drift, [id]: values } };
}

export function driftOf(history: StatsHistory, id: IntervalId) {
  const values = history.drift?.[id];
  if (!values || values.length < TREND_MIN) return null;
  const n = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const sd = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n);
  return { mean, sd, n };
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
function byInterval(day: DayRecord | undefined, practice: Practice, directions?: readonly DirectionKey[]): [IntervalId, Totals][] {
  const entries = Object.entries(day?.[practice] ?? {}) as [IntervalId, ByDirection<ChooseTally | SingTally>][];
  return entries.map(([id, entry]) => [id, entryTotals(practice, entry, directions)]);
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

/** The days with at least one result, in no particular order. */
export function practiceDays(history: StatsHistory): string[] {
  return Object.keys(history.days).filter((key) => isActive(history, key));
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

/** One point per day, from the oldest up to and including today. */
export function dailySeries(history: StatsHistory, practice: Practice, today: Date, days = CHART_DAYS): DayPoint[] {
  const end = dayKey(today);
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDays(end, -i);
    out.push({ key, ...dayTotal(history.days[key], [practice]) });
  }
  return out;
}

/** Totals per interval over the whole history, in order of size; only the intervals tried. */
export function intervalTotals(history: StatsHistory, practice: Practice, direction?: DirectionKey): IntervalPoint[] {
  const sums = new Map<IntervalId, Totals>();
  const directions = direction === undefined ? undefined : [direction];
  for (const day of Object.values(history.days)) {
    for (const [id, t] of byInterval(day, practice, directions)) sums.set(id, sum(sums.get(id) ?? ZERO, t));
  }
  return INTERVAL_IDS.filter((id) => (sums.get(id)?.attempts ?? 0) > 0).map((id) => ({
    id,
    ...(sums.get(id) as Totals),
  }));
}

/** Totals by recorded direction, including older results whose direction was unavailable. */
export function perDirectionTotals(history: StatsHistory, practice: Practice): Record<DirectionKey, Totals> {
  const totals: Record<DirectionKey, Totals> = { ascending: ZERO, descending: ZERO, harmonic: ZERO, [UNKNOWN_DIRECTION]: ZERO };
  for (const day of Object.values(history.days)) {
    for (const entry of Object.values(day[practice] ?? {})) {
      for (const [direction, tally] of Object.entries(entry) as [DirectionKey, ChooseTally | SingTally][]) {
        const result = practice === 'choose' ? chooseTotals(tally as ChooseTally) : singTotals(tally as SingTally);
        totals[direction] = sum(totals[direction], result);
      }
    }
  }
  return totals;
}

export function practiceTotals(history: StatsHistory, practice: Practice): Totals {
  let total: Totals = ZERO;
  for (const day of Object.values(history.days)) total = sum(total, dayTotal(day, [practice]));
  return total;
}

/** Score as a percentage of the maximum, or null without data. */
export function scorePercent(totals: Pick<Totals, 'points' | 'maxPoints'>): number | null {
  return totals.maxPoints > 0 ? Math.round((totals.points / totals.maxPoints) * 100) : null;
}

export function isEmptyHistory(history: StatsHistory): boolean {
  if (history.recent.length || history.drift) return false;
  return Object.keys(history.days).every((k) => !isActive(history, k) && !history.days[k]?.confused);
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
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

/** Walk backwards so each practice retains its newest valid entries, in insertion order. */
function cleanRecent(recent: unknown): RecentResult[] {
  const results: RecentResult[] = [];
  if (Array.isArray(recent)) {
    const remaining = { choose: RECENT_CAP, sing: RECENT_CAP };
    for (let i = recent.length - 1; i >= 0; i--) {
      const entry: unknown = recent[i];
      if (!entry || typeof entry !== 'object') continue;
      const { practice, id, score, level, direction, day, chosen } = entry as Record<string, unknown>;
      if (practice !== 'choose' && practice !== 'sing') continue;
      if (!remaining[practice] || !isIntervalId(id) || !isCount(score) || score > MAX_POINTS) continue;
      if (practice === 'choose' && (!isChooseIntervalId(id) || score > 1)) continue;
      if (chosen !== undefined && (practice !== 'choose' || !isChooseIntervalId(chosen) || (chosen === id) !== (score === 1))) continue;
      if (level !== undefined && !isLevelNumber(level)) continue;
      if (typeof day !== 'string' || !isValidDayKey(day)) continue;
      if (typeof direction !== 'string' || !isDirectionKey(direction) || direction === UNKNOWN_DIRECTION) continue;
      if (practice === 'sing' && (!isSingIntervalId(id) || direction === 'harmonic')) continue;
      results.push({ practice, id, score: score as Points, level, direction, day, chosen });
      remaining[practice]--;
    }
    results.reverse();
  }
  return results;
}

/** Validates the history read from localStorage: whatever is invalid is discarded. */
export function sanitizeHistory(raw: unknown): StatsHistory {
  const out = emptyHistory();
  if (typeof raw !== 'object' || raw === null) return out;
  const { recent, drift, days } = raw as Record<string, unknown>;
  out.recent = cleanRecent(recent);
  if (drift && typeof drift === 'object') {
    for (const [id, values] of Object.entries(drift)) {
      if (!isSingIntervalId(id) || !Array.isArray(values)) continue;
      const valid = values.filter(validCents).slice(-TREND_WINDOW);
      if (valid.length) (out.drift ??= {})[id] = valid;
    }
  }
  if (typeof days !== 'object' || days === null) return out;
  for (const [key, day] of Object.entries(days as Record<string, unknown>)) {
    if (!isValidDayKey(key) || typeof day !== 'object' || day === null) continue;
    const d = day as Record<string, unknown>;
    const record: DayRecord = {};
    if (d.confused && typeof d.confused === 'object') {
      for (const [asked, row] of Object.entries(d.confused)) {
        if (!isChooseIntervalId(asked) || !row || typeof row !== 'object') continue;
        for (const [chosen, n] of Object.entries(row)) {
          if (isChooseIntervalId(chosen) && chosen !== asked && isCount(n) && n > 0) {
            const matrix = record.confused ??= {};
            (matrix[asked] ??= {})[chosen] = n;
          }
        }
      }
    }
    const choose = cleanTallies(d.choose, isChooseIntervalId, isChooseTally);
    const sing = cleanTallies(d.sing, isSingIntervalId, isSingTally);
    if (Object.keys(choose).length > 0) record.choose = choose;
    if (Object.keys(sing).length > 0) record.sing = sing;
    if (Object.keys(record).length > 0) out.days[key] = record;
  }
  return out;
}
