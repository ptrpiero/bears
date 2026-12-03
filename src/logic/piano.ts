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
  for (let midi = first; midi <= last; midi++) keys.push({ midi, black: BLACK_PITCH_CLASSES.has(midi % 12) });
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
