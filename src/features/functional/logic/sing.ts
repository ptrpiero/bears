/**
 * Singing a degree (phase 4, musicologist §1.6; story #144). After the cadence the user sings the degree asked; the
 * question note (`FunctionalQuestion.midi`, inside the voice range: `generateFunctionalQuestion` with `singing`) is the
 * target. The attempt is segmented and judged by the neutral singing modules shared with the interval domain
 * (`core/singing/logic/attempt.ts`: the last stable note, octave-folded against the target, within the user's tolerance), so the
 * degree is right in any octave the user sings it.
 *
 * `sungDegree` names what was sung: the sung note, moved into the target's octave (`AttemptResult.foldedMidi`), rounded
 * to the nearest semitone and folded onto its degree in the key. It may be a degree outside the level or the mode (a
 * `#4`, a `b2`): it says what the voice did, the grade says whether it was right. `sungOtherDegree` is what the result
 * shows on a miss: the degree sung only when it is another degree than the one asked (a note a few cents out of
 * tolerance rounds to the target itself, and "You sang 5" under "Close" for a 5 would contradict the grade).
 *
 * Mastery (story #145, musicologist §5.1): a level is mastered in Sing when every degree of it averages at least
 * `SING_MASTERY_SHARE` (2/3) of `MAX_POINTS` over its last `SING_MASTERY_ROUNDS` (6) sung rounds, read from the sung log
 * (`sung.ts`) like the listening rule reads its own: only the current stint at the level (`currentStint`), only the
 * level's mode and degrees; a degree with fewer rounds fails. No position split (the voice may sing any octave: the
 * evaluation is octave-folded) and no minimum besides the six rounds per degree. `singLevelUpFor` offers the next level
 * of the one chain (1 to 8), as listening does; there is no level-down offer in Sing.
 */
import { MAX_POINTS } from '../../../core/singing/logic/points';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { degreeOfMidi } from './keys';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, type FunctionalLevel } from './levels';
import { currentStint } from './mastery';
import type { SungRound } from './sung';
import { progressToward, type Progress } from '../../../shared/logic/progress';

/** Sung rounds per degree the mastery rule looks at (and the least it needs). */
export const SING_MASTERY_ROUNDS = 6;
/** The share of the stars of those rounds needed, per degree. */
export const SING_MASTERY_SHARE = 2 / 3;

/** The degree of a sung note in the key of `tonic`: the nearest semitone, octave-folded. */
export function sungDegree(foldedMidi: number, tonic: number): DegreeId {
  return degreeOfMidi(Math.round(foldedMidi), tonic);
}

/** The degree sung (`sungDegree`) when it is not `target`; null when the sung note rounds to the target's degree. */
export function sungOtherDegree(foldedMidi: number, tonic: number, target: DegreeId): DegreeId | null {
  const sung = sungDegree(foldedMidi, tonic);
  return sung === target ? null : sung;
}

/** The sung rounds mastery reads: the current stint at the level, of the level's mode and degrees. */
function sungEvidence(recent: readonly SungRound[], level: FunctionalLevel): SungRound[] {
  const { mode, degrees } = FUNCTIONAL_LEVELS[level];
  return currentStint(recent, level).filter((e) => e.mode === mode && degrees.includes(e.degree));
}

/** Whether `level` is mastered in Sing: every degree of it earned at least `SING_MASTERY_SHARE` of the stars over its last `SING_MASTERY_ROUNDS` rounds of the stint. */
export function isSungLevelMastered(recent: readonly SungRound[], level: number): boolean {
  if (!isFunctionalLevel(level)) return false;
  const stint = sungEvidence(recent, level);
  return FUNCTIONAL_LEVELS[level].degrees.every((degree) => {
    const last = stint.filter((e) => e.degree === degree).slice(-SING_MASTERY_ROUNDS);
    const points = last.reduce((sum, e) => sum + e.points, 0);
    return last.length === SING_MASTERY_ROUNDS && points >= SING_MASTERY_SHARE * MAX_POINTS * SING_MASTERY_ROUNDS;
  });
}

/** The level to offer after `level` is mastered in Sing, or null: not mastered yet, or the last level. */
export function singLevelUpFor(recent: readonly SungRound[], level: number): number | null {
  const up = level + 1;
  return (FUNCTIONAL_LEVEL_IDS as readonly number[]).includes(up) && isSungLevelMastered(recent, level) ? up : null;
}

/** How close the next level is in Sing: the sung rounds of the stint out of the least that can master the level. Null as in `nextLevelProgress`. */
export function singNextLevelProgress(recent: readonly SungRound[], level: number): Progress | null {
  if (!isFunctionalLevel(level) || level === FUNCTIONAL_LEVEL_IDS.at(-1)) return null;
  const window = SING_MASTERY_ROUNDS * FUNCTIONAL_LEVELS[level].degrees.length;
  return progressToward(sungEvidence(recent, level).length, window, isSungLevelMastered(recent, level));
}
