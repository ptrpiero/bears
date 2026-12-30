/** The patterns of Arpeggios, mixed in a run (`mix.ts`). Everything they do is a pattern's (`pattern.ts`). */
import type { Mode } from '../../../core/music/logic/degrees';
import type { Pattern } from './pattern';

/** The guide's beats in a minute: leaps need time. */
const TEMPO = 60;

export interface Arpeggio extends Pattern {
  mode: Mode;
  /** Which note of the chord is the lowest: none for the 1, the first inversion starts on the 3 and the second on the 5. */
  inversion?: 'first' | 'second';
}

/** From the lowest note up and back. Of an inversion, what stands over the turn of the octave is sung an octave higher. */
export const ARPEGGIOS: Readonly<Record<'major' | 'minor' | 'majorFirst' | 'minorFirst' | 'majorSecond' | 'minorSecond', Arpeggio>> = {
  major: { mode: 'major', tempo: TEMPO, degrees: ['1', '3', '5', '3', '1'] },
  minor: { mode: 'minor', tempo: TEMPO, degrees: ['1', 'b3', '5', 'b3', '1'] },
  majorFirst: { mode: 'major', inversion: 'first', tempo: TEMPO, degrees: ['3', '5', '1', '5', '3'], octaves: [0, 0, 1, 0, 0] },
  minorFirst: { mode: 'minor', inversion: 'first', tempo: TEMPO, degrees: ['b3', '5', '1', '5', 'b3'], octaves: [0, 0, 1, 0, 0] },
  majorSecond: { mode: 'major', inversion: 'second', tempo: TEMPO, degrees: ['5', '1', '3', '1', '5'], octaves: [0, 1, 1, 1, 0] },
  minorSecond: { mode: 'minor', inversion: 'second', tempo: TEMPO, degrees: ['5', '1', 'b3', '1', '5'], octaves: [0, 1, 1, 1, 0] },
};
