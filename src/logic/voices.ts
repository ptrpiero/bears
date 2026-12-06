export type Voice = 'S' | 'A' | 'T' | 'B';
export const VOICES: readonly Voice[] = ['S', 'A', 'T', 'B'];

export interface NoteRange {
  /** Nota più grave (MIDI, C4 = 60). */
  low: number;
  /** Nota più acuta (MIDI). */
  high: number;
}

/** Estensioni di riferimento per coro amatoriale (MIDI, C4 = 60). */
export const VOICE_RANGES: Readonly<Record<Voice, NoteRange>> = {
  S: { low: 60, high: 79 }, // C4–G5
  A: { low: 55, high: 74 }, // G3–D5
  T: { low: 48, high: 67 }, // C3–G4
  B: { low: 40, high: 62 }, // E2–D4
};

export function isVoice(value: unknown): value is Voice {
  return VOICES.some((v) => v === value);
}
