/**
 * What Degrees adds to the shared vocabulary of scale degrees (`core/music/logic/degrees.ts`: the ids, their spelling,
 * the modes), used by its logic, storage and UI.
 *
 * - The minor degrees (`MINOR_DEGREES`) are the composite minor of level 6: `1 2 b3 4 5 b6 b7 7`, the raised 7 of the
 *   cadence's dominant included.
 * - `QuestionKind`: what a round asks (`degree` from phase 1, `melody` and `chord` in phase 3).
 * - `Position`: where a question note lies against the tonic.
 *
 * The functional domain imports nothing from the interval domain's logic (ESLint boundary rule in
 * `eslint.config.js`, decision D18), so these types are its own.
 */
import { DIATONIC_DEGREES, isDiatonic, type DegreeId, type Mode } from '../../../core/music/logic/degrees';

/** The fewest degrees a custom set (#139, decision D33) may hold, like `MIN_CUSTOM_INTERVALS` of the interval domain. */
export const MIN_CUSTOM_DEGREES = 2;

/** The degrees of the composite minor (levels 5–6 ask a subset), do-based: the tonic is `1`, in scale order. */
export const MINOR_DEGREES = ['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'] as const satisfies readonly DegreeId[];

/** The scale order of the degrees a mode asks. */
export const MODE_DEGREES: Readonly<Record<Mode, readonly DegreeId[]>> = { major: DIATONIC_DEGREES, minor: MINOR_DEGREES };

/** Whether some of `degrees` are altered: a level that asks one gets the degree row's top row and spoken hints. */
export function hasAltered(degrees: readonly DegreeId[]): boolean {
  return !degrees.every(isDiatonic);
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
