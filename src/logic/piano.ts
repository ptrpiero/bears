/** Do centrale (MIDI). */
export const MIDDLE_C = 60;

/** Do iniziale: una ottava parte dal Do centrale, due ottave lo tengono al centro. */
export function baseForOctaves(octaves: number): number {
  return MIDDLE_C - (octaves - 1) * 12;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11] as const;
/** Gradi bianchi (0 = Do) dopo i quali c'è un tasto nero. */
const BLACK_AFTER = new Set([0, 1, 3, 4, 5]);

export interface WhiteKey {
  midi: number;
  /** True per il Do centrale: l'unico tasto con etichetta. */
  isMiddleC: boolean;
}

export interface BlackKey {
  midi: number;
  /** Posizione del centro, in frazione della larghezza (0–1). */
  center: number;
}

export interface KeyLayout {
  whites: WhiteKey[];
  blacks: BlackKey[];
}

/** Tasti di `octaves` ottave a partire dal Do `base`, più il Do di chiusura. */
export function buildLayout(base: number, octaves: number): KeyLayout {
  const count = octaves * 7 + 1;
  const whites: WhiteKey[] = [];
  const blacks: BlackKey[] = [];
  for (let i = 0; i < count; i++) {
    const degree = i % 7;
    const midi = base + Math.floor(i / 7) * 12 + (WHITE_OFFSETS[degree] as number);
    whites.push({ midi, isMiddleC: midi === MIDDLE_C });
    if (BLACK_AFTER.has(degree) && i < count - 1) blacks.push({ midi: midi + 1, center: (i + 1) / count });
  }
  return { whites, blacks };
}

/** Tastiera del computer (file centrale): semitoni sopra il Do di base. */
export const COMPUTER_KEYS: Readonly<Record<string, number>> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12,
};
