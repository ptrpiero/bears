import { A4_FREQUENCY, A4_MIDI } from '../audio/midi';

export const TOLERANCE_MIN = 10;
export const TOLERANCE_MAX = 50;
export const TOLERANCE_DEFAULT = 25;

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
