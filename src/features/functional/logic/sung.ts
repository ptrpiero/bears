/**
 * The results of the Degrees sing practice (story #145; musicologist §1.6, §5.1), stored in the optional `sung` field of
 * the functional data (`data.ts`), apart from the listening answers so the two practices never mix:
 *
 * - `history`: per local day → mode → degree asked, `{ rounds, points }`: the rounds recorded and the stars they earned
 *   (the shared sing scale of `core/singing/logic/points.ts`, at most `MAX_POINTS` a round), what the Stats sheet's Sing view reads;
 * - `recent`: the newest rounds, newest last, capped at `SUNG_RECENT_CAP`, with their points, the day and the level they
 *   were sung at: what the sing mastery rule reads (`sing.ts`).
 *
 * A round is recorded at its first hit with its stars, or with 0 stars when it is left after at least one attempt; a
 * round left without attempts is not (as in interval singing). Pure; validated field by field on load like the rest of
 * the functional data (invalid days, tallies and entries are dropped one by one, points never above the maximum; the
 * entry after a dropped one loses its level, so the stint the mastery rule reads breaks there instead of joining its
 * neighbours).
 */
import { CHART_DAYS, dayKey, isValidDayKey } from '../../../shared/logic/days';
import { MAX_POINTS, type Points } from '../../../core/singing/logic/points';
import { isDegreeId, isMode, type DegreeId, type Mode } from './degrees';
import { bestDayOf, cleanEntries, dailySeriesOf, isCount, isRecord, type BestDay, type DayPoint } from './stats';

/** The newest sung rounds kept in `recent`. */
export const SUNG_RECENT_CAP = 200;

/** Sung rounds of one degree: how many, and the stars they earned (at most `MAX_POINTS` each). */
export interface SungTally {
  rounds: number;
  points: number;
}

export type SungDegreeTallies = Partial<Record<DegreeId, SungTally>>;
export type SungDay = Partial<Record<Mode, SungDegreeTallies>>;
/** Sung results per local day (key: `YYYY-MM-DD`). */
export type SungHistory = Record<string, SungDay>;

/** One sung round: the degree asked in `mode` and its stars. */
export interface SungRound {
  mode: Mode;
  degree: DegreeId;
  points: Points;
  /** Local day (`YYYY-MM-DD`) it was sung on. */
  day?: string;
  /** The level the round was sung at (`FunctionalData.level` range), when known. */
  level?: number;
}

/** What a finished round records. */
export type SungResult = Pick<SungRound, 'mode' | 'degree' | 'points'>;

export interface SungResults {
  history: SungHistory;
  recent: SungRound[];
}

export function emptySung(): SungResults {
  return { history: {}, recent: [] };
}

/** Records a round sung on `date` at `level` (none for a custom set, #139: the entry then joins no level's stint): the day's tally under the degree and the recent log. */
export function recordSungRound(sung: SungResults, round: SungResult, date: Date, level?: number): SungResults {
  const key = dayKey(date);
  const day = sung.history[key] ?? {};
  const degrees = day[round.mode] ?? {};
  const before = degrees[round.degree] ?? { rounds: 0, points: 0 };
  return {
    history: { ...sung.history, [key]: { ...day, [round.mode]: { ...degrees, [round.degree]: { rounds: before.rounds + 1, points: before.points + round.points } } } },
    recent: [...sung.recent, { mode: round.mode, degree: round.degree, points: round.points, day: key, ...(level !== undefined && { level }) }].slice(-SUNG_RECENT_CAP),
  };
}

/** Every degree tally of a day, of one `mode` or of all. */
function* tallies(day: SungDay | undefined, mode?: Mode): Generator<[DegreeId, SungTally]> {
  for (const [m, degrees] of Object.entries(day ?? {}) as [Mode, SungDegreeTallies][]) {
    if (mode === undefined || m === mode) yield* Object.entries(degrees) as [DegreeId, SungTally][];
  }
}

function add(a: SungTally, b: SungTally): SungTally {
  return { rounds: a.rounds + b.rounds, points: a.points + b.points };
}

const ZERO: Readonly<SungTally> = Object.freeze({ rounds: 0, points: 0 });

function dayTotals(day: SungDay | undefined): SungTally {
  let sum = ZERO;
  for (const [, tally] of tallies(day)) sum = add(sum, tally);
  return sum;
}

/** Days with at least one sung round (what the day streak counts), in no particular order. */
export function sungDays(history: SungHistory): string[] {
  return Object.keys(history).filter((key) => dayTotals(history[key]).rounds > 0);
}

/** All sung rounds and their stars. */
export function sungTotals(history: SungHistory): SungTally {
  return Object.values(history).map(dayTotals).reduce(add, ZERO);
}

/** Rounds and stars per degree asked over the whole history, of one `mode`. */
export function sungPerDegree(history: SungHistory, mode: Mode): SungDegreeTallies {
  const out: SungDegreeTallies = {};
  for (const day of Object.values(history)) {
    for (const [degree, tally] of tallies(day, mode)) out[degree] = add(out[degree] ?? ZERO, tally);
  }
  return out;
}

/** The day with the most stars; with a tie the earliest keeps the record. Null without stars. */
export function sungBestDay(history: SungHistory): BestDay | null {
  return bestDayOf(history, (day) => dayTotals(day).points);
}

/** Stars of the day of `date`. */
export function sungDayPoints(history: SungHistory, date: Date): number {
  return dayTotals(history[dayKey(date)]).points;
}

/** The last `days` days up to `today`, oldest first, empty days included: the stars (`points`) of the rounds (`attempts`). */
export function sungDailySeries(history: SungHistory, today: Date, days = CHART_DAYS): DayPoint[] {
  return dailySeriesOf(
    history,
    today,
    (day) => {
      const { rounds, points } = dayTotals(day);
      return { attempts: rounds, points };
    },
    days,
  );
}

function isPoints(v: unknown): v is Points {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_POINTS;
}

function isSungTally(v: unknown): v is SungTally {
  return isRecord(v) && isCount(v.rounds) && isCount(v.points) && v.rounds > 0 && v.points <= v.rounds * MAX_POINTS;
}

const isDay = (key: string): key is string => isValidDayKey(key);
const isModeKey = (key: string): key is Mode => isMode(key);
const isDegreeKey = (key: string): key is DegreeId => isDegreeId(key);

function sanitizeSungHistory(raw: unknown): SungHistory {
  const history = cleanEntries(raw, isDay, (day) =>
    cleanEntries(day, isModeKey, (degrees) =>
      cleanEntries(degrees, isDegreeKey, (tally) => (isSungTally(tally) ? { rounds: tally.rounds, points: tally.points } : null)),
    ),
  );
  return (history ?? {}) as SungHistory;
}

function sanitizeSungRecent(raw: unknown, isLevel: (v: unknown) => v is number): SungRound[] {
  if (!Array.isArray(raw)) return [];
  const out: SungRound[] = [];
  // After a dropped entry the next one loses its level: a break in the stint, so the entries around the dropped one
  // never become one run of the same level (`currentStint`).
  let broken = false;
  for (const e of raw as unknown[]) {
    if (!isRecord(e) || !isMode(e.mode) || !isDegreeId(e.degree) || !isPoints(e.points)) {
      broken = true;
      continue;
    }
    const entry: SungRound = { mode: e.mode, degree: e.degree, points: e.points };
    if (typeof e.day === 'string' && isValidDayKey(e.day)) entry.day = e.day;
    if (isLevel(e.level) && !broken) entry.level = e.level;
    broken = false;
    out.push(entry);
  }
  return out.slice(-SUNG_RECENT_CAP);
}

/** Validates the `sung` field read from localStorage; undefined when it is not an object (the field stays absent). */
export function sanitizeSung(raw: unknown, isLevel: (v: unknown) => v is number): SungResults | undefined {
  if (!isRecord(raw)) return undefined;
  return { history: sanitizeSungHistory(raw.history), recent: sanitizeSungRecent(raw.recent, isLevel) };
}
