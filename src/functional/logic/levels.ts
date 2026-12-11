/**
 * Levels of the functional domain (musicologist §1.1, §1.2; decision D4). Levels 1–3 are in major
 * and the narrow register; the sets are cumulative and follow the tonal hierarchy:
 *
 * | level | degrees asked (= answer buttons) |
 * |---|---|
 * | 1 | `1 3 5` |
 * | 2 | `1 2 3 4 5` |
 * | 3 | `1 2 3 4 5 6 7` |
 * | 4 | `1 2 3 4 5 6 7`, wide register (#135) |
 * | 5 | minor `1 2 b3 4 5` (#136) |
 * | 6 | minor `1 2 b3 4 5 b6 b7 7`, the composite minor (#136) |
 * | 7 | major `1–7` plus `#4 b7`, wide register (#137) |
 * | 8 | major, all twelve degrees `1 b2 2 b3 3 4 #4 5 b6 6 b7 7`, wide register (#137) |
 *
 * Narrow register: each degree has fixed positions (`NARROW_POSITIONS`, semitones from the tonic), within `T-5 … T+12`.
 * Degrees 1, 5, 6 and 7 have two, one picked at random, which breaks "1 = the lowest note" and "7 = the highest".
 * Wide register (levels 4, 7 and 8): any octave of the degree inside the fixed band `WIDE_BAND`, whatever the tonic
 * (`widePositions`). The minor levels 5 and 6 are narrow: the musicologist's "narrow → wide" for level 6 is a later change
 * (§1.2), so the minor degrees have narrow positions only. The chromatic levels 7 and 8 (#137, decision D22) are major-based (a
 * major cadence; the altered degrees heard against it, as the musicologist names them) and wide, like level 4, so
 * `b2` and `#4` need no narrow position.
 */
import { CHROMATIC_DEGREES, DEGREE_SEMITONES, degreeSymbol, DIATONIC_DEGREES, MINOR_DEGREES, type DegreeId, type Mode } from './degrees';

export const FUNCTIONAL_LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export type FunctionalLevel = (typeof FUNCTIONAL_LEVEL_IDS)[number];

/** Where the question notes of a level lie: `narrow` (fixed positions around the tonic) or `wide` (any octave in `WIDE_BAND`). */
export type Register = 'narrow' | 'wide';

export interface FunctionalLevelSpec {
  mode: Mode;
  /** Degrees asked, in pitch order (scale order); also the answer buttons. */
  degrees: readonly DegreeId[];
  register: Register;
}

export const FUNCTIONAL_LEVELS: Readonly<Record<FunctionalLevel, FunctionalLevelSpec>> = {
  1: { mode: 'major', degrees: ['1', '3', '5'], register: 'narrow' },
  2: { mode: 'major', degrees: ['1', '2', '3', '4', '5'], register: 'narrow' },
  3: { mode: 'major', degrees: ['1', '2', '3', '4', '5', '6', '7'], register: 'narrow' },
  4: { mode: 'major', degrees: ['1', '2', '3', '4', '5', '6', '7'], register: 'wide' },
  5: { mode: 'minor', degrees: ['1', '2', 'b3', '4', '5'], register: 'narrow' },
  6: { mode: 'minor', degrees: MINOR_DEGREES, register: 'narrow' },
  7: { mode: 'major', degrees: ['1', '2', '3', '4', '#4', '5', '6', 'b7', '7'], register: 'wide' },
  8: { mode: 'major', degrees: CHROMATIC_DEGREES, register: 'wide' },
};

export function isFunctionalLevel(value: unknown): value is FunctionalLevel {
  return (FUNCTIONAL_LEVEL_IDS as readonly unknown[]).includes(value);
}

/**
 * The level an exercise runs at for a stored level number: itself when it exists (1–8; levels 4, 7 and 8 are wide),
 * else the highest existing level below it (the stored data accepts levels up to `MAX_LEVEL` of `data.ts`, which later
 * phases add), at least level 1.
 */
export function playableLevel(level: number): FunctionalLevel {
  return [...FUNCTIONAL_LEVEL_IDS].reverse().find((id) => id <= level) ?? FUNCTIONAL_LEVEL_IDS[0];
}

/** Positions of each degree in the narrow register, in semitones from the tonic (musicologist §1.2; the minor ones `b3 b6 b7` sit a semitone below their major twins). */
export const NARROW_POSITIONS: Readonly<Partial<Record<DegreeId, readonly number[]>>> = {
  '1': [0, 12],
  '2': [2],
  b3: [3],
  '3': [4],
  '4': [5],
  '5': [-5, 7],
  b6: [-4, 8],
  '6': [-3, 9],
  b7: [-2, 10],
  '7': [-1, 11],
};

/** The fixed band of the wide register's question notes, MIDI 48 … 79 (C3 … G5), whatever the tonic (musicologist §2.5). */
export const WIDE_BAND = { low: 48, high: 79 } as const;

/** The positions of `degree` in the narrow register, in semitones from the tonic. Throws for a degree without one. */
export function degreePositions(degree: DegreeId): readonly number[] {
  const positions = NARROW_POSITIONS[degree];
  if (!positions) throw new Error(`No narrow position for degree ${degree}`);
  return positions;
}

/**
 * The positions of `degree` in the wide register for a key, in semitones from `tonic`: every octave of the degree
 * inside `WIDE_BAND`, low to high (two or three of them, on both sides of the tonic for most keys).
 */
export function widePositions(degree: DegreeId, tonic: number): number[] {
  const offsets: number[] = [];
  for (let midi = WIDE_BAND.low; midi <= WIDE_BAND.high; midi++) {
    if ((((midi - tonic - DEGREE_SEMITONES[degree]) % 12) + 12) % 12 === 0) offsets.push(midi - tonic);
  }
  return offsets;
}

/** The positions of `degree` in `register` for a key, in semitones from `tonic`. */
export function registerPositions(degree: DegreeId, register: Register, tonic: number): readonly number[] {
  return register === 'wide' ? widePositions(degree, tonic) : degreePositions(degree);
}

/**
 * The degrees of a level as a short list for the level picker's hint: `1 3 5`, `1 2 3 4 5` and, once exactly the
 * seven major degrees are asked, the range `1–7`. Digits, the accidentals ♭ ♯ and an en dash only, so it is the
 * same in every language.
 */
export function levelDegreesHint(level: FunctionalLevel): string {
  return degreesHint(FUNCTIONAL_LEVELS[level].degrees);
}

/** The hint of a degree list: a range only for exactly the seven major degrees (a minor set must not read `1–7`). */
export function degreesHint(degrees: readonly DegreeId[]): string {
  const wholeScale = degrees.length === DIATONIC_DEGREES.length && degrees.every((d, i) => d === DIATONIC_DEGREES[i]);
  return wholeScale ? `${degrees[0]}–${degrees[degrees.length - 1]}` : degrees.map(degreeSymbol).join(' ');
}
