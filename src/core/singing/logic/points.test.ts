import { describe, expect, it } from 'vitest';
import {
  afterAttempt, afterHelp, availablePoints, EMPTY_PROGRESS, finalPoints, MAX_POINTS, pointsFor, SCORED_ATTEMPTS,
} from './points';

describe('points shared by Intervals and Degrees', () => {
  it.each([
    { attempt: 1, helped: false, points: MAX_POINTS },
    { attempt: 2, helped: false, points: 2 },
    { attempt: SCORED_ATTEMPTS, helped: false, points: 2 },
    { attempt: 1, helped: true, points: 1 },
    { attempt: SCORED_ATTEMPTS, helped: true, points: 1 },
    { attempt: SCORED_ATTEMPTS + 1, helped: false, points: 0 },
    { attempt: SCORED_ATTEMPTS + 1, helped: true, points: 0 },
  ])('scores attempt $attempt, hints $helped, as $points', ({ attempt, helped, points }) => {
    expect(pointsFor(attempt, helped)).toBe(points);
  });

  it('only scores the first hit and ignores hints used after the result', () => {
    const miss = afterAttempt(EMPTY_PROGRESS, false);
    expect(finalPoints(miss)).toBe(0);
    expect(availablePoints(miss)).toBe(2);
    const helped = afterHelp(miss);
    expect(afterHelp(helped)).toBe(helped);
    expect(availablePoints(helped)).toBe(1);
    const hit = afterAttempt(helped, true);
    expect(afterHelp(hit)).toBe(hit);
    expect(finalPoints(afterAttempt(hit, false))).toBe(1);
    expect(availablePoints(afterAttempt(hit, true))).toBe(1);
  });
});
