import { describe, expect, it } from 'vitest';
import { buildLayout, FIRST_KEY, intervalBetween, LAST_KEY, MIDDLE_C, navigateKey, stripRange } from './piano';

describe('piano layout', () => {
  it('88 keys: 52 white and 36 black, from A0 to C8', () => {
    const { whites, blacks } = buildLayout();
    expect(whites).toHaveLength(52);
    expect(blacks).toHaveLength(36);
    expect(whites[0]?.midi).toBe(FIRST_KEY);
    expect(whites.at(-1)?.midi).toBe(LAST_KEY);
  });

  it('an octave from C to C: 8 white and 5 black', () => {
    const { whites, blacks } = buildLayout(60, 72);
    expect(whites.map((k) => k.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(blacks.map((k) => k.midi)).toEqual([61, 63, 66, 68, 70]);
  });

  it('black keys sit between two white keys', () => {
    const { blacks } = buildLayout(60, 72);
    expect(blacks[0]?.center).toBeCloseTo(1 / 8);
    expect(blacks[2]?.center).toBeCloseTo(4 / 8);
  });

  it('middle C is the only labelled key', () => {
    const { whites } = buildLayout();
    expect(whites.filter((k) => k.isMiddleC).map((k) => k.midi)).toEqual([MIDDLE_C]);
  });
});

describe('stripRange', () => {
  const isWhite = (m: number) => buildLayout(m, m).whites.length === 1;

  it('holds the notes with a margin and starts and ends on white keys', () => {
    const [first, last] = stripRange([61, 64, 63.4]);
    expect(first).toBeLessThanOrEqual(59);
    expect(last).toBeGreaterThanOrEqual(66);
    expect(isWhite(first)).toBe(true);
    expect(isWhite(last)).toBe(true);
  });

  it('has at least the minimum number of white keys', () => {
    const [first, last] = stripRange([60], 2, 8);
    expect(buildLayout(first, last).whites).toHaveLength(8);
    const [f2, l2] = stripRange([48, 72], 2, 8);
    expect(f2).toBeLessThanOrEqual(46);
    expect(l2).toBeGreaterThanOrEqual(74);
  });

  it('stays within the keyboard', () => {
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
    expect(intervalBetween(60, 74)).toEqual({ intervalId: 'M9', octaves: 0 });
    expect(intervalBetween(60, 76)).toEqual({ intervalId: 'M10', octaves: 0 });
    expect(intervalBetween(79, 60)).toEqual({ intervalId: 'P12', octaves: 0 });
    expect(intervalBetween(60, 73)).toEqual({ intervalId: 'm2', octaves: 1 });
    expect(intervalBetween(48, 72)).toEqual({ intervalId: 'P8', octaves: 1 });
  });

  it('the same key is no interval', () => {
    expect(intervalBetween(60, 60)).toBeNull();
  });
});

describe('navigateKey', () => {
  it('moves by semitone with Left/Right and by octave with PageUp/PageDown', () => {
    expect(navigateKey(MIDDLE_C, 'ArrowRight')).toBe(MIDDLE_C + 1);
    expect(navigateKey(MIDDLE_C, 'ArrowLeft')).toBe(MIDDLE_C - 1);
    expect(navigateKey(MIDDLE_C, 'PageUp')).toBe(MIDDLE_C + 12);
    expect(navigateKey(MIDDLE_C, 'PageDown')).toBe(MIDDLE_C - 12);
  });

  it('Home and End reach the ends; no move leaves the keyboard', () => {
    expect(navigateKey(MIDDLE_C, 'Home')).toBe(FIRST_KEY);
    expect(navigateKey(MIDDLE_C, 'End')).toBe(LAST_KEY);
    expect(navigateKey(FIRST_KEY, 'ArrowLeft')).toBe(FIRST_KEY);
    expect(navigateKey(FIRST_KEY + 3, 'PageDown')).toBe(FIRST_KEY);
    expect(navigateKey(LAST_KEY, 'ArrowRight')).toBe(LAST_KEY);
    expect(navigateKey(LAST_KEY - 3, 'PageUp')).toBe(LAST_KEY);
  });

  it('ignores other keys', () => {
    expect(navigateKey(MIDDLE_C, 'ArrowUp')).toBeUndefined();
    expect(navigateKey(MIDDLE_C, 'a')).toBeUndefined();
  });
});
