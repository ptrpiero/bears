import { chordQuality } from '../features/functional/logic/chords';
import { degreeAccidental, type DegreeId, type Mode } from '../features/functional/logic/degrees';
import { spokenNoteName as formatSpokenNoteName, type AccidentalPreference } from '../core/i18n/format';
import { createT } from '../core/i18n/translations';
import { DICTIONARIES } from './dictionaries';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');

export function spokenNoteName(midi: number, accidentals?: AccidentalPreference): string {
  return formatSpokenNoteName(midi, 'en', accidentals);
}

/** How a screen reader says a degree: "5", "flat 3" for `b3`, "sharp 4" for `#4`; the ♭ and ♯ glyphs are for the eyes only. */
export function spokenDegree(degree: string): string {
  const { accidental, number } = degreeAccidental(degree as DegreeId);
  return accidental ? t(`functional.${accidental}`, { n: number }) : degree;
}

/** The accessible name of a degree key: "Degree 5", "Degree flat 3" for `b3`, "Degree sharp 4" for `#4`. */
export function degreeName(degree: string): string {
  const { accidental, number } = degreeAccidental(degree as DegreeId);
  return accidental ? t(`functional.degree.${accidental}`, { n: number }) : t('functional.degree', { degree });
}

/** How a chord is named (#143): "Chord 2, minor" for its key and its Stats row, "chord 2, minor" inside a sentence (`spoken`). */
export function chordName(mode: Mode, root: string, spoken = false): string {
  const quality = t(`functional.chord.${chordQuality(mode, root as DegreeId)}`);
  return t(spoken ? 'functional.chord.spoken' : 'functional.chord.name', { n: spokenDegree(root), quality });
}

/** Escapes a dictionary string for use inside a `RegExp`. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The names of the degree keys before the answer: "Degree 1, home", "Degree 3"… */
export function keyNames(degrees: readonly string[]): string[] {
  return degrees.map((degree) => (degree === '1' ? `${degreeName(degree)}, ${en['functional.label.home']}` : degreeName(degree)));
}
