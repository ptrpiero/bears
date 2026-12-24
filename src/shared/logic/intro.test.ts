import { describe, expect, it } from 'vitest';
import { INTRO_ROUNDS, isIntroRound } from './intro';

describe('isIntroRound', () => {
  it('covers exactly the first rounds, each to its end', () => {
    expect(isIntroRound(0, false)).toBe(true);
    expect(isIntroRound(INTRO_ROUNDS - 1, false)).toBe(true);
    // The last introductory round, just answered and recorded.
    expect(isIntroRound(INTRO_ROUNDS, true)).toBe(true);
    expect(isIntroRound(INTRO_ROUNDS, false)).toBe(false);
  });
});
