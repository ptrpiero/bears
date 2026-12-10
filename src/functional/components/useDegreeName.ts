import { useI18n } from '../../i18n';
import type { DegreeId } from '../logic/degrees';

/**
 * The spoken name of a degree, for accessible names (designer §7.2): "Degree 5", "Degree flat 3". Screen readers read
 * the ♭ glyph unreliably, so the accidental is a word from a per-language template (word order differs) and the
 * glyph (`degreeSymbol`) is only ever visible text.
 */
export function useDegreeName(): (degree: DegreeId) => string {
  const { t } = useI18n();
  return (degree) =>
    degree.startsWith('b') ? t('functional.degree.flat', { n: degree.slice(1) }) : t('functional.degree', { degree });
}
