import { A4_FREQUENCY, A4_MIDI } from '../audio/midi';
import type { Language } from '../i18n/translations';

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

const NAMES: Record<Language, readonly string[]> = {
  it: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
};

/** Note name with octave (C4 = MIDI 60), in the chosen language. */
export function noteName(midi: number, language: Language): string {
  const rounded = Math.round(midi);
  const name = NAMES[language][((rounded % 12) + 12) % 12] as string;
  return `${name}${Math.floor(rounded / 12) - 1}`;
}
