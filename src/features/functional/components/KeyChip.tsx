import { SpeakerIcon } from '../../../core/ui/components/icons';
import { chipClass } from '../../../core/ui/components/styles';
import { useI18n } from '../../../core/i18n';
import type { FunctionalQuestion } from '../logic/question';

/** The chip that names the key of the round and plays its cadence: "Key of C major". */
export function KeyChip({ question, playing, disabled = false, onClick }: {
  question: Pick<FunctionalQuestion, 'tonic' | 'mode'>;
  playing: boolean;
  /** The sing exercise disables it while recording. */
  disabled?: boolean;
  onClick: () => void;
}) {
  const { t, keyNote } = useI18n();
  const { name, spoken } = keyNote(question.tonic, question.mode);
  const label = `${t('functional.cadence')}: ${t(`functional.key.${question.mode}`, { note: spoken })}`;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={playing ? t('exercise.playing', { label }) : label}
      className={`${chipClass} disabled:opacity-40 ${playing ? 'border-transparent bg-accent-soft text-accent-text' : ''}`}
    >
      <SpeakerIcon className="shrink-0 text-lg" /> {t(`functional.key.${question.mode}`, { note: name })}
    </button>
  );
}
