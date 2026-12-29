/**
 * Where each degree sits in the degree row (designer §7.1, §7.2), shared by the answer keys (`DegreeRow`) and the sing
 * exercise's picture of the key (`DegreeMap`).
 */
import { CHROMATIC_DEGREES, DIATONIC_DEGREES, isDiatonic, type DegreeId } from '../../../core/music/logic/degrees';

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
 * altered degree (`hasAltered`).
 */
export const SLOTS: readonly Slot[] = CHROMATIC_DEGREES.map((degree, semitones): Slot => {
  // The diatonic degree at or just below it: a bottom key's own pair of columns, or the key a top key sits above on the right.
  const below = DIATONIC_DEGREES.filter((d) => CHROMATIC_DEGREES.indexOf(d) <= semitones).length - 1;
  return isDiatonic(degree) ? { degree, column: 2 * below + 1, top: false } : { degree, column: 2 * below + 2, top: true };
});

const FLOAT_GAP = 0.25;

/**
 * The place of a slot in the staircase: a bottom key grows by `--step` from `--low`, an altered one is `float` rem high
 * and hangs over the taller of its two neighbours.
 */
export function stairStyle({ column, top }: Pick<Slot, 'column' | 'top'>, float: number) {
  const step = (index: number) => `var(--low) + ${index} * var(--step)`;
  const index = Math.floor((column - 1) / 2) + (top ? 1 : 0);
  return {
    gridColumn: `${column} / span 2`,
    gridRow: 1,
    ...(top ? { height: `${float}rem`, marginBottom: `calc(${step(index)} + ${FLOAT_GAP}rem)` } : { height: `calc(${step(index)})` }),
  };
}
