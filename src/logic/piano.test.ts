import { describe, expect, it } from 'vitest';
import { buildLayout, clampPianoBase, maxPianoBase, PIANO_HIGH, PIANO_LOW } from './piano';

describe('piano layout', () => {
  it('un\'ottava: 8 tasti bianchi e 5 neri, da Do a Do', () => {
    const { whites, blacks } = buildLayout(60, 1);
    expect(whites.map((k) => k.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(blacks.map((k) => k.midi)).toEqual([61, 63, 66, 68, 70]);
    expect(whites.filter((k) => k.isC).map((k) => k.midi)).toEqual([60, 72]);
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

  it('limita il Do di base all\'estensione', () => {
    expect(clampPianoBase(0, 2)).toBe(PIANO_LOW);
    expect(clampPianoBase(200, 2)).toBe(maxPianoBase(2));
    expect(clampPianoBase(200, 1) + 12).toBeLessThanOrEqual(PIANO_HIGH);
  });
});
