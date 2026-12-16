import { INTERVALS, type IntervalId } from '../../intervals/logic/intervals';

/** The full keyboard spans A0–C8 and the computer keys start one octave apart, at C1–C7. */

/** Middle C (MIDI). */
export const MIDDLE_C = 60;

/** Ends of the 88-key keyboard: A0 and C8 (MIDI). */
export const FIRST_KEY = 21;
export const LAST_KEY = 108;

export const LOWEST_BASE_C = 24;
export const HIGHEST_BASE_C = LAST_KEY - 12;
export const SEQUENCE_MS = 1_000;
export const READOUT_HOLD_MS = 1_500;

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export interface WhiteKey {
  midi: number;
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
    else whites.push({ midi: k.midi });
  }
  return { whites, blacks };
}

const { whites: fullWhites, blacks: fullBlacks } = buildLayout();
const WHITE_COUNT = fullWhites.length;
const WHITE_WIDTH = 100 / WHITE_COUNT;
/** A 44 px step at the default root size, with a 1 px separator. */
export const WHITE_KEY_REM = 2.75;
const BLACK_WIDTH = 0.6 * WHITE_WIDTH;

/** The DOM is in pitch order. Black keys overlap as on a real instrument, with a 26 px touch width. */
export const PIANO_KEYS = [
  ...fullWhites.map(({ midi }, index) => ({ midi, black: false, center: (index + 0.5) / WHITE_COUNT, width: WHITE_WIDTH })),
  ...fullBlacks.map(({ midi, center }) => ({ midi, black: true, center, width: BLACK_WIDTH })),
].sort((a, b) => a.midi - b.midi);

/** Width in rem: each white key has a 44 px step at the default root size. */
export const PIANO_WIDTH_REM = WHITE_COUNT * WHITE_KEY_REM;

/** Physical computer keyboard positions across one octave. */
export const COMPUTER_CODES: Readonly<Record<string, number>> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6,
  KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12,
};

export function computerKeyOffset(code: string): number | undefined {
  return Object.hasOwn(COMPUTER_CODES, code) ? COMPUTER_CODES[code] : undefined;
}

export function shiftBaseC(baseC: number, direction: -1 | 1): number {
  return Math.min(HIGHEST_BASE_C, Math.max(LOWEST_BASE_C, baseC + direction * 12));
}

export type PianoReading = readonly [number] | readonly [number, number];

export interface KeyReading {
  midi: number;
  at: number;
  notes: PianoReading;
}

export function orderedPair(a: number, b: number): readonly [number, number] {
  return a <= b ? [a, b] : [b, a];
}

/** Notes held together take precedence. A third press starts a new reading. */
export function readKey(
  midi: number, held: readonly number[], previous: KeyReading | null, now: number,
): KeyReading {
  const other = held.length === 2
    ? held.find(key => key !== midi)
    : held.length === 1 && previous?.notes.length === 1 && now - previous.at <= SEQUENCE_MS
      ? previous.midi
      : undefined;
  return { midi, at: now, notes: other === undefined || other === midi ? [midi] : orderedPair(midi, other) };
}

/** Keep the reading after the last release, or after the end of a replay. */
export function readoutRemaining(endedAt: number, now: number): number {
  return Math.max(0, endedAt + READOUT_HOLD_MS - now);
}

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

/** The other named compounds use Piano-specific labels; the four in training reuse its names. */
export const PIANO_COMPOUND_STEPS = [13, 17, 18, 20, 21, 22, 23, 24] as const;
type PianoCompound = (typeof PIANO_COMPOUND_STEPS)[number];

export type HeldInterval =
  | { intervalId: IntervalId; octaves: number }
  | { compound: PianoCompound };

function isPianoCompound(semitones: number): semitones is PianoCompound {
  return PIANO_COMPOUND_STEPS.some(step => step === semitones);
}

/** Interval between two keys (any order), or null for the same key. */
export function intervalBetween(a: number, b: number): HeldInterval | null {
  const semitones = Math.abs(Math.round(b) - Math.round(a));
  if (semitones === 0) return null;
  const named = INTERVALS.find(i => i.semitones === semitones);
  if (named) return { intervalId: named.id, octaves: 0 };
  if (isPianoCompound(semitones)) return { compound: semitones };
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
