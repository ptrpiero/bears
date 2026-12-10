/**
 * When a functional level counts as mastered (decision D5, musicologist §5.1, engineering §1.10) and the gentle
 * level-up offer built on it. Pure; its own copy of the idea in `logic/mastery.ts` (decision D18: no import).
 *
 * Read from the store's `recent` log (newest last), per degree `d` of the level:
 * - recall: at least `MASTERY_MIN_RIGHT` of the last `MASTERY_WINDOW` questions whose degree asked was `d` are right;
 * - precision: at least `MASTERY_MIN_RIGHT` of the last `MASTERY_WINDOW` times `d` was answered were right, so
 *   always answering one degree can never master it;
 * - and at least `MASTERY_MIN_ANSWERS` answers in the level.
 *
 * There is no minimum number of days (lesson of #108). "Answers in the level" are the logged answers of the level's
 * mode whose degree asked belongs to the level's set: the log keeps no level number, so the answers given at a lower
 * level (a subset of the set, levels are cumulative) count too, which also is the retention the cumulative levels
 * ask for. A degree never asked or answered enough fails on its own (6 right need 6 entries).
 *
 * Tuning, simulated by engineering §1.10 (uniform degrees, about 10 s a round, 85% right): the offer comes after
 * a median of about 6, 12 and 19 minutes at levels 1, 2 and 3. The musicologist's recall of 7 of 8 would take 8, 21 and
 * 46. Revisit the constants after the user test (C7).
 */
import type { RecentAnswer } from './data';
import type { DegreeId } from './degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel } from './levels';

/** How many of a degree's latest questions (recall) and answers (precision) are looked at. */
export const MASTERY_WINDOW = 8;
/** Right ones needed in each window. */
export const MASTERY_MIN_RIGHT = 6;
/** Answers needed in the level before it can be mastered. */
export const MASTERY_MIN_ANSWERS = 20;

/** Gentle level change offered during an exercise; phase 2 (#134) adds `down` (decision D6). */
export interface FunctionalSuggestion {
  level: number;
  kind: 'down' | 'up';
}

function passes(entries: readonly RecentAnswer[]): boolean {
  return entries.slice(-MASTERY_WINDOW).filter((e) => e.right).length >= MASTERY_MIN_RIGHT;
}

function isDegreeMastered(recent: readonly RecentAnswer[], degree: DegreeId): boolean {
  return passes(recent.filter((e) => e.asked === degree)) && passes(recent.filter((e) => e.answered === degree));
}

/** Whether `level` is mastered: every degree of it passes recall and precision, over at least `MASTERY_MIN_ANSWERS` answers. */
export function isLevelMastered(recent: readonly RecentAnswer[], level: number): boolean {
  if (!isFunctionalLevel(level)) return false;
  const { mode, degrees } = FUNCTIONAL_LEVELS[level];
  const inMode = recent.filter((e) => e.mode === mode && e.kind === 'degree');
  const inLevel = inMode.filter((e) => degrees.includes(e.asked));
  return inLevel.length >= MASTERY_MIN_ANSWERS && degrees.every((d) => isDegreeMastered(inMode, d));
}

/** The level to offer after `level` is mastered, or null: not mastered yet, or the last level (3 in phase 1). */
export function levelUpFor(recent: readonly RecentAnswer[], level: number): number | null {
  const up = level + 1;
  return (FUNCTIONAL_LEVEL_IDS as readonly number[]).includes(up) && isLevelMastered(recent, level) ? up : null;
}

/**
 * The suggestion to show: the lower level wins when there is one (phase 2), the next level only once the round is
 * over (`offerUp`), so an offer never lands in the middle of a question.
 */
export function pickFunctionalSuggestion(lower: number | null, up: number | null, offerUp: boolean): FunctionalSuggestion | null {
  if (lower !== null) return { level: lower, kind: 'down' };
  if (up !== null && offerUp) return { level: up, kind: 'up' };
  return null;
}
