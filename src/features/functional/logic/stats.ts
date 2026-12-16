/**
 * Functional statistics: results aggregated per local day → mode → question kind → degree, as
 * `{ right, total }` tallies. `mode` (major) and `kind` (degree) are stored from v1, so later phases (minor,
 * melodies, chords) add buckets instead of migrating. A chord (#143) is tallied under its root, kind `chord`: the
 * totals and the day series count it as one answer, but `perDegree` leaves it out and `perChord` reads it alone. Pure; imports only the functional vocabulary and the
 * shared day helpers (never the interval domain's `core/intervals/logic/stats.ts`, decision D18).
 */
import { addDays, CHART_DAYS, dayKey, isValidDayKey } from '../../../shared/logic/days';
import { isDegreeId, isMode, isQuestionKind, type DegreeId, type Mode, type QuestionKind } from './degrees';

/** Answers to one degree: how many were right out of how many. */
export interface Tally {
  right: number;
  total: number;
}

export type DegreeTallies = Partial<Record<DegreeId, Tally>>;
export type KindTallies = Partial<Record<QuestionKind, DegreeTallies>>;
export type DayRecord = Partial<Record<Mode, KindTallies>>;

/** Results per local day (key: `YYYY-MM-DD`). */
export type FunctionalHistory = Record<string, DayRecord>;

/** One answer to a question about the degree `asked`. */
export interface Answer {
  mode: Mode;
  kind: QuestionKind;
  asked: DegreeId;
  answered: DegreeId;
}

export function emptyHistory(): FunctionalHistory {
  return {};
}

/** An answer is right when the degree answered is the degree asked (ids carry no octave: octave-folded). */
export function isRight(answer: Pick<Answer, 'asked' | 'answered'>): boolean {
  return answer.asked === answer.answered;
}

/** Adds an answer to the day of `date`, under the degree that was asked. Returns a new history. */
export function recordInHistory(history: FunctionalHistory, answer: Answer, date: Date): FunctionalHistory {
  const key = dayKey(date);
  const day = history[key] ?? {};
  const kinds = day[answer.mode] ?? {};
  const degrees = kinds[answer.kind] ?? {};
  const before = degrees[answer.asked] ?? { right: 0, total: 0 };
  const tally: Tally = { right: before.right + (isRight(answer) ? 1 : 0), total: before.total + 1 };
  return {
    ...history,
    [key]: { ...day, [answer.mode]: { ...kinds, [answer.kind]: { ...degrees, [answer.asked]: tally } } },
  };
}

/** Every degree tally of a day record, of one `mode` or of all, of the kinds `which` accepts (all by default). */
function* tallies(day: DayRecord | undefined, mode?: Mode, which: (kind: QuestionKind) => boolean = () => true): Generator<[DegreeId, Tally]> {
  for (const [m, kinds] of Object.entries(day ?? {}) as [Mode, KindTallies][]) {
    if (mode !== undefined && m !== mode) continue;
    for (const [kind, degrees] of Object.entries(kinds) as [QuestionKind, DegreeTallies][]) {
      if (!which(kind)) continue;
      for (const entry of Object.entries(degrees) as [DegreeId, Tally][]) yield entry;
    }
  }
}

function dayTotals(day: DayRecord | undefined): Tally {
  const sum: Tally = { right: 0, total: 0 };
  for (const [, tally] of tallies(day)) {
    sum.right += tally.right;
    sum.total += tally.total;
  }
  return sum;
}

/** The days with at least one answer, in no particular order. */
export function practiceDays(history: FunctionalHistory): string[] {
  return Object.keys(history).filter((key) => dayTotals(history[key]).total > 0);
}

/** All answers of the history. */
export function totals(history: FunctionalHistory): Tally {
  const sum: Tally = { right: 0, total: 0 };
  for (const day of Object.values(history)) {
    const t = dayTotals(day);
    sum.right += t.right;
    sum.total += t.total;
  }
  return sum;
}

/** Answers per degree over the whole history (single degrees and melody notes, never chords), of one `mode` (the Degrees stats show major and minor apart) or of all; only the degrees asked. */
export function perDegree(history: FunctionalHistory, mode?: Mode): DegreeTallies {
  return tallyBy(history, mode, (kind) => kind !== 'chord');
}

/** Answers per chord (by root) over the whole history, of one `mode` or of all; only the chords asked. */
export function perChord(history: FunctionalHistory, mode?: Mode): DegreeTallies {
  return tallyBy(history, mode, (kind) => kind === 'chord');
}

function tallyBy(history: FunctionalHistory, mode: Mode | undefined, which: (kind: QuestionKind) => boolean): DegreeTallies {
  const out: DegreeTallies = {};
  for (const day of Object.values(history)) {
    for (const [degree, tally] of tallies(day, mode, which)) {
      const before = out[degree] ?? { right: 0, total: 0 };
      out[degree] = { right: before.right + tally.right, total: before.total + tally.total };
    }
  }
  return out;
}

export interface BestDay {
  key: string;
  /** Right answers of that day. */
  points: number;
}

/** The day with the most points (`pointsOf` a day record) in `history`; with a tie the earliest keeps the record. Null without points. Shared with the sung results. */
export function bestDayOf<D>(history: Readonly<Record<string, D>>, pointsOf: (day: D | undefined) => number): BestDay | null {
  let best: BestDay | null = null;
  for (const key of Object.keys(history).sort()) {
    const points = pointsOf(history[key]);
    if (points > 0 && (best === null || points > best.points)) best = { key, points };
  }
  return best;
}

/** The day with the most right answers; with a tie the earliest keeps the record. Null without right answers. */
export function bestDay(history: FunctionalHistory): BestDay | null {
  return bestDayOf(history, (day) => dayTotals(day).right);
}

/** Right answers of the day of `date`. */
export function dayPoints(history: FunctionalHistory, date: Date): number {
  return dayTotals(history[dayKey(date)]).right;
}

/** One day of the chart series: right answers (`points`) out of `attempts`. */
export interface DayPoint {
  key: string;
  attempts: number;
  points: number;
}

/** The last `days` days up to `today`, oldest first, empty days included, each through `pointOf` its day record. Shared with the sung results. */
export function dailySeriesOf<D>(
  history: Readonly<Record<string, D>>,
  today: Date,
  pointOf: (day: D | undefined) => Omit<DayPoint, 'key'>,
  days = CHART_DAYS,
): DayPoint[] {
  const end = dayKey(today);
  return Array.from({ length: days }, (_, i) => {
    const key = addDays(end, i - days + 1);
    return { key, ...pointOf(history[key]) };
  });
}

/** The last `days` days up to `today`, oldest first, empty days included: points = right answers of the day. */
export function dailySeries(history: FunctionalHistory, today: Date, days = CHART_DAYS): DayPoint[] {
  return dailySeriesOf(
    history,
    today,
    (day) => {
      const { right, total } = dayTotals(day);
      return { attempts: total, points: right };
    },
    days,
  );
}

export function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isTally(v: unknown): v is Tally {
  return isRecord(v) && isCount(v.right) && isCount(v.total) && v.total > 0 && v.right <= v.total;
}

/** Keeps the valid entries of `{ key: value }`, each value through `clean`; null when nothing is left. */
export function cleanEntries<K extends string, V>(
  raw: unknown,
  isKey: (key: string) => key is K,
  clean: (value: unknown) => V | null,
): Partial<Record<K, V>> | null {
  if (!isRecord(raw)) return null;
  const out: Partial<Record<K, V>> = {};
  let any = false;
  for (const [key, value] of Object.entries(raw)) {
    if (!isKey(key)) continue;
    const cleaned = clean(value);
    if (cleaned === null) continue;
    out[key] = cleaned;
    any = true;
  }
  return any ? out : null;
}

const isDay = (key: string): key is string => isValidDayKey(key);
const isModeKey = (key: string): key is Mode => isMode(key);
const isKindKey = (key: string): key is QuestionKind => isQuestionKind(key);
const isDegreeKey = (key: string): key is DegreeId => isDegreeId(key);

/** Validates the history read from localStorage: whatever is invalid is dropped, entry by entry. */
export function sanitizeHistory(raw: unknown): FunctionalHistory {
  const history = cleanEntries(raw, isDay, (day) =>
    cleanEntries(day, isModeKey, (kinds) =>
      cleanEntries(kinds, isKindKey, (degrees) =>
        cleanEntries(degrees, isDegreeKey, (tally) => (isTally(tally) ? { right: tally.right, total: tally.total } : null)),
      ),
    ),
  );
  return (history ?? emptyHistory()) as FunctionalHistory;
}
