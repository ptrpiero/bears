import { useI18n } from '../../../core/i18n';
import { useSpokenDegree } from '../../../core/music/components/useDegreeName';
import type { DegreeId, Mode } from '../../../core/music/logic/degrees';
import { chordQuality } from '../logic/chords';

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
