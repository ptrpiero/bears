/** Interval identifiers, semitone distances and the listening and singing subsets. Translation keys name each interval. */
export type IntervalId =
  | 'P1'
  | 'm2'
  | 'M2'
  | 'm3'
  | 'M3'
  | 'P4'
  | 'TT'
  | 'P5'
  | 'm6'
  | 'M6'
  | 'm7'
  | 'M7'
  | 'P8'
  | 'M9'
  | 'm10'
  | 'M10'
  | 'P12';

export interface Interval {
  id: IntervalId;
  semitones: number;
}

export const INTERVALS: readonly Interval[] = [
  // Unison exists only in singing: it appears neither in the answers nor in the listening levels.
  { id: 'P1', semitones: 0 },
  { id: 'm2', semitones: 1 },
  { id: 'M2', semitones: 2 },
  { id: 'm3', semitones: 3 },
  { id: 'M3', semitones: 4 },
  { id: 'P4', semitones: 5 },
  { id: 'TT', semitones: 6 },
  { id: 'P5', semitones: 7 },
  { id: 'm6', semitones: 8 },
  { id: 'M6', semitones: 9 },
  { id: 'm7', semitones: 10 },
  { id: 'M7', semitones: 11 },
  { id: 'P8', semitones: 12 },
  { id: 'M9', semitones: 14 },
  { id: 'm10', semitones: 15 },
  { id: 'M10', semitones: 16 },
  { id: 'P12', semitones: 19 },
];

export const INTERVAL_IDS: readonly IntervalId[] = INTERVALS.map((i) => i.id);

/** Intervals available only in singing. */
export const SING_ONLY_IDS: readonly IntervalId[] = ['P1'];

/** Listening intervals (all except unison). */
export const CHOOSE_INTERVAL_IDS: readonly IntervalId[] = INTERVAL_IDS.filter((id) => !SING_ONLY_IDS.includes(id));

/** Compounds are listening-only, including in custom practice. */
export const COMPOUND_IDS = INTERVALS.filter(i => i.semitones > 12).map(i => i.id);
export const SING_INTERVAL_IDS = INTERVAL_IDS.filter(id => !COMPOUND_IDS.includes(id));

export function isSingIntervalId(value: unknown): value is IntervalId {
  return isIntervalId(value) && SING_INTERVAL_IDS.includes(value);
}

const BY_ID = new Map<IntervalId, Interval>(INTERVALS.map((i) => [i.id, i]));

export function getInterval(id: IntervalId): Interval {
  const interval = BY_ID.get(id);
  if (!interval) throw new Error(`Unknown interval: ${id}`);
  return interval;
}

export function isIntervalId(value: unknown): value is IntervalId {
  return typeof value === 'string' && BY_ID.has(value as IntervalId);
}

export function isChooseIntervalId(value: unknown): value is IntervalId {
  return isIntervalId(value) && !SING_ONLY_IDS.includes(value);
}

/** Sorts by increasing size and removes duplicates. */
export function sortIntervalIds(ids: readonly IntervalId[]): IntervalId[] {
  return INTERVAL_IDS.filter((id) => ids.includes(id));
}
