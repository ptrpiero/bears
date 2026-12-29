import ActionButton from '../../../core/ui/components/ActionButton';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import { useI18n } from '../../../core/i18n';
import { chordSymbol } from '../logic/chords';
import type { FunctionalQuestion } from '../logic/question';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';
import { useChordName } from './useChordName';

/** "Hear 5 return home": plays the way from the note (or the chord) of the round back to the tonic. */
export function ResolutionButton({ question, playing, onClick }: { question: FunctionalQuestion; playing: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const chordName = useChordName();
  const { degree, mode } = question;
  const [visible, spoken] =
    degree === '1' ? [t('functional.resolution.home'), t('functional.resolution.home')]
      : question.kind === 'chord' ? [t('functional.resolution', { degree: chordSymbol(mode, degree) }), t('functional.chord.resolution', { chord: chordName.spoken(mode, degree) })]
        : [t('functional.resolution', { degree: symbol(degree) }), t('functional.resolution', { degree: spokenDegree(degree) })];
  return (
    <ActionButton icon={<SpeakerIcon />} label={spoken} playing={playing} onClick={onClick}>
      {visible}
    </ActionButton>
  );
}
