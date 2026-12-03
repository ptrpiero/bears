export type Mode = 'ascending' | 'descending' | 'harmonic' | 'mixed';
export type Direction = Exclude<Mode, 'mixed'>;

export const MODES: readonly { id: Mode; label: string }[] = [
  { id: 'ascending', label: 'Ascendente' },
  { id: 'descending', label: 'Discendente' },
  { id: 'harmonic', label: 'Armonico' },
  { id: 'mixed', label: 'Misto' },
];

export const DIRECTIONS: readonly Direction[] = ['ascending', 'descending', 'harmonic'];

export function isMode(value: unknown): value is Mode {
  return MODES.some((m) => m.id === value);
}

export function modeLabel(mode: Mode): string {
  return MODES.find((m) => m.id === mode)?.label ?? mode;
}
