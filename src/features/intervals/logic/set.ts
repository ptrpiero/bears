/**
 * The count of a listening session with an end: so many questions, then a recap (correct, attempted, skipped) with the
 * pair worth another go. In memory only: what is stored is the rounds themselves.
 */
import { CONFUSED_MIN } from '../../../core/intervals/logic/stats';
import type { IntervalId } from '../../../core/intervals/logic/intervals';

/** Questions of the unscored set on a pair mixed up, whatever length the player chose for a session. */
export const PAIR_SET_SIZE = 5;

export type IntervalPair = readonly [IntervalId, IntervalId];

export interface PracticeSet {
  correct: number;
  skipped: number;
  /** The pairs mixed up, in order: the interval asked, then the one chosen. */
  misses: readonly IntervalPair[];
}

export const EMPTY_SET: PracticeSet = { correct: 0, skipped: 0, misses: [] };

/** Questions answered, right or wrong. */
export function attemptedIn(set: PracticeSet): number {
  return set.correct + set.misses.length;
}

/** Questions gone by, skipped ones included. */
export function doneIn(set: PracticeSet): number {
  return attemptedIn(set) + set.skipped;
}

export function isSetDone(set: PracticeSet, length: number): boolean {
  return doneIn(set) >= length;
}

export function addAnswer(set: PracticeSet, asked: IntervalId, chosen: IntervalId): PracticeSet {
  return asked === chosen ? { ...set, correct: set.correct + 1 } : { ...set, misses: [...set.misses, [asked, chosen]] };
}

export function addSkip(set: PracticeSet): PracticeSet {
  return { ...set, skipped: set.skipped + 1 };
}

/** The pair mixed up most in the set, in either order (the latest on a tie), or null without misses. `repeated`: often enough to call it a mix-up. */
export function pairToReview(set: PracticeSet): { pair: IntervalPair; repeated: boolean } | null {
  let best: { pair: IntervalPair; count: number } | null = null;
  for (const pair of set.misses) {
    const count = set.misses.filter(([a, b]) => (a === pair[0] && b === pair[1]) || (a === pair[1] && b === pair[0])).length;
    if (!best || count >= best.count) best = { pair, count };
  }
  return best && { pair: best.pair, repeated: best.count >= CONFUSED_MIN };
}
