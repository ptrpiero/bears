import { COMPOUND_IDS, sortIntervalIds, type IntervalId } from './intervals';
import { DIRECTIONS, modeForPractice, SING_DIRECTIONS, type Direction, type Mode } from './modes';

export const LEVEL_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type LevelNumber = typeof LEVEL_NUMBERS[number];
export type LevelSetting = LevelNumber | 'custom';
export const MAX_LEVEL = LEVEL_NUMBERS[LEVEL_NUMBERS.length - 1]!;
export const SEMITONE_LABEL_LIMIT = 5;
export const LEVEL_HINT_LIMIT = 6;

interface LevelSpec {
  adds: readonly IntervalId[];
  directions: readonly Direction[];
}

const UP = ['ascending'] as const;
const DOWN = ['descending'] as const;
const MELODIC = ['ascending', 'descending'] as const;

/**
 * Listening. Each row keeps all previous intervals and sets its own directions.
 *
 * Level | Adds         | Total | Presentation
 * 1     | M3 P5 P8     |  3    | ascending
 * 2     | m3 P4        |  5    | ascending
 * 3     | M2 M6 m6     |  8    | ascending
 * 4     | m2 m7 M7 TT  | 12    | ascending
 * 5     |              | 12    | descending
 * 6     |              | 12    | both melodic directions
 * 7     |              | 12    | melodic and harmonic
 * 8     | M9 m10 M10 P12 | 16  | melodic and harmonic
 */
export const LISTEN_LEVELS: Record<LevelNumber, LevelSpec> = {
  1: { adds: ['M3', 'P5', 'P8'], directions: UP },
  2: { adds: ['m3', 'P4'], directions: UP },
  3: { adds: ['M2', 'M6', 'm6'], directions: UP },
  4: { adds: ['m2', 'm7', 'M7', 'TT'], directions: UP },
  5: { adds: [], directions: DOWN },
  6: { adds: [], directions: MELODIC },
  7: { adds: [], directions: DIRECTIONS },
  8: { adds: COMPOUND_IDS, directions: DIRECTIONS },
};

/**
 * Singing progression for #205. Requires exact octave judgement from level 2 (#204)
 * and the margin and tolerance changes at levels 7 and 8 (#216, #207).
 *
 * Level | Adds       | Total | Presentation
 * 1     | M2 m3 M3   |  3    | ascending
 * 2     | P4 P5 P8   |  6    | ascending
 * 3     | m2 m6 M6   |  9    | ascending
 * 4     | m7 M7 TT   | 12    | ascending
 * 5     |            | 12    | descending
 * 6     |            | 12    | both melodic directions
 * 7     |            | 12    | both, 1 semitone margin, 20 cents
 * 8     |            | 12    | both, no margin, 15 cents
 */
export const SING_LEVELS: Record<LevelNumber, LevelSpec> = {
  1: { adds: ['M2', 'm3', 'M3'], directions: UP },
  2: { adds: ['P4', 'P5', 'P8'], directions: UP },
  3: { adds: ['m2', 'm6', 'M6'], directions: UP },
  4: { adds: ['m7', 'M7', 'TT'], directions: UP },
  5: { adds: [], directions: DOWN },
  6: { adds: [], directions: MELODIC },
  7: { adds: [], directions: MELODIC },
  8: { adds: [], directions: MELODIC },
};

// Retain the existing four playable singing levels until the judge can check octaves.
export const SING_LEVEL_NUMBERS = [1, 2, 3, 4] as const;
const SING_LEVEL_ADDITIONS: Record<typeof SING_LEVEL_NUMBERS[number], readonly IntervalId[]> = {
  1: ['P1', 'M2'],
  2: ['m2', 'm3', 'M3'],
  3: ['P4', 'P5', 'P8'],
  4: ['m6', 'M6', 'm7', 'M7', 'TT'],
};

export const MIN_CUSTOM_INTERVALS = 2;

/**
 * Adds or removes an interval from a custom list, keeping it sorted. Removing is refused (the list is
 * returned unchanged) when it would leave fewer than `MIN_CUSTOM_INTERVALS` intervals.
 */
export function toggleCustomInterval(selected: readonly IntervalId[], id: IntervalId): IntervalId[] {
  const has = selected.includes(id);
  if (has && selected.length <= MIN_CUSTOM_INTERVALS) return [...selected];
  return sortIntervalIds(has ? selected.filter((x) => x !== id) : [...selected, id]);
}

export function cumulative(levels: Record<LevelNumber, LevelSpec>, level: LevelNumber): IntervalId[] {
  return LEVEL_NUMBERS.filter(n => n <= level).flatMap(n => levels[n].adds);
}

export function intervalsForLevel(level: LevelNumber): IntervalId[] {
  return cumulative(LISTEN_LEVELS, level);
}

export function intervalsForSingLevel(level: LevelNumber): IntervalId[] {
  return SING_LEVEL_NUMBERS.filter(n => n <= level).flatMap(n => SING_LEVEL_ADDITIONS[n]);
}

export function isLevelNumber(value: unknown): value is LevelNumber {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_LEVEL;
}

/** Read saved levels without a migration. Invalid input uses the default. */
export function playableLevel(value: unknown, levels: readonly LevelNumber[] = LEVEL_NUMBERS): LevelSetting {
  if (value === 'custom') return value;
  if (typeof value !== 'number' || !Number.isInteger(value)) return 1;
  return levels.filter(n => n <= value).at(-1) ?? 1;
}

export function resolveIntervals(level: LevelSetting, custom: readonly IntervalId[]): IntervalId[] {
  return level === 'custom' ? [...custom] : intervalsForLevel(level);
}

export function resolveSingIntervals(level: LevelSetting, custom: readonly IntervalId[]): IntervalId[] {
  return level === 'custom' ? [...custom] : intervalsForSingLevel(level);
}

/** Successful rounds in a row (with at least 2 points) that add descending at singing level 2. */
export const DESCENDING_UNLOCK_RUN = 3;

/**
 * Singing directions for a numbered level: level 1 only goes up; level 2 goes up and, after a run
 * of successful rounds in the session, also down; from 3 on, both.
 */
export function singDirections(level: LevelNumber, descendingUnlocked: boolean): Direction[] {
  if (level === 1 || (level === 2 && !descendingUnlocked)) return ['ascending'];
  return ['ascending', 'descending'];
}

export interface SingPool {
  intervals: IntervalId[];
  mode: Mode;
  directions: readonly Direction[];
}

/**
 * Possible questions in singing. With the numbered levels the level decides the direction;
 * with the custom level the user's chosen direction applies.
 */
export function singPool(
  level: LevelSetting,
  custom: readonly IntervalId[],
  mode: Mode,
  descendingUnlocked: boolean,
): SingPool {
  const intervals = resolveSingIntervals(level, custom);
  if (level === 'custom') return { intervals, mode: modeForPractice(mode, true), directions: SING_DIRECTIONS };
  const directions = singDirections(level, descendingUnlocked);
  return { intervals, mode: directions.length === 1 ? (directions[0] as Direction) : 'mixed', directions };
}

/** Self-assessed experience asked by the onboarding; 'beginner' (also for the unsure) starts from the beginning. */
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export const EXPERIENCES: readonly Experience[] = ['beginner', 'intermediate', 'advanced'];

const EXPERIENCE_LEVEL: Record<Experience, LevelNumber> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

/** Recognition experience sets listening to 1–3 and singing to at most 2. */
export function levelsForExperience(experience: Experience): { level: LevelNumber; singLevel: LevelNumber } {
  const level = EXPERIENCE_LEVEL[experience];
  return { level, singLevel: level > 2 ? 2 : level };
}
