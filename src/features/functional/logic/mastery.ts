/**
 * When a functional level counts as mastered (decision D5, musicologist §5.1, engineering §1.10) and the gentle
 * level-up and level-down offers built on it. Pure; its own copy of the idea in `core/intervals/logic/mastery.ts` (decision D18: no import).
 *
 * Read from the store's `recent` log (newest last), per degree `d` of the level:
 * - recall: at least `MASTERY_MIN_RIGHT` of the last `MASTERY_WINDOW` questions whose degree asked was `d` are right;
 * - precision: at least `MASTERY_MIN_RIGHT` of the last `MASTERY_WINDOW` times `d` was answered were right, so
 *   always answering one degree can never master it;
 * - and at least `MASTERY_MIN_ANSWERS` answers in the level.
 *
 * Wide register (levels 4, 7 and 8, musicologist §5.1): on top of that, each degree needs at least `MASTERY_MIN_PER_POSITION`
 * right answers to questions below the tonic (`low`) and as many at or above it (`high`), read from the `position` of
 * the recent entry (written by the exercise; an entry without it counts for neither). Each position is judged on its
 * own window, the last `MASTERY_WINDOW` questions of the degree at that position, so old hits on one side can never
 * be carried by recent success on the other: the 6-of-8 windows above ignore position, this rule does not.
 * Function is thus mastered across octaves. Degrees without a low (or high) position in some keys still get both over
 * the twelve keys (degree 1 has a low position only from tonic 60 on).
 *
 * The minor levels 5 and 6 (#136) are narrow, so no position split; their answers count only in minor (`mode` of the
 * entry), and level 6's `b7` and raised `7` are separate degrees with their own recall and precision. The chromatic
 * levels 7 and 8 (#137) are major and wide: every degree, the altered ones included, needs both positions, and only
 * major answers count (a minor `b7` from level 6 is not a major-chromatic one). The order is one chain, 1 to 8: level 6
 * (minor) offers level 7 (major), the exercise naming the mode that changes; going down, level 7 offers the major level 4
 * and level 8 offers level 7 (`LOWER_LEVEL`, decision D22), never the minor level 6.
 *
 * Chord answers (#143) never enter the recent log (decision D30), so they neither count nor break a stint, nor evict
 * degree answers. Chord levels have no mastery rule yet.
 *
 * There is no minimum number of days (lesson of #108). Both rules read only the current stint at the level
 * (`currentStint`: the trailing run of the log logged at that level; `level` is written by the exercise): answers
 * given at another level and everything before the last one count for nothing, and answers without a level (a custom
 * set) are skipped without ending the run, for the answers total as for every window. A level is never offered on old evidence: going down and up
 * again, or returning to a level days later, starts afresh. A degree never asked or answered enough fails on its own
 * (6 right need 6 entries).
 *
 * Level down (musicologist §5.1, pm FE2-02, decision D6): at level 2 or above, when the stint has at least
 * `LEVEL_DOWN_WINDOW` answers and at least `LEVEL_DOWN_MIN_WRONG` of the last `LEVEL_DOWN_WINDOW` are wrong, the
 * lower level of `LOWER_LEVEL` is offered (`levelDownFor`), reading the same evidence as the level-up.
 *
 * No user test took place (the product owner waived it): the D5 values stay as they are and no multi-day
 * requirement is added.
 *
 * Tuning, simulated by engineering §1.10 (uniform degrees, about 10 s a round, 85% right): the offer comes after
 * a median of about 6, 12 and 19 minutes at levels 1, 2 and 3. The musicologist's recall of 7 of 8 would take 8, 21 and
 * 46. Revisit the constants after the user test (C7).
 */
import type { RecentAnswer } from './data';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { POSITIONS } from './degrees';
import { progressToward, type Progress } from '../../../shared/logic/progress';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, type FunctionalLevel, type Register } from './levels';

/** How many of a degree's latest questions (recall) and answers (precision) are looked at. */
export const MASTERY_WINDOW = 8;
/** Right ones needed in each window. */
export const MASTERY_MIN_RIGHT = 6;
/** Answers needed in the level before it can be mastered. */
export const MASTERY_MIN_ANSWERS = 20;

/** Right answers needed, within a position's last `MASTERY_WINDOW` questions, below the tonic and at or above it, per degree in a wide register level. */
export const MASTERY_MIN_PER_POSITION = 3;

/** Gentle level change offered during an exercise: the next level once mastered, the previous after repeated errors (decision D6). */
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

/**
 * The current stint at `level`: the trailing run of `recent` logged at that level, that is, everything after the last
 * entry logged at a different level. Entries without a level (a custom set) are left out: they neither count nor end it. Both offers read only this evidence, so it is never old:
 * going down and up again starts afresh, and so does returning to a level after days. The sing mastery rule (`sing.ts`)
 * reads its own log the same way.
 */
export function currentStint<T extends { level?: number }>(recent: readonly T[], level: number): T[] {
  const numbered = recent.filter((entry) => entry.level !== undefined);
  let start = numbered.length;
  while (start > 0 && numbered[start - 1]?.level === level) start--;
  return numbered.slice(start);
}

/** The answers both rules read: the current stint at the level, of the level's mode and degrees. */
function levelEvidence(recent: readonly RecentAnswer[], level: FunctionalLevel): RecentAnswer[] {
  const { mode, degrees } = FUNCTIONAL_LEVELS[level];
  return currentStint(recent, level).filter((e) => e.mode === mode && e.kind === 'degree' && degrees.includes(e.asked));
}

/** Whether `level` is mastered: every degree of it passes recall and precision, over at least `MASTERY_MIN_ANSWERS` answers. */
export function isLevelMastered(recent: readonly RecentAnswer[], level: number): boolean {
  if (!isFunctionalLevel(level)) return false;
  const { degrees, register } = FUNCTIONAL_LEVELS[level];
  const inLevel = levelEvidence(recent, level);
  return inLevel.length >= MASTERY_MIN_ANSWERS && degrees.every((d) => isDegreeMastered(inLevel, d, register));
}

/** The level to offer after `level` is mastered, or null: not mastered yet, or the last level. */
export function levelUpFor(recent: readonly RecentAnswer[], level: number): number | null {
  const up = level + 1;
  return (FUNCTIONAL_LEVEL_IDS as readonly number[]).includes(up) && isLevelMastered(recent, level) ? up : null;
}

/**
 * How close the next level is: the answers of the stint out of the least that can master the level (enough right ones for
 * every degree, `MASTERY_MIN_ANSWERS` at least). Null at the last level and before the first answer of the stint.
 */
export function nextLevelProgress(recent: readonly RecentAnswer[], level: number): Progress | null {
  if (!isFunctionalLevel(level) || level === FUNCTIONAL_LEVEL_IDS.at(-1)) return null;
  const window = Math.max(MASTERY_MIN_ANSWERS, MASTERY_MIN_RIGHT * FUNCTIONAL_LEVELS[level].degrees.length);
  return progressToward(levelEvidence(recent, level).length, window, isLevelMastered(recent, level));
}

/** How many of the latest answers of the stint are looked at for the level-down offer (and the least it needs). */
export const LEVEL_DOWN_WINDOW = 8;
/** Wrong answers among them that offer the lower level. */
export const LEVEL_DOWN_MIN_WRONG = 5;

/**
 * The level offered after repeated errors at each level (none at level 1): the previous one of the order, except the
 * chromatic level 7, which goes back to the major scale of level 4 (wide, like it), not to the minor level 6 (D22).
 */
export const LOWER_LEVEL: Readonly<Record<FunctionalLevel, FunctionalLevel | null>> = { 1: null, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 4, 8: 7 };

/** The level to offer after repeated errors at `level`, or null: level 1 (no lower level), a stint shorter than the window, or too few errors. */
export function levelDownFor(recent: readonly RecentAnswer[], level: number): number | null {
  if (!isFunctionalLevel(level)) return null;
  const lower = LOWER_LEVEL[level];
  if (lower === null) return null;
  const evidence = levelEvidence(recent, level);
  if (evidence.length < LEVEL_DOWN_WINDOW) return null;
  return evidence.slice(-LEVEL_DOWN_WINDOW).filter((e) => !e.right).length >= LEVEL_DOWN_MIN_WRONG ? lower : null;
}

/**
 * The suggestion to show: the lower level wins when there is one, the next level only once the round is
 * over (`offerUp`), so an offer never lands in the middle of a question. (`useFunctionalTraining` also passes the
 * lower level only once the round is answered.)
 */
export function pickFunctionalSuggestion(lower: number | null, up: number | null, offerUp: boolean): FunctionalSuggestion | null {
  if (lower !== null) return { level: lower, kind: 'down' };
  if (up !== null && offerUp) return { level: up, kind: 'up' };
  return null;
}
