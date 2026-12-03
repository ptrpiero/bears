export type Voice = 'S' | 'A' | 'T' | 'B';
/** 'any' mantiene l'estensione generica dell'app (C3–C5 per la nota di partenza). */
export type VoiceSetting = 'any' | Voice;

export const VOICES: readonly Voice[] = ['S', 'A', 'T', 'B'];
export const VOICE_SETTINGS: readonly VoiceSetting[] = ['any', ...VOICES];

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

export function isVoiceSetting(value: unknown): value is VoiceSetting {
  return VOICE_SETTINGS.some((v) => v === value);
}

/** Estensione della voce, o undefined per 'any'. */
export function rangeForVoice(voice: VoiceSetting): NoteRange | undefined {
  return voice === 'any' ? undefined : VOICE_RANGES[voice];
}
