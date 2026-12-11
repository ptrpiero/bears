import { createT, DICTIONARIES } from '../i18n/translations';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');

/** The accidental word of a degree id (`b3` flat, `#4` sharp) and its number, or null for a diatonic degree. */
function accidentalOf(degree: string): { accidental: 'flat' | 'sharp'; n: string } | null {
  const accidental = degree.startsWith('b') ? 'flat' : degree.startsWith('#') ? 'sharp' : null;
  return accidental && { accidental, n: degree.slice(1) };
}

/** How a screen reader says a degree: "5", "flat 3" for `b3`, "sharp 4" for `#4`; the ♭ and ♯ glyphs are for the eyes only. */
export function spokenDegree(degree: string): string {
  const altered = accidentalOf(degree);
  return altered ? t(`functional.${altered.accidental}`, { n: altered.n }) : degree;
}

/** The accessible name of a degree key: "Degree 5", "Degree flat 3" for `b3`, "Degree sharp 4" for `#4`. */
export function degreeName(degree: string): string {
  const altered = accidentalOf(degree);
  return altered ? t(`functional.degree.${altered.accidental}`, { n: altered.n }) : t('functional.degree', { degree });
}

/** Escapes a dictionary string for use inside a `RegExp`. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
