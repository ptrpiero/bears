import { useI18n } from '../../i18n';
import type { DegreeId } from '../logic/degrees';

/**
 * How a degree is said, for text a screen reader reads (designer §7.2): "5", "flat 3". Screen readers read the ♭ glyph
 * unreliably, so the accidental is a word from a per-language template (word order differs) and the glyph
 * (`degreeSymbol`) is only ever visible text, hidden from them wherever it sits in announced text.
 */
export function useSpokenDegree(): (degree: DegreeId) => string {
  const { t } = useI18n();
  return (degree) => (degree.startsWith('b') ? t('functional.flat', { n: degree.slice(1) }) : degree);
}

/** The accessible name of a degree key: "Degree 5", "Degree flat 3" (`functional.degree.flat`, a template per language). */
export function useDegreeName(): (degree: DegreeId) => string {
  const { t } = useI18n();
  return (degree) =>
    degree.startsWith('b') ? t('functional.degree.flat', { n: degree.slice(1) }) : t('functional.degree', { degree });
}
