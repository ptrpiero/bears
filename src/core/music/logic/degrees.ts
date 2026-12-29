/**
 * Vocabulary of scale degrees, for every feature that asks or shows one (Degrees, Voice's arpeggios).
 *
 * - `DegreeId`: a scale degree relative to the tonic, do-based (the tonic is always `1`). The seven diatonic
 *   degrees of major are `DIATONIC_DEGREES`; the chromatic set (`CHROMATIC_DEGREES`) adds `b2 b3 #4 b6 b7`.
 *   Minor degrees are written against major (`b3`, `b6`, `b7`), so one id set serves both modes.
 * - `Mode`: the key's mode.
 * - Spelling (musicologist §1.1, decision D22): each pitch class has one id: `b2 b3 #4 b6 b7` (♯4, never ♭5: the leading
 *   tone of V). The flat ids `b3 b6 b7` are the minor degrees too; the `Mode` keeps the minor and major-chromatic `b7` apart.
 * - `degreeSymbol`: a degree with its signs (`b3` is `♭3`, `#4` is `♯4`); the ids stay plain ASCII. What a player reads
 *   depends on the language: `writeDegree` (`notation.ts`). `degreeAccidental` splits an id into its accidental and
 *   number, for the words a screen reader says.
 */

/** Every degree, in pitch order from the tonic. */
export const CHROMATIC_DEGREES = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'] as const;

export type DegreeId = (typeof CHROMATIC_DEGREES)[number];

/** The seven degrees of the major scale, in scale order. */
export const DIATONIC_DEGREES = ['1', '2', '3', '4', '5', '6', '7'] as const satisfies readonly DegreeId[];

/** A degree with its signs: `b3` is `♭3`, `#4` is `♯4`, the diatonic ones unchanged. */
export function degreeSymbol(degree: DegreeId): string {
  return degree.replace('b', '♭').replace('#', '♯');
}

/** Whether a degree belongs to the major scale (the bottom row of the degree keys) rather than being altered. */
export function isDiatonic(degree: DegreeId): boolean {
  return (DIATONIC_DEGREES as readonly DegreeId[]).includes(degree);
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
