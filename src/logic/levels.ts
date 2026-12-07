import { sortIntervalIds, type IntervalId } from './intervals';
import { modeForPractice, SING_DIRECTIONS, type Direction, type Mode } from './modes';

export type LevelNumber = 1 | 2 | 3 | 4;
export type LevelSetting = LevelNumber | 'custom';

export const LEVEL_NUMBERS: readonly LevelNumber[] = [1, 2, 3, 4];

/** Intervalli aggiunti da ciascun livello dell'ascolto (i livelli sono cumulativi). */
const LEVEL_ADDITIONS: Record<LevelNumber, readonly IntervalId[]> = {
  1: ['M3', 'P5', 'P8'],
  2: ['M2', 'P4', 'M6'],
  3: ['m2', 'm3', 'm6', 'm7', 'M7'],
  4: ['TT'],
};

/**
 * Livelli del canto: per la voce le note vicine sono più facili dei salti, e salire è più facile
 * che scendere. Si parte dall'unisono, che serve anche a verificare microfono e ottava.
 */
const SING_LEVEL_ADDITIONS: Record<LevelNumber, readonly IntervalId[]> = {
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

function cumulative(additions: Record<LevelNumber, readonly IntervalId[]>, level: LevelNumber): IntervalId[] {
  const result: IntervalId[] = [];
  for (const n of LEVEL_NUMBERS) {
    if (n > level) break;
    result.push(...additions[n]);
  }
  return result;
}

export function intervalsForLevel(level: LevelNumber): IntervalId[] {
  return cumulative(LEVEL_ADDITIONS, level);
}

export function intervalsForSingLevel(level: LevelNumber): IntervalId[] {
  return cumulative(SING_LEVEL_ADDITIONS, level);
}

export function isLevelNumber(value: unknown): value is LevelNumber {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function isLevelSetting(value: unknown): value is LevelSetting {
  return isLevelNumber(value) || value === 'custom';
}

export function resolveIntervals(level: LevelSetting, custom: readonly IntervalId[]): IntervalId[] {
  return level === 'custom' ? [...custom] : intervalsForLevel(level);
}

export function resolveSingIntervals(level: LevelSetting, custom: readonly IntervalId[]): IntervalId[] {
  return level === 'custom' ? [...custom] : intervalsForSingLevel(level);
}

/** Quesiti riusciti di fila (con almeno 2 punti) che al livello 2 del canto aggiungono le discese. */
export const DESCENDING_UNLOCK_RUN = 3;

/**
 * Direzioni del canto per un livello numerato: il livello 1 sale soltanto; il livello 2 sale e,
 * dopo una serie di quesiti riusciti nella sessione, scende anche; dal 3 in poi entrambe.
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
 * Quesiti possibili nel canto. Con i livelli numerati la direzione la decide il livello;
 * con il livello personalizzato vale la direzione scelta dall'utente.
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

/** Self-assessed experience asked by the onboarding; 'unsure' starts from the beginning. */
export type Experience = 'unsure' | 'beginner' | 'intermediate' | 'advanced';
export const EXPERIENCES: readonly Experience[] = ['unsure', 'beginner', 'intermediate', 'advanced'];

const EXPERIENCE_LEVEL: Record<Experience, LevelNumber> = {
  unsure: 1,
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

/**
 * Starting levels for a self-assessed experience, the same for listening and singing. Level 4 is
 * left to the mastery suggestions: an "advanced" guess still starts one step below everything.
 */
export function levelsForExperience(experience: Experience): { level: LevelNumber; singLevel: LevelNumber } {
  const level = EXPERIENCE_LEVEL[experience];
  return { level, singLevel: level };
}
