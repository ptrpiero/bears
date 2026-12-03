import { describe, expect, it } from 'vitest';
import { buildLayout, FIRST_KEY, LAST_KEY, MIDDLE_C } from './piano';

describe('piano layout', () => {
  it('88 tasti: 52 bianchi e 36 neri, da La0 a Do8', () => {
    const { whites, blacks } = buildLayout();
    expect(whites).toHaveLength(52);
    expect(blacks).toHaveLength(36);
    expect(whites[0]?.midi).toBe(FIRST_KEY);
    expect(whites.at(-1)?.midi).toBe(LAST_KEY);
  });

  it('un\'ottava da Do a Do: 8 bianchi e 5 neri', () => {
    const { whites, blacks } = buildLayout(60, 72);
    expect(whites.map((k) => k.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(blacks.map((k) => k.midi)).toEqual([61, 63, 66, 68, 70]);
  });

  it('i tasti neri stanno tra due bianchi', () => {
    const { blacks } = buildLayout(60, 72);
    expect(blacks[0]?.center).toBeCloseTo(1 / 8);
    expect(blacks[2]?.center).toBeCloseTo(4 / 8);
  });

  it('il Do centrale è l\'unico tasto etichettato', () => {
    const { whites } = buildLayout();
    expect(whites.filter((k) => k.isMiddleC).map((k) => k.midi)).toEqual([MIDDLE_C]);
  });
});
