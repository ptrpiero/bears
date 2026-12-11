import { degreeAccidental, type DegreeId } from '../functional/logic/degrees';
import { createT, DICTIONARIES } from '../i18n/translations';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');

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

/** Escapes a dictionary string for use inside a `RegExp`. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
