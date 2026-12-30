/** The patterns of Leaps, mixed in a run (`mix.ts`). Everything they do is a pattern's (`pattern.ts`). */
import type { Pattern } from './pattern';

/**
 * A second for each note, because leaps need time. `stepwise` though most neighbours are far apart: the 6 and the 5 are only a
 * tone from each other, and matched by its stable notes a voice with a vibrato of 70 cents or more, or a hurried one, is often
 * not heard whole (`leaps.test.ts` sings both ways).
 */
const LEAP = { tempo: 60, stepwise: true } as const;

type Interval = 'fourths' | 'fifths';

export interface LeapPattern extends Pattern {
  /** Every leap up of the pattern. */
  interval: Interval;
}

/**
 * Every leap up is of the interval the pattern is named after. From the 6 the voice comes down through the 5: a major sixth down
 * to the 1, at the end of the breath, would be the hardest leap of all.
 */
export const LEAPS: Readonly<Record<Interval, LeapPattern>> = {
  fourths: { ...LEAP, interval: 'fourths', degrees: ['1', '4', '2', '5', '1'] },
  fifths: { ...LEAP, interval: 'fifths', degrees: ['1', '5', '2', '6', '5', '1'] },
};
