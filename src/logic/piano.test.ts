import { describe, expect, it } from 'vitest';
import { baseForOctaves, buildLayout, MIDDLE_C } from './piano';

describe('piano layout', () => {
  it('un\'ottava: 8 tasti bianchi e 5 neri, da Do a Do', () => {
    const { whites, blacks } = buildLayout(60, 1);
    expect(whites.map((k) => k.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(blacks.map((k) => k.midi)).toEqual([61, 63, 66, 68, 70]);
    expect(whites.filter((k) => k.isMiddleC).map((k) => k.midi)).toEqual([60]);
  });

  it('due ottave: 15 bianchi e 10 neri', () => {
    const { whites, blacks } = buildLayout(48, 2);
    expect(whites).toHaveLength(15);
    expect(blacks).toHaveLength(10);
    expect(whites.at(-1)?.midi).toBe(72);
  });

  it('i tasti neri stanno tra due bianchi', () => {
    const { blacks } = buildLayout(60, 1);
    expect(blacks[0]?.center).toBeCloseTo(1 / 8);
    expect(blacks[2]?.center).toBeCloseTo(4 / 8);
  });

  it('il Do centrale resta nella tastiera', () => {
    for (const octaves of [1, 2]) {
      const midis = buildLayout(baseForOctaves(octaves), octaves).whites.map((k) => k.midi);
      expect(midis).toContain(MIDDLE_C);
    }
    expect(baseForOctaves(2)).toBe(48);
  });
});
