import { INTERVALS, type IntervalId } from './intervals';

/** Do centrale (MIDI). */
export const MIDDLE_C = 60;

/** Estremi della tastiera a 88 tasti: La0 e Do8 (MIDI). */
export const FIRST_KEY = 21;
export const LAST_KEY = 108;

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export interface WhiteKey {
  midi: number;
  /** True per il Do centrale: l'unico tasto con etichetta. */
  isMiddleC: boolean;
}

export interface BlackKey {
  midi: number;
  /** Posizione del centro, in frazione della larghezza totale (0-1). */
  center: number;
}

export interface KeyLayout {
  whites: WhiteKey[];
  blacks: BlackKey[];
}

/** Tasti da `first` a `last` (inclusi); di default tutti gli 88 tasti. */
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

/** Tastiera del computer (file centrale): semitoni sopra il Do di base. */
export const COMPUTER_KEYS: Readonly<Record<string, number>> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12,
};

function isBlack(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
}

/**
 * Estremi (bianchi) di una porzione di tastiera che contiene le note date con `pad` semitoni di
 * margine per parte e almeno `minWhites` tasti bianchi, allargata alternando verso l'alto e il basso.
 */
export function stripRange(notes: readonly number[], pad = 2, minWhites = 8): [first: number, last: number] {
  if (notes.length === 0) throw new Error('Nessuna nota');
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
  /** Interval within one octave (an octave is P8, never folded to the unison). */
  intervalId: IntervalId;
  /** Extra octaves for compound intervals (a tenth = M3 + 1). */
  octaves: number;
}

/** Interval between two keys (any order), or null for the same key. */
export function intervalBetween(a: number, b: number): HeldInterval | null {
  const semitones = Math.abs(Math.round(b) - Math.round(a));
  if (semitones === 0) return null;
  const octaves = Math.floor((semitones - 1) / 12);
  const simple = semitones - 12 * octaves;
  const interval = INTERVALS.find((i) => i.semitones === simple);
  if (!interval) throw new Error(`No interval of ${simple} semitones`);
  return { intervalId: interval.id, octaves };
}

/**
 * Horizontal span of a note range on a keyboard layout, as fractions (0–1) of its width: from the
 * left edge of the lowest key to the right edge of the highest. Black keys count from the white key
 * they sit on. Notes outside the layout are clamped to it.
 */
export function rangeSpan(layout: KeyLayout, low: number, high: number): { left: number; right: number } {
  const count = layout.whites.length;
  /** Index of the white key at or just below `midi` (0 when below the layout). */
  const whiteIndex = (midi: number): number => {
    let index = 0;
    layout.whites.forEach((k, i) => {
      if (k.midi <= midi) index = i;
    });
    return index;
  };
  return { left: whiteIndex(low) / count, right: (whiteIndex(high) + 1) / count };
}
