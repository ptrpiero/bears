import { describe, expect, it } from 'vitest';
import { buildLayout, FIRST_KEY, LAST_KEY, MIDDLE_C, stripRange } from './piano';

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

describe('stripRange', () => {
  const isWhite = (m: number) => buildLayout(m, m).whites.length === 1;

  it('contiene le note con margine e inizia e finisce su tasti bianchi', () => {
    const [first, last] = stripRange([61, 64, 63.4]);
    expect(first).toBeLessThanOrEqual(59);
    expect(last).toBeGreaterThanOrEqual(66);
    expect(isWhite(first)).toBe(true);
    expect(isWhite(last)).toBe(true);
  });

  it('ha almeno il numero minimo di tasti bianchi', () => {
    const [first, last] = stripRange([60], 2, 8);
    expect(buildLayout(first, last).whites).toHaveLength(8);
    const [f2, l2] = stripRange([48, 72], 2, 8);
    expect(f2).toBeLessThanOrEqual(46);
    expect(l2).toBeGreaterThanOrEqual(74);
  });

  it('resta dentro la tastiera', () => {
    const [first, last] = stripRange([FIRST_KEY, LAST_KEY]);
    expect(first).toBe(FIRST_KEY);
    expect(last).toBe(LAST_KEY);
  });
});
