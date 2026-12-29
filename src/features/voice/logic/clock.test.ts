import { describe, expect, it } from 'vitest';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { deafFor, LOST_MS, TICK_MS } from './clock';

/** The wait after ticks this far apart, all without a frame. */
const after = (...ticks: number[]) => ticks.reduce(deafFor, 0);

describe('the time without a frame of the microphone', () => {
  it('grows with the ticks, up to where the microphone counts as interrupted, long before a silence ends a turn', () => {
    const ticks = LOST_MS / TICK_MS;
    expect(after(...Array<number>(ticks - 1).fill(TICK_MS))).toBeLessThan(LOST_MS);
    expect(after(...Array<number>(ticks).fill(TICK_MS))).toBe(LOST_MS);
    expect(LOST_MS).toBeLessThan(END_SILENCE_MS / 2);
  });

  it('does not take a page that hung for an interruption: the tick may come just before the frame', () => {
    expect(after(4000)).toBeLessThan(LOST_MS);
    expect(after(TICK_MS, 4000, TICK_MS)).toBeLessThan(LOST_MS);
  });
});
