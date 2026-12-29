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
 * major cadence; the altered degrees heard against it, as the musicologist names them) and wide, like level 4; `b2` and
 * `#4` still get one narrow position each (`+1`, `+6`), for the melodies.
 *
 * Melodies (#142, musicologist §1.4, decision D23): a melody level `M1`–`M3` (`MELODY_LEVELS`) is chosen besides the
 * level, which keeps giving the degrees and the mode ("as the current level"); a melody's notes always lie in the narrow
 * register, whatever the level's. The contour rules:
 *
 * | melody level | notes | between two notes | last note |
 * |---|---|---|---|
 * | M1 | 2 | a step or a triad skip, 1 … 4 semitones | 1, 3 or 5 of the mode's tonic triad (`TRIAD_DEGREES`) |
 * | M2 | 3 | a step or a skip up to a fifth, 1 … 7 semitones | any |
 * | M3 | 3 | any leap inside the narrow register (never the same note twice in a row) | any |
 *
 * Chord functions (#143, musicologist §1.5, decision D25): a **chord level** `C1`–`C5` (`CHORD_LEVELS`) is chosen in the
 * same chip as the melodies and replaces the level altogether: it gives the chords (by root, `chords.ts`) and the mode.
 *
 * | chord level | mode | chords | inversions |
 * |---|---|---|---|
 * | C1 | major | `I IV V` | no |
 * | C2 | major | `I ii IV V vi` | no |
 * | C3 | major | `I ii iii IV V vi vii°` | no |
 * | C4 | major | as C3 | I, IV and V half the time with their third in the bass (I6, IV6, V6) |
 * | C5 | minor | `i ii° iv V ♭VI ♭VII` | no |
 *
 * Custom set (#139, decision D33): the user picks the degrees (`customSpec`, at least `MIN_CUSTOM_DEGREES`), like the interval
 * domain's Custom level. The set is a level of its own: its mode and register are derived from the degrees, never asked.
 * **Minor** when every degree belongs to the minor set (`MINOR_DEGREES`) and `b3` or `b6` is among them (so `1 b3 5` is
 * minor, `1 b7 5` and `1 3 b3 5` are major, the way levels 7 and 8 hear them), else major; **wide** when the key is major and
 * a degree is altered (`b2 b3 #4 b6 b7`, as levels 7 and 8), else narrow. No mastery rule reads it: a custom set offers no
 * level up or down. A melody level (below) on a set with no melody of its contour relaxes its rules in this order, keeping
 * the note count: the triad ending first (the leap limit stays), then the leap limit (`melodyContours`).
 */
import { chordRoots, romanNumeral } from './chords';
import { CHROMATIC_DEGREES, DEGREE_SEMITONES, degreeSymbol, DIATONIC_DEGREES, type DegreeId, type Mode } from '../../../core/music/logic/degrees';
import { hasAltered, MIN_CUSTOM_DEGREES, MINOR_DEGREES } from './degrees';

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

/** What an exercise asks: a numbered level, or a custom set's own spec (`customSpec`). */
export type LevelRef = FunctionalLevel | FunctionalLevelSpec;

/** The spec behind a level reference. */
export function specOf(level: LevelRef): FunctionalLevelSpec {
  return typeof level === 'number' ? FUNCTIONAL_LEVELS[level] : level;
}

/** The spec of a custom set (#139, D33): the degrees in pitch order, the mode and the register derived from them (see the header). */
export function customSpec(selected: readonly DegreeId[]): FunctionalLevelSpec {
  const degrees = CHROMATIC_DEGREES.filter((degree) => selected.includes(degree));
  const minor = degrees.every((degree) => (MINOR_DEGREES as readonly DegreeId[]).includes(degree)) && degrees.some((degree) => degree === 'b3' || degree === 'b6');
  return { mode: minor ? 'minor' : 'major', degrees, register: !minor && hasAltered(degrees) ? 'wide' : 'narrow' };
}

/** The spec of the stored custom set when it is the level asked (`active`), else null. */
export function activeCustomSpec(custom: { degrees: readonly DegreeId[]; active: boolean } | null): FunctionalLevelSpec | null {
  return custom?.active ? customSpec(custom.degrees) : null;
}

/**
 * The custom set after toggling `degree`: in pitch order, never fewer than `MIN_CUSTOM_DEGREES` (a removal that would go
 * below it returns the set unchanged) and only valid degrees.
 */
export function toggleCustomDegree(selected: readonly DegreeId[], degree: DegreeId): DegreeId[] {
  const has = selected.includes(degree);
  if (has && selected.length <= MIN_CUSTOM_DEGREES) return CHROMATIC_DEGREES.filter((d) => selected.includes(d));
  return CHROMATIC_DEGREES.filter((d) => (d === degree ? !has : selected.includes(d)));
}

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

/**
 * Positions of each degree in the narrow register, in semitones from the tonic (musicologist §1.2; the minor ones `b3 b6 b7`
 * sit a semitone below their major twins). `b2` and `#4` have one each, between their neighbours, used only by the melodies
 * of levels 7–8 (a single chromatic degree is asked in the wide register).
 */
export const NARROW_POSITIONS: Readonly<Partial<Record<DegreeId, readonly number[]>>> = {
  '1': [0, 12],
  b2: [1],
  '2': [2],
  b3: [3],
  '3': [4],
  '4': [5],
  '#4': [6],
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

/** The hint of a degree list, each written by `write` (`writeDegree` of the language): a range only for exactly the seven major degrees (a minor set must not read `1–7`). */
export function degreesHint(degrees: readonly DegreeId[], write: (degree: DegreeId) => string = degreeSymbol): string {
  const wholeScale = degrees.length === DIATONIC_DEGREES.length && degrees.every((d, i) => d === DIATONIC_DEGREES[i]);
  const written = degrees.map(write);
  return wholeScale ? `${written[0]}–${written[written.length - 1]}` : written.join(' ');
}

export const MELODY_LEVEL_IDS = [1, 2, 3] as const;

/** A melody level, `M1`–`M3` (decision D23); none chosen means single degrees. */
export type MelodyLevel = (typeof MELODY_LEVEL_IDS)[number];

export interface MelodyLevelSpec {
  /** Notes per melody. */
  notes: number;
  /** Largest move between two consecutive notes, in semitones (at least 1: a note is never repeated). */
  maxLeap: number;
  /** The last note must be a degree of the tonic triad (`TRIAD_DEGREES`). */
  triadEnding: boolean;
}

export const MELODY_LEVELS: Readonly<Record<MelodyLevel, MelodyLevelSpec>> = {
  1: { notes: 2, maxLeap: 4, triadEnding: true },
  2: { notes: 3, maxLeap: 7, triadEnding: false },
  3: { notes: 3, maxLeap: Infinity, triadEnding: false },
};

/** The degrees of each mode's tonic triad: where an `M1` melody ends. */
export const TRIAD_DEGREES: Readonly<Record<Mode, readonly DegreeId[]>> = { major: ['1', '3', '5'], minor: ['1', 'b3', '5'] };

export function isMelodyLevel(value: unknown): value is MelodyLevel {
  return (MELODY_LEVEL_IDS as readonly unknown[]).includes(value);
}

export const CHORD_LEVEL_IDS = [1, 2, 3, 4, 5] as const;

/** A chord level, `C1`–`C5` (decision D25); none chosen means degrees (or melodies). */
export type ChordLevel = (typeof CHORD_LEVEL_IDS)[number];

export interface ChordLevelSpec {
  mode: Mode;
  /** The roots of the chords asked, in pitch order (`chords.ts`): also the answer keys. */
  roots: readonly DegreeId[];
  /** Whether I, IV and V may come with their third in the bass (`INVERTIBLE_ROOTS`). */
  inversions: boolean;
}

export const CHORD_LEVELS: Readonly<Record<ChordLevel, ChordLevelSpec>> = {
  1: { mode: 'major', roots: ['1', '4', '5'], inversions: false },
  2: { mode: 'major', roots: ['1', '2', '4', '5', '6'], inversions: false },
  3: { mode: 'major', roots: chordRoots('major'), inversions: false },
  4: { mode: 'major', roots: chordRoots('major'), inversions: true },
  5: { mode: 'minor', roots: chordRoots('minor'), inversions: false },
};

export function isChordLevel(value: unknown): value is ChordLevel {
  return (CHORD_LEVEL_IDS as readonly unknown[]).includes(value);
}

/** The chords of a chord level as Roman numerals for the picker's hint: `I IV V`, `i ii° iv V ♭VI ♭VII`. The same in every language. */
export function chordLevelHint(level: ChordLevel): string {
  const { mode, roots } = CHORD_LEVELS[level];
  return roots.map((root) => romanNumeral(mode, root)).join(' ');
}
