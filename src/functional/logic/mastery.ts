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
 * Wide register (level 4, musicologist §5.1): on top of that, each degree needs at least `MASTERY_MIN_PER_POSITION`
 * right answers to questions below the tonic (`low`) and as many at or above it (`high`), read from the `position` of
 * the recent entry (written by the exercise; an entry without it counts for neither). Each position is judged on its
 * own window, the last `MASTERY_WINDOW` questions of the degree at that position, so old hits on one side can never
 * be carried by recent success on the other: the 6-of-8 windows above ignore position, this rule does not.
 * Function is thus mastered across octaves. Degrees without a low (or high) position in some keys still get both over
 * the twelve keys (degree 1 has a low position only from tonic 60 on).
 *
 * The minor levels 5 and 6 (#136) are narrow, so no position split; their answers count only in minor (`mode` of the
 * entry), and level 6's `b7` and raised `7` are separate degrees with their own recall and precision.
 *
 * There is no minimum number of days (lesson of #108). Only the answers logged at the level itself (`level` of the
 * recent entry, written by the exercise) count, for the answers total as for both windows: answers given at a lower
 * level, and entries logged before `level` existed, count for nothing, so a level is never offered on old evidence.
 * A degree never asked or answered enough fails on its own (6 right need 6 entries).
 *
 * Tuning, simulated by engineering §1.10 (uniform degrees, about 10 s a round, 85% right): the offer comes after
 * a median of about 6, 12 and 19 minutes at levels 1, 2 and 3. The musicologist's recall of 7 of 8 would take 8, 21 and
 * 46. Revisit the constants after the user test (C7).
 */
import type { RecentAnswer } from './data';
import { POSITIONS, type DegreeId } from './degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, type Register } from './levels';

/** How many of a degree's latest questions (recall) and answers (precision) are looked at. */
export const MASTERY_WINDOW = 8;
/** Right ones needed in each window. */
export const MASTERY_MIN_RIGHT = 6;
/** Answers needed in the level before it can be mastered. */
export const MASTERY_MIN_ANSWERS = 20;

/** Right answers needed, within a position's last `MASTERY_WINDOW` questions, below the tonic and at or above it, per degree in a wide register level. */
export const MASTERY_MIN_PER_POSITION = 3;

/** Gentle level change offered during an exercise; phase 2 (#134) adds `down` (decision D6). */
export interface FunctionalSuggestion {
  level: number;
  kind: 'down' | 'up';
}

function passes(entries: readonly RecentAnswer[]): boolean {
  return entries.slice(-MASTERY_WINDOW).filter((e) => e.right).length >= MASTERY_MIN_RIGHT;
}

function isDegreeMastered(recent: readonly RecentAnswer[], degree: DegreeId, register: Register): boolean {
  const covered =
    register !== 'wide' ||
    POSITIONS.every(
      (position) =>
        recent.filter((e) => e.asked === degree && e.position === position).slice(-MASTERY_WINDOW).filter((e) => e.right).length >=
        MASTERY_MIN_PER_POSITION,
    );
  return covered && passes(recent.filter((e) => e.asked === degree)) && passes(recent.filter((e) => e.answered === degree));
}

/** Whether `level` is mastered: every degree of it passes recall and precision, over at least `MASTERY_MIN_ANSWERS` answers. */
export function isLevelMastered(recent: readonly RecentAnswer[], level: number): boolean {
  if (!isFunctionalLevel(level)) return false;
  const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
  const inLevel = recent.filter((e) => e.level === level && e.mode === mode && e.kind === 'degree' && degrees.includes(e.asked));
  return inLevel.length >= MASTERY_MIN_ANSWERS && degrees.every((d) => isDegreeMastered(inLevel, d, register));
}

/** The level to offer after `level` is mastered, or null: not mastered yet, or the last level. */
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
