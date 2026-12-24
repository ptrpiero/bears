import { useI18n } from '../../i18n';
import { degreeAccidental, type DegreeId } from '../logic/degrees';
import { writeDegree } from '../logic/notation';

/** How a degree is written on screen, in the notation of the language (`writeDegree`: `V` in Italian, `5` elsewhere). Visible text only. */
export function useDegreeSymbol(): (degree: DegreeId) => string {
  const { language } = useI18n();
  return (degree) => writeDegree(language, degree);
}

/**
 * How a degree is said, for text a screen reader reads (designer §7.2): "5", "flat 3", "sharp 4". Screen
 * readers read the ♭ and ♯ glyphs unreliably, so the accidental is a word from a per-language template (word order
 * differs) and the glyph (`useDegreeSymbol`) is only ever visible text, hidden from them wherever it sits in announced text.
 */
export function useSpokenDegree(): (degree: DegreeId) => string {
  const { t } = useI18n();
  return (degree) => {
    const { accidental, number } = degreeAccidental(degree);
    return accidental ? t(`functional.${accidental}`, { n: number }) : degree;
  };
}

/** The accessible name of a degree key: "Degree 5", "Degree flat 3", "Degree sharp 4" (`functional.degree.flat` / `.sharp`, templates per language). */
export function useDegreeName(): (degree: DegreeId) => string {
  const { t } = useI18n();
  return (degree) => {
    const { accidental, number } = degreeAccidental(degree);
    return accidental ? t(`functional.degree.${accidental}`, { n: number }) : t('functional.degree', { degree });
  };
}
