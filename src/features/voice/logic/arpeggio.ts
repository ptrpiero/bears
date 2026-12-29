/** The patterns of Arpeggios, one for each level. Everything they do is a pattern's (`pattern.ts`). */
import type { ArpeggioLevel } from './data';
import type { Pattern } from './pattern';

/** The guide's beats in a minute. */
const TEMPO = 60;

export interface Arpeggio extends Pattern {
  /** The number of the level, from 1. */
  level: number;
  mode: ArpeggioLevel;
}

/** What each level sings. */
export const ARPEGGIOS: Readonly<Record<ArpeggioLevel, Arpeggio>> = {
  major: { level: 1, mode: 'major', tempo: TEMPO, degrees: ['1', '3', '5', '3', '1'] },
  minor: { level: 2, mode: 'minor', tempo: TEMPO, degrees: ['1', 'b3', '5', 'b3', '1'] },
};
