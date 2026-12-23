import { useI18n } from '../../../core/i18n';
import { chordQuality } from '../logic/chords';
import { writeDegree } from '../logic/notation';
import { degreeAccidental, type DegreeId, type Mode } from '../logic/degrees';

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

/**
 * How a chord is said (#143, designer §7.4): `key` names its key and its statistics row ("Chord 2, minor", "Chord flat 6,
 * major"), `spoken` is the same inside a sentence ("It was chord 2, minor."). The root is said as a degree (`useSpokenDegree`),
 * the quality is a word; the Roman numeral (`romanNumeral`) is only ever visible text.
 */
export function useChordName(): { key: (mode: Mode, root: DegreeId) => string; spoken: (mode: Mode, root: DegreeId) => string } {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  const params = (mode: Mode, root: DegreeId) => ({ n: spokenDegree(root), quality: t(`functional.chord.${chordQuality(mode, root)}`) });
  return {
    key: (mode, root) => t('functional.chord.name', params(mode, root)),
    spoken: (mode, root) => t('functional.chord.spoken', params(mode, root)),
  };
}
