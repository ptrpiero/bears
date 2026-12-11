/**
 * Singing a degree (phase 4, musicologist §1.6; story #144). After the cadence the user sings the degree asked; the
 * question note (`FunctionalQuestion.midi`, inside the voice range: `generateFunctionalQuestion` with `singing`) is the
 * target. The attempt is segmented and judged by the neutral singing modules shared with the interval domain
 * (`logic/attempt.ts`: the last stable note, octave-folded against the target, within the user's tolerance), so the
 * degree is right in any octave the user sings it.
 *
 * `sungDegree` names what was sung: the sung note, moved into the target's octave (`AttemptResult.foldedMidi`), rounded
 * to the nearest semitone and folded onto its degree in the key. It may be a degree outside the level or the mode (a
 * `#4`, a `b2`): it says what the voice did, the grade says whether it was right.
 */
import type { DegreeId } from './degrees';
import { degreeOfMidi } from './keys';

/** The degree of a sung note in the key of `tonic`: the nearest semitone, octave-folded. */
export function sungDegree(foldedMidi: number, tonic: number): DegreeId {
  return degreeOfMidi(Math.round(foldedMidi), tonic);
}
