import { chooseMiss, singMiss } from './adaptive';
import type { LevelNumber, LevelSetting } from './levels';
import type { LevelSuggestion } from './mastery';
import type { Question } from './question';
import { MAX_POINTS, type Points } from './score';
import type { Attempt } from './stats';

/** The outcome of a finished round: listening is right or wrong, singing scores 0–3 points. */
export type RoundResult = { practice: 'choose'; correct: boolean } | { practice: 'sing'; points: Points };

/** The statistics entry of a finished round. */
export function attemptFor(question: Question, result: RoundResult, date: Date): Attempt {
  const { intervalId, direction } = question;
  return result.practice === 'choose'
    ? { practice: 'choose', intervalId, direction, correct: result.correct, date }
    : { practice: 'sing', intervalId, direction, points: result.points, date };
}

/** The miss of a finished round for the adaptive scores (`logic/adaptive.ts`). */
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

/** Wrong answers in a row (listening) after which the previous level is suggested. */
export const ERROR_THRESHOLD = 3;

/** Wrong answers in a row in listening, for the level they were given at (in memory only). */
export interface ErrorStreak {
  level: LevelSetting;
  count: number;
}

/** Updates the streak with an answer at `level`: a right answer, or a change of level, starts it again. */
export function nextErrorStreak(streak: ErrorStreak, level: LevelSetting, correct: boolean): ErrorStreak {
  const base = streak.level === level ? streak.count : 0;
  return { level, count: correct ? 0 : base + 1 };
}

/** Wrong answers in a row at `level` (0 when the streak belongs to another level). */
export function errorsAt(streak: ErrorStreak, level: LevelSetting): number {
  return streak.level === level ? streak.count : 0;
}

/** The level below a numbered level, or null for level 1 and the custom level. */
export function previousLevel(level: LevelSetting): LevelNumber | null {
  return typeof level === 'number' && level > 1 ? ((level - 1) as LevelNumber) : null;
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
