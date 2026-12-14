import { A4_FREQUENCY, A4_MIDI } from '../audio/midi';
import type { LevelNumber, LevelSetting } from './levels';

export const TOLERANCE_MIN = 10;
export const TOLERANCE_MAX = 50;
export const TOLERANCE_DEFAULT = 25;
export type Tolerance = number | 'auto';
export type SingJudge = 'class' | 'exact';

export const OCTAVE_VERIFIED_FROM_LEVEL = 2;

const TOLERANCE_BY_LEVEL: Readonly<Record<LevelNumber, number>> = {
  1: 35, 2: 30, 3: 30, 4: 25, 5: 25, 6: 25, 7: 20, 8: 15,
};

/** Degrees and the tuner omit the interval level and use the standard tolerance in Auto. */
export function effectiveTolerance(tolerance: Tolerance, level: LevelSetting = 'custom'): number {
  if (tolerance !== 'auto') return tolerance;
  return level === 'custom' ? TOLERANCE_DEFAULT : TOLERANCE_BY_LEVEL[level];
}

export function singJudge(level: LevelSetting): SingJudge {
  return level === 'custom' || level >= OCTAVE_VERIFIED_FROM_LEVEL ? 'exact' : 'class';
}

/** Frequency → fractional MIDI number. */
export function frequencyToMidi(frequency: number): number {
  return A4_MIDI + 12 * Math.log2(frequency / A4_FREQUENCY);
}

/** Brings an error in cents into the range (−600, 600]: ignores octave differences. */
export function foldCents(cents: number): number {
  const folded = ((((cents + 600) % 1200) + 1200) % 1200) - 600;
  return folded === -600 ? 600 : folded;
}

/**
 * The 12 pitch-class names of a language, from C, sharps written with ♯ (e.g. `Do`, `Do♯`… or
 * `C`, `C♯`…). Each UI language supplies its own (`src/i18n/locales/*`).
 */
export type NoteNames = readonly [string, string, string, string, string, string, string, string, string, string, string, string];

/**
 * Note name with octave in scientific numbering (middle C = MIDI 60 = 4, in every language), e.g.
 * `C4`, `Do♯4`. The UI calls it through `noteName(midi, language)` in `src/i18n/format.ts`.
 */
export function formatNote(midi: number, names: NoteNames): string {
  const rounded = Math.round(midi);
  const name = names[((rounded % 12) + 12) % 12] as string;
  return `${name}${Math.floor(rounded / 12) - 1}`;
}

/** Splits a name from `formatNote` into pitch class and octave: `"La♯4"` → `["La♯", "4"]`, `"C-1"` → `["C", "-1"]`. */
export function splitNoteName(name: string): [string, string] {
  const match = /^(.*?)(-?\d+)$/.exec(name);
  return match ? [match[1] as string, match[2] as string] : [name, ''];
}
