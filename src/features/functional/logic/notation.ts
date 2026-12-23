/**
 * How a degree is written, which depends on the language (issue #293): Italian teaching writes the degrees of a scale with
 * upper-case Roman numerals ("V") and calls each by its function ("la dominante"); every other language of the app uses
 * digits and names no function. Lower-case numerals belong to chords (`chords.ts`), never to degrees.
 *
 * Visible text only: screen readers get the spoken names of `useDegreeName`. Shortcuts stay `1`–`7` everywhere.
 */
import type { Language } from '../../../core/i18n/translations';
import { degreeAccidental, degreeSymbol, type DegreeId, type Mode } from './degrees';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

/** The degree as the language writes it: `V`, `♭III` in Italian; `5`, `♭3` elsewhere. */
export function writeDegree(language: Language, degree: DegreeId): string {
  if (language !== 'it') return degreeSymbol(degree);
  const { accidental, number } = degreeAccidental(degree);
  return `${accidental === 'flat' ? '♭' : accidental === 'sharp' ? '♯' : ''}${NUMERALS[Number(number) - 1] ?? ''}`;
}

const FUNCTIONS: Readonly<Record<Mode, Readonly<Partial<Record<DegreeId, string>>>>> = {
  major: { 1: 'la tonica', 2: 'la sopratonica', 3: 'la mediante', 4: 'la sottodominante', 5: 'la dominante', 6: 'la sopradominante', 7: 'la sensibile' },
  minor: { 1: 'la tonica', 2: 'la sopratonica', b3: 'la mediante', 4: 'la sottodominante', 5: 'la dominante', b6: 'la sopradominante', b7: 'la sottotonica', 7: 'la sensibile' },
};

/** The function of a degree in its key with its article ("la dominante"), or `null` where it has no name of its own or the language does not use one. */
export function degreeFunction(language: Language, mode: Mode, degree: DegreeId): string | null {
  return language === 'it' ? FUNCTIONS[mode][degree] ?? null : null;
}
