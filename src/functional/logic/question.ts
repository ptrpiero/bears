/**
 * Question generation of the functional domain (musicologist §3; decisions D1, D2, D4).
 *
 * A round is a `FunctionalQuestion`: a key (`tonic`, `mode`), the cadence that sets it (`cadenceId`, `position`), and
 * one note (`midi`) whose `degree` the user names. The question is fixed for the whole round: replaying the cadence
 * or the note reuses it.
 *
 * `generateFunctionalQuestion` draws, with the injected `Rng`:
 * - the tonic, never the previous one nor a semitone away from it (`pickTonic`), among the tonics that leave at least
 *   one question note inside `range`;
 * - the degree, uniformly among the level's degrees, at most `MAX_DEGREE_REPEATS` times in a row;
 * - its position in the level's register (uniform when it has two), inside `range` and never the previous MIDI note;
 * - the cadence and its voicing position, uniformly (`pickCadence`).
 *
 * `range` bounds the question notes only: listening passes `NARROW_RANGE` (the narrow register of every tonic, so no
 * note is ever excluded); singing (phase 4) passes the voice range. Phase 2 adds adaptive weights over the same pool.
 */
import { pickCadence, type CadenceId, type CadencePosition } from './cadences';
import type { DegreeId, Mode } from './degrees';
import { pickTonic, TONIC_MAX, TONIC_MIN, TONICS } from './keys';
import { degreePositions, FUNCTIONAL_LEVELS, type FunctionalLevel } from './levels';
import { pick, type Rng } from './random';

/** A MIDI range, both ends included. */
export interface NoteRange {
  low: number;
  high: number;
}

/** The fixed listening bounds of the narrow register (`T-5 … T+12` for every tonic): MIDI 50 … 78, D3 … F♯5. */
export const NARROW_RANGE: NoteRange = { low: TONIC_MIN - 5, high: TONIC_MAX + 12 };

/** The same degree is asked at most this many times in a row. */
export const MAX_DEGREE_REPEATS = 2;

export interface FunctionalQuestion {
  mode: Mode;
  kind: 'degree';
  /** MIDI note of the tonic, in `TONIC_MIN … TONIC_MAX`. */
  tonic: number;
  cadenceId: CadenceId;
  position: CadencePosition;
  /** The degree asked: the answer. */
  degree: DegreeId;
  /** MIDI note played as the question, `degree` in one of its positions. */
  midi: number;
}

export interface FunctionalQuestionOptions {
  level: FunctionalLevel;
  /** The previous round's question (its tonic and note are not repeated), or `null` for the first round. */
  previous: FunctionalQuestion | null;
  /** Degrees asked in the latest rounds, oldest first (default: the previous question's degree only). */
  recent?: readonly DegreeId[];
  /** Bounds of the question notes. */
  range: NoteRange;
  rng: Rng;
}

/** Throws when no note of the level fits `range` in any key. */
export function generateFunctionalQuestion({
  level,
  previous,
  recent = previous ? [previous.degree] : [],
  range,
  rng,
}: FunctionalQuestionOptions): FunctionalQuestion {
  const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
  const lastDegrees = recent.slice(-MAX_DEGREE_REPEATS);
  const tooMany = lastDegrees.length === MAX_DEGREE_REPEATS && lastDegrees.every((d) => d === lastDegrees[0]) ? lastDegrees[0] : null;

  /** The degrees that may be asked in the key of `tonic`, each with its allowed notes. */
  const choicesIn = (tonic: number) =>
    degrees
      .filter((degree) => degree !== tooMany)
      .map((degree) => ({
        degree,
        notes: degreePositions(degree, register)
          .map((offset) => tonic + offset)
          .filter((midi) => midi >= range.low && midi <= range.high && midi !== previous?.midi),
      }))
      .filter(({ notes }) => notes.length > 0);

  const choices = new Map(TONICS.map((tonic) => [tonic, choicesIn(tonic)]));
  const tonics = TONICS.filter((tonic) => choices.get(tonic)?.length);
  if (tonics.length === 0) throw new Error(`No question of level ${level} fits ${range.low}–${range.high}`);
  const tonic = pickTonic(previous?.tonic ?? null, rng, tonics);
  const { degree, notes } = pick(choices.get(tonic) ?? [], rng);
  const midi = pick(notes, rng);
  return { mode, kind: 'degree', tonic, ...pickCadence(mode, rng), degree, midi };
}
