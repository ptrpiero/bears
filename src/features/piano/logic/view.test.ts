import { describe, expect, it } from 'vitest';
import { FIRST_KEY, LAST_KEY, MIDDLE_C } from '../../../core/music/logic/piano';
import { dragged, grabbed, keysInView, movedByKey, type BoardView } from './view';

/** 52 white keys of 44 px. Middle C is the 24th white key, so 23 come before it. */
const board = (scrollLeft: number, clientWidth = 352): BoardView => ({ scrollLeft, clientWidth, scrollWidth: 2288 });
const C4_AT_LEFT = 23 * 44;
const END = 2288 - 352;

describe('keysInView', () => {
  it('names the first and last white keys in view, and how far the view can go', () => {
    expect(keysInView(board(C4_AT_LEFT))).toEqual({ first: 23, max: 44, low: MIDDLE_C, high: MIDDLE_C + 12 });
    expect(keysInView(board(0))).toEqual({ first: 0, max: 44, low: FIRST_KEY, high: 33 });
    expect(keysInView(board(END))).toMatchObject({ first: 44, max: 44, high: LAST_KEY });
  });

  it('counts a key that shows for at least half', () => {
    expect(keysInView(board(C4_AT_LEFT + 21))).toMatchObject({ low: MIDDLE_C });
    expect(keysInView(board(C4_AT_LEFT + 23))).toMatchObject({ low: MIDDLE_C + 2 });
  });

  it('reaches both ends in a view that holds no whole number of keys', () => {
    expect(keysInView(board(0, 286))).toMatchObject({ first: 0, max: 46, low: FIRST_KEY });
    expect(keysInView(board(2288 - 286, 286))).toMatchObject({ first: 46, max: 46, high: LAST_KEY });
  });

  it('is undefined without a layout', () => {
    expect(keysInView({ scrollLeft: 0, clientWidth: 0, scrollWidth: 0 })).toBeUndefined();
  });

  it('covers the whole keyboard when all of it fits', () => {
    expect(keysInView({ scrollLeft: 0, clientWidth: 2288, scrollWidth: 2288 })).toEqual({ first: 0, max: 0, low: FIRST_KEY, high: LAST_KEY });
  });
});

describe('movedByKey', () => {
  it('moves by one white key, by an octave and to the ends', () => {
    const from = board(C4_AT_LEFT);
    expect(movedByKey(from, 'ArrowRight')).toBe(24 * 44);
    expect(movedByKey(from, 'ArrowUp')).toBe(24 * 44);
    expect(movedByKey(from, 'ArrowLeft')).toBe(22 * 44);
    expect(movedByKey(from, 'ArrowDown')).toBe(22 * 44);
    expect(movedByKey(from, 'PageUp')).toBe(30 * 44);
    expect(movedByKey(from, 'PageDown')).toBe(16 * 44);
    expect(movedByKey(from, 'Home')).toBe(0);
    expect(movedByKey(from, 'End')).toBe(END);
  });

  it('stops at the ends, and starts from the nearest key', () => {
    expect(movedByKey(board(44), 'PageDown')).toBe(0);
    expect(movedByKey(board(END - 44), 'PageUp')).toBe(END);
    expect(movedByKey(board(C4_AT_LEFT + 10), 'ArrowRight')).toBe(24 * 44);
  });

  it('leaves every other key alone', () => {
    for (const key of ['a', 'z', 'Tab', 'Enter', ' ', 'toString']) expect(movedByKey(board(0), key), key).toBeUndefined();
  });
});

describe('dragging the overview', () => {
  it('stays where it is when pressed inside the marked window', () => {
    expect(grabbed(board(C4_AT_LEFT), (C4_AT_LEFT + 5) / 2288)).toBe(C4_AT_LEFT);
    expect(grabbed(board(C4_AT_LEFT), (C4_AT_LEFT + 347) / 2288)).toBe(C4_AT_LEFT);
  });

  it('centres the view on a press outside the window, as far as the ends allow', () => {
    expect(grabbed(board(C4_AT_LEFT), 0.25)).toBe(572 - 176);
    expect(grabbed(board(C4_AT_LEFT), 0.01)).toBe(0);
    expect(grabbed(board(C4_AT_LEFT), 0.99)).toBe(END);
  });

  it('moves the view by the same part of the keyboard as the finger does of the overview', () => {
    expect(dragged(board(C4_AT_LEFT), C4_AT_LEFT, 0.1)).toBeCloseTo(C4_AT_LEFT + 228.8);
    expect(dragged(board(C4_AT_LEFT), C4_AT_LEFT, -0.1)).toBeCloseTo(C4_AT_LEFT - 228.8);
    expect(dragged(board(C4_AT_LEFT), C4_AT_LEFT, -0.9)).toBe(0);
    expect(dragged(board(C4_AT_LEFT), C4_AT_LEFT, 0.9)).toBe(END);
  });
});
