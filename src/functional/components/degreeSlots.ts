/**
 * Where each degree sits in the degree row (designer §7.1, §7.2), shared by the answer keys (`DegreeRow`) and the sing
 * exercise's picture of the key (`DegreeMap`).
 */
import { CHROMATIC_DEGREES, DIATONIC_DEGREES, isDiatonic, type DegreeId } from '../logic/degrees';

export interface Slot {
  degree: DegreeId;
  /** Grid column, 1-based, of the 14 the row is made of: two per bottom key, a top key starts one column after the key below-left of it. */
  column: number;
  top: boolean;
}

/**
 * The twelve slots in pitch order (which is the DOM and tab order, whatever their rows): the seven diatonic ones on
 * the bottom row, the five altered ones (`b2 b3 #4 b6 b7`) on the top row, between their neighbours like the black keys
 * of a piano (no key between 3 and 4, nor between 7 and 1). The top row is shown only for a level that asks an
 * altered degree (`hasTopRow`).
 */
export const SLOTS: readonly Slot[] = CHROMATIC_DEGREES.map((degree, semitones): Slot => {
  // The diatonic degree at or just below it: a bottom key's own pair of columns, or the key a top key sits above on the right.
  const below = DIATONIC_DEGREES.filter((d) => CHROMATIC_DEGREES.indexOf(d) <= semitones).length - 1;
  return isDiatonic(degree) ? { degree, column: 2 * below + 1, top: false } : { degree, column: 2 * below + 2, top: true };
});

/** Whether a level's degrees need the top row: it asks at least one altered degree. */
export function hasTopRow(degrees: readonly DegreeId[]): boolean {
  return !degrees.every(isDiatonic);
}
