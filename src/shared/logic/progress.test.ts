import { describe, expect, it } from 'vitest';
import { progressToward } from './progress';

describe('progressToward', () => {
  it('is nothing before the first round', () => {
    expect(progressToward(0, 20, false)).toBeNull();
  });

  it('is the share of the window filled, with the rounds left', () => {
    expect(progressToward(15, 20, false)).toEqual({ value: 0.75, left: 5 });
  });

  it('with the window full it is not full, nor counts rounds, until nothing is missing', () => {
    expect(progressToward(20, 20, false)).toEqual({ value: 0.95, left: null });
    expect(progressToward(80, 20, false)).toEqual({ value: 0.95, left: null });
    expect(progressToward(20, 20, true)).toEqual({ value: 1, left: null });
  });
});
