/** Direction and practice modes. Singing excludes harmonic questions, and mixed mode uses the directions offered by the current pool. */
export type Mode = 'ascending' | 'descending' | 'harmonic' | 'mixed';
export type Direction = Exclude<Mode, 'mixed'>;

export const MODES: readonly Mode[] = ['ascending', 'descending', 'harmonic', 'mixed'];

export const DIRECTIONS: readonly Direction[] = ['ascending', 'descending', 'harmonic'];

export function isMode(value: unknown): value is Mode {
  return MODES.some((m) => m === value);
}

/** Directions possible when singing: the given note is always the start note. */
export const SING_DIRECTIONS: readonly Direction[] = ['ascending', 'descending'];

/** Modes selectable when singing ("harmonic" would be the same as "ascending"). */
export const SING_MODES: readonly Mode[] = ['ascending', 'descending', 'mixed'];

/** Effective mode: when singing, "harmonic" is the same as "ascending". */
export function modeForPractice(mode: Mode, singing: boolean): Mode {
  return singing && mode === 'harmonic' ? 'ascending' : mode;
}

/** Directions a pool asks: those allowed in mixed mode (default: all), otherwise the fixed one. */
export function poolDirections(mode: Mode, directions: readonly Direction[] = DIRECTIONS): readonly Direction[] {
  return mode === 'mixed' ? directions : [mode];
}
