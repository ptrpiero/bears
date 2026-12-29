/**
 * Resolution paths: after every answer the question note "goes home" (musicologist §4.1; decision D10).
 *
 * From the question note, in its own register, the path moves by step along the scale to the nearest tonic: degrees
 * 2–4 go down, 5–7 go up, 1 is the tonic itself (repeated with the tonic triad, which the timeline adds under the
 * last note). `RESOLUTION_PATHS` lists the degrees of each path; `resolutionPath` places them: every next note is
 * the nearest note of its degree to the one before, so a 5 at `T-5` resolves to `T` and a 5 at `T+7` to `T+12`.
 * The minor paths (musicologist §4.1, #136) avoid the raised 6 and include leaps: 5 – 1, ♭6 – 5 – 1, ♭7 – 1' (subtonic,
 * a whole step up). The chromatic degrees of levels 7–8 (#137) are major-based, so their paths sit in the major table
 * (musicologist §4.1: first a half step in the tendency direction, then the shortest diatonic way home): ♯4 – 5 – 1,
 * ♭7 – 1', ♭3 – 2 – 1, ♭6 – 5 – 1, ♭2 – 1.
 */
import { DEGREE_SEMITONES, type DegreeId, type Mode } from '../../../core/music/logic/degrees';

/** The degrees of each path, from the question's degree to the tonic, per mode. */
export const RESOLUTION_PATHS: Readonly<Partial<Record<Mode, Readonly<Partial<Record<DegreeId, readonly DegreeId[]>>>>>> = {
  major: {
    '1': ['1'],
    '2': ['2', '1'],
    '3': ['3', '2', '1'],
    '4': ['4', '3', '2', '1'],
    '5': ['5', '6', '7', '1'],
    '6': ['6', '7', '1'],
    '7': ['7', '1'],
    b2: ['b2', '1'],
    b3: ['b3', '2', '1'],
    '#4': ['#4', '5', '1'],
    b6: ['b6', '5', '1'],
    b7: ['b7', '1'],
  },
  minor: {
    '1': ['1'],
    '2': ['2', '1'],
    b3: ['b3', '2', '1'],
    '4': ['4', 'b3', '2', '1'],
    '5': ['5', '1'],
    b6: ['b6', '5', '1'],
    b7: ['b7', '1'],
    '7': ['7', '1'],
  },
};

/** The degrees of the path home from `degree` in `mode`. */
export function resolutionDegrees(mode: Mode, degree: DegreeId): readonly DegreeId[] {
  const degrees = RESOLUTION_PATHS[mode]?.[degree];
  if (!degrees) throw new Error(`No ${mode} resolution path for degree ${degree}`);
  return degrees;
}

export interface PathStep {
  degree: DegreeId;
  midi: number;
}

/** The note of `degree` (in the key of `tonic`) nearest to `from`; on a tie (a tritone away), the lower one. */
export function nearestNote(degree: DegreeId, tonic: number, from: number): number {
  const up = (((tonic + DEGREE_SEMITONES[degree] - from) % 12) + 12) % 12;
  return up < 6 ? from + up : from + up - 12;
}

/** The path home from a question note (a `FunctionalQuestion` fits), starting on the note itself and ending on a tonic. */
export function resolutionPath({ mode, degree, midi, tonic }: { mode: Mode; degree: DegreeId; midi: number; tonic: number }): PathStep[] {
  const degrees = resolutionDegrees(mode, degree);
  let at = midi;
  return degrees.map((d, i) => {
    if (i > 0) at = nearestNote(d, tonic, at);
    return { degree: d, midi: at };
  });
}
