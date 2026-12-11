import { createT, DICTIONARIES } from '../i18n/translations';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');

/** How a screen reader says a degree: "5", "flat 3" for a minor degree (`b3`), "sharp 4" (`#4`); the glyphs are for the eyes only. */
export function spokenDegree(degree: string): string {
  if (degree.startsWith('b')) return t('functional.flat', { n: degree.slice(1) });
  return degree.startsWith('#') ? t('functional.sharp', { n: degree.slice(1) }) : degree;
}

/** The accessible name of a degree key: "Degree 5", "Degree flat 3" for a minor degree (`b3`). */
export function degreeName(degree: string): string {
  return degree.startsWith('b') ? t('functional.degree.flat', { n: degree.slice(1) }) : t('functional.degree', { degree });
}

/** Escapes a dictionary string for use inside a `RegExp`. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
