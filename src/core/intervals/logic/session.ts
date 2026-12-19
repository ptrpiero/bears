import { chooseMiss, singMiss } from './adaptive';
import type { IntervalId } from './intervals';
import type { LevelNumber } from './levels';
import type { LevelSuggestion } from './mastery';
import type { Question } from './question';
import { MAX_POINTS, type Points } from './score';
import type { Attempt } from './stats';

/** The outcome of a finished round: listening is right or wrong, singing scores 0–3 points. */
export type RoundResult =
  | { practice: 'choose'; correct: boolean; chosen: IntervalId }
  | { practice: 'sing'; points: Points };

/** The statistics entry of a finished round. */
export function attemptFor(question: Question, result: RoundResult, date: Date, level?: LevelNumber): Attempt {
  const { intervalId, direction } = question;
  return result.practice === 'choose'
    ? { practice: 'choose', intervalId, direction, level, chosen: result.chosen, correct: result.correct, date }
    : { practice: 'sing', intervalId, direction, level, points: result.points, date };
}

/** The miss of a finished round for the adaptive scores (`core/intervals/logic/adaptive.ts`). */
export function missFor(result: RoundResult): number {
  return result.practice === 'choose' ? chooseMiss(result.correct) : singMiss(result.points);
}

/** Totals of the exercise session, shown by the session bar: kept in memory only. */
export interface SessionTotals {
  answered: number;
  correct: number;
  /** Listening: one per right answer; singing: stars. */
  points: number;
  maxPoints: number;
}

export const EMPTY_SESSION: Readonly<SessionTotals> = Object.freeze({ answered: 0, correct: 0, points: 0, maxPoints: 0 });

/** Adds a finished round to the session totals. */
export function addToSession(totals: SessionTotals, result: RoundResult): SessionTotals {
  const points = result.practice === 'choose' ? (result.correct ? 1 : 0) : result.points;
  return {
    answered: totals.answered + 1,
    correct: totals.correct + (points > 0 ? 1 : 0),
    points: totals.points + points,
    maxPoints: totals.maxPoints + (result.practice === 'choose' ? 1 : MAX_POINTS),
  };
}

/**
 * The level suggestion to show: the lower level wins; the next level only when `offerUp` (the round
 * is over and the user has not declined it).
 */
export function pickSuggestion(lower: LevelNumber | null, up: LevelNumber | null, offerUp: boolean): LevelSuggestion | null {
  if (lower !== null) return { level: lower, kind: 'down' };
  if (up !== null && offerUp) return { level: up, kind: 'up' };
  return null;
}
