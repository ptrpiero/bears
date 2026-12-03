export type Mode = 'ascending' | 'descending' | 'harmonic' | 'mixed';
export type Direction = Exclude<Mode, 'mixed'>;

export const MODES: readonly Mode[] = ['ascending', 'descending', 'harmonic', 'mixed'];

export const DIRECTIONS: readonly Direction[] = ['ascending', 'descending', 'harmonic'];

export function isMode(value: unknown): value is Mode {
  return MODES.some((m) => m === value);
}
