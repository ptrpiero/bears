import type { IntervalId } from './intervals';

export type LevelNumber = 1 | 2 | 3 | 4;
export type LevelSetting = LevelNumber | 'custom';

export const LEVEL_NUMBERS: readonly LevelNumber[] = [1, 2, 3, 4];

/** Intervalli aggiunti da ciascun livello (i livelli sono cumulativi). */
const LEVEL_ADDITIONS: Record<LevelNumber, readonly IntervalId[]> = {
  1: ['M3', 'P5', 'P8'],
  2: ['M2', 'P4', 'M6'],
  3: ['m2', 'm3', 'm6', 'm7', 'M7'],
  4: ['TT'],
};

export const MIN_CUSTOM_INTERVALS = 2;

export function intervalsForLevel(level: LevelNumber): IntervalId[] {
  const result: IntervalId[] = [];
  for (const n of LEVEL_NUMBERS) {
    if (n > level) break;
    result.push(...LEVEL_ADDITIONS[n]);
  }
  return result;
}

export function isLevelNumber(value: unknown): value is LevelNumber {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function levelLabel(level: LevelSetting): string {
  return level === 'custom' ? 'Personalizzato' : `Livello ${level}`;
}

export function resolveIntervals(level: LevelSetting, custom: readonly IntervalId[]): IntervalId[] {
  return level === 'custom' ? [...custom] : intervalsForLevel(level);
}
