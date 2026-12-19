/** Nominal SATB ranges and validation for measured ranges. A measured range takes precedence when selected. */
import { FIRST_KEY, LAST_KEY } from './piano';

export const MIN_MEASURED_SPAN = 7;

export type Voice = 'S' | 'A' | 'T' | 'B';
export const VOICES: readonly Voice[] = ['S', 'A', 'T', 'B'];

export interface NoteRange {
  /** Lowest note (MIDI, C4 = 60). */
  low: number;
  /** Highest note (MIDI). */
  high: number;
}

/** Reference ranges for an amateur choir (MIDI, C4 = 60). */
export const VOICE_RANGES: Readonly<Record<Voice, NoteRange>> = {
  S: { low: 60, high: 79 }, // C4–G5
  A: { low: 55, high: 74 }, // G3–D5
  T: { low: 48, high: 67 }, // C3–G4
  B: { low: 40, high: 62 }, // E2–D4
};

export function sanitizeNoteRange(value: unknown): NoteRange | null {
  if (!value || typeof value !== 'object') return null;
  const { low, high } = value as Record<string, unknown>;
  return typeof low === 'number' && typeof high === 'number'
    && Number.isInteger(low) && Number.isInteger(high)
    && low >= FIRST_KEY && high <= LAST_KEY && high - low >= MIN_MEASURED_SPAN
    ? { low, high } : null;
}

export function isVoice(value: unknown): value is Voice {
  return VOICES.some((v) => v === value);
}

/** Default voices: just one, Soprano. */
export const DEFAULT_VOICES: readonly Voice[] = ['S'];

/** Valid list: at least one voice, no duplicates. */
export function isVoiceList(value: unknown): value is Voice[] {
  return (
    Array.isArray(value) && value.length > 0 && value.every(isVoice) && new Set(value).size === value.length
  );
}

/** Toggles a voice, always keeping at least one; the order is the canonical S-A-T-B. */
export function toggleVoice(current: readonly Voice[], voice: Voice): Voice[] {
  const next = current.includes(voice) ? current.filter((v) => v !== voice) : [...current, voice];
  return next.length === 0 ? [...current] : VOICES.filter((v) => next.includes(v));
}

/** The active measured or hand-set range takes precedence over the nominal voice range. */
export function singingRange({ measuredRange, voices }: { measuredRange: NoteRange | null; voices: readonly Voice[] }): NoteRange {
  return measuredRange ?? rangeForVoices(voices);
}

/** Range covering all the chosen voices (the ranges overlap, so it is continuous). */
export function rangeForVoices(voices: readonly Voice[]): NoteRange {
  const ranges = voices.map((v) => VOICE_RANGES[v]);
  return {
    low: Math.min(...ranges.map((r) => r.low)),
    high: Math.max(...ranges.map((r) => r.high)),
  };
}

function sortedRange(a: number, b: number): NoteRange {
  return { low: Math.min(a, b), high: Math.max(a, b) };
}

function middle(r: NoteRange): number {
  return (r.low + r.high) / 2;
}

/**
 * Voice that best fits a measured range (lowest and highest comfortable note, MIDI): the one that
 * covers most of it, and with a tie the one whose middle is closest to the middle of the range.
 */
export function voiceForRange(a: number, b: number): Voice {
  const measured = sortedRange(a, b);
  const { low, high } = measured;
  let best: Voice = 'S';
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const v of VOICES) {
    const r = VOICE_RANGES[v];
    const overlap = Math.max(0, Math.min(high, r.high) - Math.max(low, r.low));
    // Overlap first; distance between the middles only breaks ties (it is always below 1 here).
    const score = overlap - Math.abs(middle(measured) - middle(r)) / 100;
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}

/** At most this many voices are chosen when several contain the whole measured range. */
const MAX_CONTAINING = 2;

/**
 * Voices that fit a measured range (lowest and highest comfortable note, MIDI), in S-A-T-B order.
 * Pitch alone cannot tell a low female voice from a high male one, so every voice that fits is
 * chosen and the singing range covers them all (`rangeForVoices`):
 * - when one or more voices contain the whole range (it lies where they overlap, e.g. G3–G4 in
 *   both Alto and Tenor), the MAX_CONTAINING of them whose middle is closest to the range's;
 * - otherwise the best voice (`voiceForRange`) and its neighbours, added one by one on the side
 *   left uncovered, until together they cover the range (or no voice is left on that side).
 */
export function voicesForRange(a: number, b: number): Voice[] {
  const measured = sortedRange(a, b);
  const containing = VOICES.filter((v) => VOICE_RANGES[v].low <= measured.low && VOICE_RANGES[v].high >= measured.high);
  if (containing.length > 0) {
    const distance = (v: Voice) => Math.abs(middle(VOICE_RANGES[v]) - middle(measured));
    // A stable sort keeps the S-A-T-B order between voices at the same distance.
    const closest = [...containing].sort((x, y) => distance(x) - distance(y)).slice(0, MAX_CONTAINING);
    return VOICES.filter((v) => closest.includes(v));
  }
  // VOICES runs from the highest voice to the lowest: a lower index is a higher voice.
  const best = VOICES.indexOf(voiceForRange(a, b));
  let top = best;
  let bottom = best;
  while (top > 0 && VOICE_RANGES[VOICES[top] as Voice].high < measured.high) top -= 1;
  while (bottom < VOICES.length - 1 && VOICE_RANGES[VOICES[bottom] as Voice].low > measured.low) bottom += 1;
  return VOICES.slice(top, bottom + 1);
}
