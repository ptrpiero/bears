import { INTERVALS, type IntervalId } from './intervals';

/** Middle C (MIDI). */
export const MIDDLE_C = 60;

/** Ends of the 88-key keyboard: A0 and C8 (MIDI). */
export const FIRST_KEY = 21;
export const LAST_KEY = 108;

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export interface WhiteKey {
  midi: number;
  /** True for middle C: the only labelled key. */
  isMiddleC: boolean;
}

export interface BlackKey {
  midi: number;
  /** Position of the centre, as a fraction of the total width (0-1). */
  center: number;
}

export interface KeyLayout {
  whites: WhiteKey[];
  blacks: BlackKey[];
}

/** Keys from `first` to `last` (inclusive); all 88 keys by default. */
export function buildLayout(first: number = FIRST_KEY, last: number = LAST_KEY): KeyLayout {
  const keys: { midi: number; black: boolean }[] = [];
  for (let midi = first; midi <= last; midi++) keys.push({ midi, black: isBlack(midi) });
  const count = keys.filter((k) => !k.black).length;
  const whites: WhiteKey[] = [];
  const blacks: BlackKey[] = [];
  for (const k of keys) {
    if (k.black) blacks.push({ midi: k.midi, center: whites.length / count });
    else whites.push({ midi: k.midi, isMiddleC: k.midi === MIDDLE_C });
  }
  return { whites, blacks };
}

/** Computer keyboard (home row): semitones above the base C. */
export const COMPUTER_KEYS: Readonly<Record<string, number>> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12,
};

function isBlack(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
}

/**
 * Ends (white keys) of a stretch of keyboard that holds the given notes with `pad` semitones of
 * margin on each side and at least `minWhites` white keys, widened alternately upwards and downwards.
 */
export function stripRange(notes: readonly number[], pad = 2, minWhites = 8): [first: number, last: number] {
  if (notes.length === 0) throw new Error('No notes');
  let first = Math.round(Math.min(...notes)) - pad;
  let last = Math.round(Math.max(...notes)) + pad;
  while (isBlack(first)) first -= 1;
  while (isBlack(last)) last += 1;
  const whites = () => buildLayout(first, last).whites.length;
  let up = true;
  while (whites() < minWhites) {
    if (up) {
      last += 1;
      while (isBlack(last)) last += 1;
    } else {
      first -= 1;
      while (isBlack(first)) first -= 1;
    }
    up = !up;
  }
  return [Math.max(FIRST_KEY, first), Math.min(LAST_KEY, last)];
}

export interface HeldInterval {
  /** Named interval, including the four listening compounds. */
  intervalId: IntervalId;
  /** Extra octaves for unnamed compounds. */
  octaves: number;
}

/** Interval between two keys (any order), or null for the same key. */
export function intervalBetween(a: number, b: number): HeldInterval | null {
  const semitones = Math.abs(Math.round(b) - Math.round(a));
  if (semitones === 0) return null;
  const named = INTERVALS.find(i => i.semitones === semitones);
  if (named) return { intervalId: named.id, octaves: 0 };
  const octaves = Math.floor((semitones - 1) / 12);
  const simple = semitones - 12 * octaves;
  const interval = INTERVALS.find((i) => i.semitones === simple);
  if (!interval) throw new Error(`No interval of ${simple} semitones`);
  return { intervalId: interval.id, octaves };
}

/** Keys that move the focus on the piano keyboard: semitones away, or an absolute key. */
const NAVIGATION: Readonly<Record<string, (midi: number) => number>> = {
  ArrowRight: (m) => m + 1,
  ArrowLeft: (m) => m - 1,
  PageUp: (m) => m + 12,
  PageDown: (m) => m - 12,
  Home: () => FIRST_KEY,
  End: () => LAST_KEY,
};

/**
 * Key reached from `midi` with a navigation key (Left/Right by semitone, PageUp/PageDown by octave,
 * Home/End to the ends), kept on the keyboard; undefined for any other key.
 */
export function navigateKey(midi: number, key: string): number | undefined {
  const move = NAVIGATION[key];
  return move ? Math.min(LAST_KEY, Math.max(FIRST_KEY, move(midi))) : undefined;
}
