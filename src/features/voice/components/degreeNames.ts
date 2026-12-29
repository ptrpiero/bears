import type { DegreeId } from '../../../core/music/logic/degrees';
import type { PitchName } from './PitchNames';

/** What the left edge says of a pattern: each of its degrees once, and under the 1 the note it is. `notes`: one per degree. */
export function degreeNames(degrees: readonly DegreeId[], notes: readonly number[], symbol: (degree: DegreeId) => string, noteName: (midi: number) => string): PitchName[] {
  return [...new Set(degrees)].map((degree) => {
    const midi = notes[degrees.indexOf(degree)]!;
    return { midi, name: symbol(degree), note: degree === '1' ? noteName(midi) : undefined };
  });
}
