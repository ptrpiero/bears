export type Mode = 'ascending' | 'descending' | 'harmonic' | 'mixed';
export type Direction = Exclude<Mode, 'mixed'>;

export const MODES: readonly Mode[] = ['ascending', 'descending', 'harmonic', 'mixed'];

export const DIRECTIONS: readonly Direction[] = ['ascending', 'descending', 'harmonic'];

export function isMode(value: unknown): value is Mode {
  return MODES.some((m) => m === value);
}

/** Direzioni possibili quando si canta: la nota data è sempre quella di partenza. */
export const SING_DIRECTIONS: readonly Direction[] = ['ascending', 'descending'];

/** Modalità selezionabili quando si canta ("armonico" coinciderebbe con "ascendente"). */
export const SING_MODES: readonly Mode[] = ['ascending', 'descending', 'mixed'];

/** Modalità effettiva: cantando, "armonico" equivale a "ascendente". */
export function modeForPractice(mode: Mode, singing: boolean): Mode {
  return singing && mode === 'harmonic' ? 'ascending' : mode;
}

/** Directions a pool asks: those allowed in mixed mode (default: all), otherwise the fixed one. */
export function poolDirections(mode: Mode, directions: readonly Direction[] = DIRECTIONS): readonly Direction[] {
  return mode === 'mixed' ? directions : [mode];
}
