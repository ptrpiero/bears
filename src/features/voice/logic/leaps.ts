/** The patterns of Leaps, one for each level. Everything they do is a pattern's (`pattern.ts`). */
import type { LeapLevel } from './data';
import type { Pattern } from './pattern';

/**
 * A second for each note, because leaps need time. `stepwise` though most neighbours are far apart: the 6 and the 5 are only a
 * tone from each other, and matched by its stable notes a voice with a vibrato of 70 cents or more, or a hurried one, is often
 * not heard whole (`leaps.test.ts` sings both ways).
 */
const LEAP = { tempo: 60, stepwise: true } as const;

/**
 * Every leap up is of the interval the level is named after. From the 6 the voice comes down through the 5: a major sixth down
 * to the 1, at the end of the breath, would be the hardest leap of all.
 */
export const LEAPS: Readonly<Record<LeapLevel, Pattern>> = {
  fourths: { ...LEAP, degrees: ['1', '4', '2', '5', '1'] },
  fifths: { ...LEAP, degrees: ['1', '5', '2', '6', '5', '1'] },
};
