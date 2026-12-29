import { describe, expect, it } from 'vitest';
import { addAnswer, addSkip, attemptedIn, EMPTY_SET, isSetDone, pairToReview, type PracticeSet } from './set';

const answers = (pairs: readonly (readonly ['M3' | 'P5' | 'P8', 'M3' | 'P5' | 'P8'])[]) =>
  pairs.reduce<PracticeSet>((set, [asked, chosen]) => addAnswer(set, asked, chosen), EMPTY_SET);

describe('practice set', () => {
  it('counts a skip as done but not as an attempt', () => {
    const set = addSkip(answers([['M3', 'M3'], ['P5', 'P8'], ['P8', 'P8'], ['M3', 'M3']]));
    expect(set).toMatchObject({ correct: 3, skipped: 1 });
    expect(attemptedIn(set)).toBe(4);
    expect(isSetDone(set, 5)).toBe(true);
    expect(isSetDone(set, 10)).toBe(false);
    expect(isSetDone(EMPTY_SET, 5)).toBe(false);
  });

  it('picks the pair mixed up most, in either order, and says whether it happened more than once', () => {
    expect(pairToReview(EMPTY_SET)).toBeNull();
    expect(pairToReview(answers([['P5', 'P8']]))).toEqual({ pair: ['P5', 'P8'], repeated: false });
    const mixed = pairToReview(answers([['P5', 'P8'], ['M3', 'P5'], ['P8', 'P5']]));
    expect(mixed).toEqual({ pair: ['P8', 'P5'], repeated: true });
  });
});
