import { describe, expect, it } from 'vitest';
import { FIRST_KEY, LAST_KEY, MIDDLE_C } from '../../../core/music/logic/piano';
import { keyAt, keysBetween, type KeysArea } from './slide';

/** The keyboard 100 px high, 44 px per white key, scrolled so that middle C (after 23 white keys) starts at x = 16. */
const area: KeysArea = { left: 16 - 23 * 44, top: 200, width: 52 * 44, height: 100, from: 16, to: 16 + 8 * 44 };
const [C, CS, D, DS, E, F] = [MIDDLE_C, 61, 62, 63, 64, 65];
/** A point `whites` white keys right of the left edge of middle C, over the black keys or below them. */
const over = (whites: number) => ({ x: 16 + whites * 44, y: 230 });
const below = (whites: number) => ({ x: 16 + whites * 44, y: 280 });

describe('keyAt', () => {
  it('finds the white key under a point', () => {
    expect([below(0.1), below(0.9), below(1.1), below(2.5), below(3.1)].map((p) => keyAt(p, area))).toEqual([C, C, D, E, F]);
  });

  it('gives the black key where it lies over two white ones, and the white key beside and below it', () => {
    expect([over(0.8), over(1), over(1.2)].map((p) => keyAt(p, area))).toEqual([CS, CS, CS]);
    expect([over(0.6), over(1.4)].map((p) => keyAt(p, area))).toEqual([C, D]);
    // There is no black key between E and F.
    expect([over(2.95), over(3.05)].map((p) => keyAt(p, area))).toEqual([E, F]);
    expect(keyAt({ x: over(1).x, y: 256 }, area)).toBe(CS);
    expect(keyAt({ x: over(1).x, y: 258 }, area)).toBe(D);
  });

  it('finds the two ends of the keyboard', () => {
    const whole = { ...area, left: 0, from: 0, to: area.width };
    expect(keyAt({ x: 0, y: 280 }, whole)).toBe(FIRST_KEY);
    expect(keyAt({ x: area.width - 1, y: 280 }, whole)).toBe(LAST_KEY);
  });

  it('finds none outside the part in view', () => {
    for (const point of [{ x: 15, y: 280 }, { x: area.to, y: 280 }, { x: 40, y: 199 }, { x: 40, y: 300 }]) {
      expect(keyAt(point, area)).toBeUndefined();
    }
    expect(keyAt({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 0, from: 0, to: 0 })).toBeUndefined();
  });
});

describe('keysBetween', () => {
  it('meets every key on the way, in order, both ways', () => {
    expect(keysBetween(over(0.3), over(2.5), area)).toEqual([C, CS, D, DS, E]);
    expect(keysBetween(over(2.5), over(0.3), area)).toEqual([E, DS, D, CS, C]);
    expect(keysBetween(below(0.3), below(2.5), area)).toEqual([C, D, E]);
  });

  it('meets the black key above and the white one below when the finger moves down', () => {
    expect(keysBetween(over(1.1), below(1.1), area)).toEqual([CS, D]);
  });

  it('stays on one key for a small move', () => {
    expect(keysBetween(below(0.3), below(0.4), area)).toEqual([C]);
  });

  it('says when the finger is off the keys', () => {
    expect(keysBetween(below(0.5), { x: 38, y: 320 }, area)).toEqual([C, undefined]);
    expect(keysBetween({ x: 38, y: 320 }, below(0.5), area)).toEqual([undefined, C]);
    expect(keysBetween({ x: 10, y: 320 }, { x: 90, y: 320 }, area)).toEqual([undefined]);
  });

  it('has none before there is a layout', () => {
    expect(keysBetween(below(0.5), below(2), { left: 0, top: 0, width: 0, height: 0, from: 0, to: 0 })).toEqual([undefined]);
  });
});
