import { describe, expect, it } from 'vitest';
import { buildLayout, FIRST_KEY, intervalBetween, LAST_KEY, MIDDLE_C, rangeSpan, stripRange } from './piano';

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

describe('intervalBetween', () => {
  it('names the interval between two keys, in any order', () => {
    expect(intervalBetween(60, 64)).toEqual({ intervalId: 'M3', octaves: 0 });
    expect(intervalBetween(67, 60)).toEqual({ intervalId: 'P5', octaves: 0 });
    expect(intervalBetween(60, 61)).toEqual({ intervalId: 'm2', octaves: 0 });
  });

  it('an octave is an octave; compound intervals keep their extra octaves', () => {
    expect(intervalBetween(60, 72)).toEqual({ intervalId: 'P8', octaves: 0 });
    expect(intervalBetween(60, 76)).toEqual({ intervalId: 'M3', octaves: 1 });
    expect(intervalBetween(48, 72)).toEqual({ intervalId: 'P8', octaves: 1 });
  });

  it('the same key is no interval', () => {
    expect(intervalBetween(60, 60)).toBeNull();
  });
});

describe('rangeSpan', () => {
  const octave = buildLayout(60, 72); // 8 white keys

  it('spans from the left edge of the low key to the right edge of the high key', () => {
    expect(rangeSpan(octave, 60, 72)).toEqual({ left: 0, right: 1 });
    expect(rangeSpan(octave, 62, 67)).toEqual({ left: 1 / 8, right: 5 / 8 });
  });

  it('includes the white key under a black key at either end', () => {
    expect(rangeSpan(octave, 61, 66)).toEqual({ left: 0, right: 4 / 8 });
  });

  it('clamps notes outside the layout', () => {
    expect(rangeSpan(octave, 40, 100)).toEqual({ left: 0, right: 1 });
  });
});
