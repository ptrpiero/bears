/**
 * Digit shortcuts of the Degrees exercise (#139, decision D32): the computer-keyboard digit `1`–`7` answers the key
 * of that degree number. Pure: the component asks which degree a key press means.
 *
 * - A digit means the plain degree of that number when the level has it (`3` is `3`, also at the chromatic level 8,
 *   which has `b3` too).
 * - Otherwise it means the level's single altered degree with that number: in minor levels `3` is `b3`, `6` is `b6`,
 *   and `7` stays the raised `7` where the level has both `b7` and `7`.
 * - The altered degrees of the chromatic levels 7–8 that share their number with a plain one (`b2 #4 b6 b7`, `b3`) have
 *   no digit of their own: they are keys only (no modifier combination, which would collide with assistive technology
 *   and with the shifted digits of non-US layouts, where the digit itself needs Shift).
 * - Chord rounds use the same mapping on the chord's root (the Roman numeral I–VII lines up with the number).
 * - A digit that no key of the level answers (`2` at level 1) means nothing.
 */
import { degreeAccidental, DIATONIC_DEGREES, type DegreeId } from '../../../core/music/logic/degrees';

/** The degree that the pressed `key` (a `KeyboardEvent.key`) answers at a level with these `degrees`, or null. */
export function degreeForDigit(degrees: readonly DegreeId[], key: string): DegreeId | null {
  if (!/^[1-7]$/.test(key)) return null;
  const plain = DIATONIC_DEGREES.find((degree) => degree === key);
  if (plain !== undefined && degrees.includes(plain)) return plain;
  const altered = degrees.filter((degree) => {
    const { accidental, number } = degreeAccidental(degree);
    return accidental !== null && number === key;
  });
  return altered.length === 1 ? altered[0]! : null;
}
