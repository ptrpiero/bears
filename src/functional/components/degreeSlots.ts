/**
 * Where each degree sits in the degree row (designer §7.1, §7.2), shared by the answer keys (`DegreeRow`) and the sing
 * exercise's picture of the key (`DegreeMap`).
 */
import { CHROMATIC_DEGREES, DIATONIC_DEGREES, type DegreeId } from '../logic/degrees';

/**
 * The degrees of the top row, which sit between their neighbours like the black keys of a piano (designer §7.2):
 * the minor ones, `b3 b6 b7`. The row of the chromatic levels 7–8 adds `b2` and `#4` here.
 */
export const TOP_DEGREES: readonly DegreeId[] = ['b3', 'b6', 'b7'];

export interface Slot {
  degree: DegreeId;
  /** Grid column, 1-based, of the 14 the row is made of: two per bottom key, a top key starts one column after the key below-left of it. */
  column: number;
  top: boolean;
}

/** The slots in pitch order (which is the DOM and tab order, whatever their rows): the seven diatonic ones, plus the top ones. */
export const SLOTS: readonly Slot[] = CHROMATIC_DEGREES.flatMap((degree, semitones): Slot[] => {
  const diatonic = DIATONIC_DEGREES.indexOf(degree as (typeof DIATONIC_DEGREES)[number]);
  if (diatonic >= 0) return [{ degree, column: 2 * diatonic + 1, top: false }];
  if (!TOP_DEGREES.includes(degree)) return [];
  // The diatonic degree just below it: the key it sits above on the right.
  const below = DIATONIC_DEGREES.filter((d) => CHROMATIC_DEGREES.indexOf(d) < semitones).length - 1;
  return [{ degree, column: 2 * below + 2, top: true }];
});
