/**
 * Vocabulary of the functional (scale degree) domain, shared by its logic, storage and UI.
 *
 * - `DegreeId`: a scale degree relative to the tonic, do-based (the tonic is always `1`). The seven diatonic
 *   degrees of major are `DIATONIC_DEGREES`; the chromatic set (`CHROMATIC_DEGREES`, phase 2) adds `b2 b3 #4 b6 b7`.
 *   Minor degrees are written against major (`b3`, `b6`, `b7`), so one id set serves both modes and stored data
 *   never needs an "unknown" bucket when later phases add them.
 * - `Mode`: the key's mode (`major` from phase 1, `minor` from phase 2). The minor degrees (`MINOR_DEGREES`) are the
 *   composite minor of level 6: `1 2 b3 4 5 b6 b7 7`, the raised 7 of the cadence's dominant included.
 * - Spelling (musicologist §1.1, decision D22): each pitch class has one id, the spelling of the chromatic levels 7–8:
 *   `b2 b3 #4 b6 b7` (♯4, never ♭5: the leading tone of V). The flat ids `b3 b6 b7` are the minor degrees too, so
 *   the stored data, statistics and adaptive keys share the ids; the `Mode` keeps the minor and major-chromatic `b7` apart.
 * - `degreeSymbol`: how a degree is written on screen (`b3` is `♭3`, `#4` is `♯4`); the ids stay plain ASCII.
 *   `degreeAccidental` splits an id into its accidental and number, for the words a screen reader says.
 * - `QuestionKind`: what a round asks (`degree` from phase 1, `melody` and `chord` in phase 3).
 *
 * The functional domain imports nothing from the interval domain's logic (ESLint boundary rule in
 * `eslint.config.js`, decision D18), so these types are its own.
 */

/** Every degree, in pitch order from the tonic. */
export const CHROMATIC_DEGREES = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'] as const;

export type DegreeId = (typeof CHROMATIC_DEGREES)[number];

/** The fewest degrees a custom set (#139, decision D33) may hold, like `MIN_CUSTOM_INTERVALS` of the interval domain. */
export const MIN_CUSTOM_DEGREES = 2;

/** The seven degrees of the major scale, in scale order. */
export const DIATONIC_DEGREES = ['1', '2', '3', '4', '5', '6', '7'] as const satisfies readonly DegreeId[];

/** The degrees of the composite minor (levels 5–6 ask a subset), do-based: the tonic is `1`, in scale order. */
export const MINOR_DEGREES = ['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'] as const satisfies readonly DegreeId[];

/** The scale order of the degrees a mode asks. */
export const MODE_DEGREES: Readonly<Record<Mode, readonly DegreeId[]>> = { major: DIATONIC_DEGREES, minor: MINOR_DEGREES };

/** How a degree is written on screen: `b3` is `♭3`, `#4` is `♯4`, the diatonic ones unchanged. */
export function degreeSymbol(degree: DegreeId): string {
  return degree.replace('b', '♭').replace('#', '♯');
}

/** Whether a degree belongs to the major scale (the bottom row of the degree keys) rather than being altered. */
export function isDiatonic(degree: DegreeId): boolean {
  return (DIATONIC_DEGREES as readonly DegreeId[]).includes(degree);
}

/** Whether some of `degrees` are altered: a level that asks one gets the degree row's top row and spoken hints. */
export function hasAltered(degrees: readonly DegreeId[]): boolean {
  return !degrees.every(isDiatonic);
}

export type Accidental = 'flat' | 'sharp';

/** A degree id split into its accidental (`flat` for `b3`, `sharp` for `#4`, `null` for a diatonic degree) and its number. */
export function degreeAccidental(degree: DegreeId): { accidental: Accidental | null; number: string } {
  if (degree.startsWith('b')) return { accidental: 'flat', number: degree.slice(1) };
  if (degree.startsWith('#')) return { accidental: 'sharp', number: degree.slice(1) };
  return { accidental: null, number: degree };
}

/** Semitones above the tonic, within one octave (0–11). */
export const DEGREE_SEMITONES: Readonly<Record<DegreeId, number>> = Object.fromEntries(
  CHROMATIC_DEGREES.map((id, semitones) => [id, semitones]),
) as Record<DegreeId, number>;

export function isDegreeId(value: unknown): value is DegreeId {
  return typeof value === 'string' && (CHROMATIC_DEGREES as readonly string[]).includes(value);
}

/** The degree a pitch class `semitones` above the tonic belongs to (octave-folded, any integer). */
export function degreeOfSemitones(semitones: number): DegreeId {
  return CHROMATIC_DEGREES[((semitones % 12) + 12) % 12] as DegreeId;
}

export const MODES = ['major', 'minor'] as const;

export type Mode = (typeof MODES)[number];

export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as readonly string[]).includes(value);
}

export const QUESTION_KINDS = ['degree', 'melody', 'chord'] as const;

export type QuestionKind = (typeof QUESTION_KINDS)[number];

export function isQuestionKind(value: unknown): value is QuestionKind {
  return typeof value === 'string' && (QUESTION_KINDS as readonly string[]).includes(value);
}

/** Where a question note lies against the tonic: `low` below it, `high` at or above it (the wide register's mastery counts both). */
export const POSITIONS = ['low', 'high'] as const;

export type Position = (typeof POSITIONS)[number];

export function isPosition(value: unknown): value is Position {
  return typeof value === 'string' && (POSITIONS as readonly string[]).includes(value);
}

/** The position of a question note in its key: below the tonic is `low`, the tonic and above are `high`. */
export function positionOf({ midi, tonic }: { midi: number; tonic: number }): Position {
  return midi < tonic ? 'low' : 'high';
}
