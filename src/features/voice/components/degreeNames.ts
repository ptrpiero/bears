import type { DegreeId } from '../../../core/music/logic/degrees';
import type { PitchName } from './PitchNames';

/** What the left edge says of a pattern: the degree of each of its pitches once, and under the first the note it begins on. `notes`: one per degree. */
export function degreeNames(degrees: readonly DegreeId[], notes: readonly number[], symbol: (degree: DegreeId) => string, noteName: (midi: number) => string): PitchName[] {
  return [...new Set(notes)].map((midi, i) => ({ midi, name: symbol(degrees[notes.indexOf(midi)]!), note: i === 0 ? noteName(midi) : undefined }));
}
