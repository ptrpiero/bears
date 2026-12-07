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

/** Voci predefinite: una sola, Soprano. */
export const DEFAULT_VOICES: readonly Voice[] = ['S'];

/** Elenco valido: almeno una voce, senza duplicati. */
export function isVoiceList(value: unknown): value is Voice[] {
  return (
    Array.isArray(value) && value.length > 0 && value.every(isVoice) && new Set(value).size === value.length
  );
}

/** Attiva o disattiva una voce, mantenendone sempre almeno una; l'ordine è quello canonico S-A-T-B. */
export function toggleVoice(current: readonly Voice[], voice: Voice): Voice[] {
  const next = current.includes(voice) ? current.filter((v) => v !== voice) : [...current, voice];
  return next.length === 0 ? [...current] : VOICES.filter((v) => next.includes(v));
}

/** Estensione che copre tutte le voci scelte (le estensioni si sovrappongono, quindi è continua). */
export function rangeForVoices(voices: readonly Voice[]): NoteRange {
  const ranges = voices.map((v) => VOICE_RANGES[v]);
  return {
    low: Math.min(...ranges.map((r) => r.low)),
    high: Math.max(...ranges.map((r) => r.high)),
  };
}

/**
 * Voice that best fits a measured range (lowest and highest comfortable note, MIDI): the one that
 * covers most of it, and with a tie the one whose middle is closest to the middle of the range.
 */
export function voiceForRange(a: number, b: number): Voice {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const middle = (low + high) / 2;
  let best: Voice = 'S';
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const v of VOICES) {
    const r = VOICE_RANGES[v];
    const overlap = Math.max(0, Math.min(high, r.high) - Math.max(low, r.low));
    // Overlap first; distance between the middles only breaks ties (it is always below 1 here).
    const score = overlap - Math.abs(middle - (r.low + r.high) / 2) / 100;
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}
