/**
 * Levels of the functional domain (musicologist §1.1, §1.2; decision D4). Phase 1 ships levels 1–3, all in major
 * and in the narrow register; the sets are cumulative and follow the tonal hierarchy:
 *
 * | level | degrees asked (= answer buttons) |
 * |---|---|
 * | 1 | `1 3 5` |
 * | 2 | `1 2 3 4 5` |
 * | 3 | `1 2 3 4 5 6 7` |
 *
 * Narrow register: each degree has fixed positions (`NARROW_POSITIONS`, semitones from the tonic), within `T-5 … T+12`.
 * Degrees 1, 5, 6 and 7 have two, one picked at random, which breaks "1 = the lowest note" and "7 = the highest".
 * Phase 2 adds levels 4–8 (minor, chromatic degrees, a `wide` register) to the same shapes.
 */
import { DIATONIC_DEGREES, type DegreeId, type Mode } from './degrees';

export const FUNCTIONAL_LEVEL_IDS = [1, 2, 3] as const;

export type FunctionalLevel = (typeof FUNCTIONAL_LEVEL_IDS)[number];

/** Where the question notes of a level lie (phase 2 adds `wide`: any octave in a fixed band). */
export type Register = 'narrow';

export interface FunctionalLevelSpec {
  mode: Mode;
  /** Degrees asked, in scale order; also the answer buttons. */
  degrees: readonly DegreeId[];
  register: Register;
}

export const FUNCTIONAL_LEVELS: Readonly<Record<FunctionalLevel, FunctionalLevelSpec>> = {
  1: { mode: 'major', degrees: ['1', '3', '5'], register: 'narrow' },
  2: { mode: 'major', degrees: ['1', '2', '3', '4', '5'], register: 'narrow' },
  3: { mode: 'major', degrees: ['1', '2', '3', '4', '5', '6', '7'], register: 'narrow' },
};

export function isFunctionalLevel(value: unknown): value is FunctionalLevel {
  return (FUNCTIONAL_LEVEL_IDS as readonly unknown[]).includes(value);
}

/**
 * The level an exercise runs at for a stored level number: itself when it exists, else the highest existing level
 * below it (the stored data accepts levels up to `MAX_LEVEL` of `data.ts`, which later phases add), at least level 1.
 */
export function playableLevel(level: number): FunctionalLevel {
  return [...FUNCTIONAL_LEVEL_IDS].reverse().find((id) => id <= level) ?? FUNCTIONAL_LEVEL_IDS[0];
}

/** Positions of each degree in the narrow register, in semitones from the tonic (the diatonic degrees of phase 1). */
export const NARROW_POSITIONS: Readonly<Partial<Record<DegreeId, readonly number[]>>> = {
  '1': [0, 12],
  '2': [2],
  '3': [4],
  '4': [5],
  '5': [-5, 7],
  '6': [-3, 9],
  '7': [-1, 11],
};

const REGISTER_POSITIONS: Readonly<Record<Register, Readonly<Partial<Record<DegreeId, readonly number[]>>>>> = {
  narrow: NARROW_POSITIONS,
};

/** The positions of `degree` in `register`, in semitones from the tonic. */
export function degreePositions(degree: DegreeId, register: Register): readonly number[] {
  const positions = REGISTER_POSITIONS[register][degree];
  if (!positions) throw new Error(`No ${register} position for degree ${degree}`);
  return positions;
}

/**
 * The degrees of a level as a short list of numbers for the level picker's hint: `1 3 5`, `1 2 3 4 5` and, once
 * exactly the seven major degrees are asked, the range `1–7`. Digits and an en dash only, so it is the same in every language.
 */
export function levelDegreesHint(level: FunctionalLevel): string {
  return degreesHint(FUNCTIONAL_LEVELS[level].degrees);
}

/** The hint of a degree list: a range only for exactly the seven major degrees (a minor set must not read `1–7`). */
export function degreesHint(degrees: readonly DegreeId[]): string {
  const wholeScale = degrees.length === DIATONIC_DEGREES.length && degrees.every((d, i) => d === DIATONIC_DEGREES[i]);
  return wholeScale ? `${degrees[0]}–${degrees[degrees.length - 1]}` : degrees.join(' ');
}
