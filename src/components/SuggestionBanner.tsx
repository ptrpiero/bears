import { useI18n } from '../i18n';
import type { LevelNumber } from '../logic/levels';
import { LightbulbIcon } from './icons';

interface SuggestionBannerProps {
  level: LevelNumber;
  message: string;
  onAccept: () => void;
  onDismiss: () => void;
}

/** Proposta gentile di tornare al livello precedente: si può accettare o ignorare. */
export default function SuggestionBanner({ level, message, onAccept, onDismiss }: SuggestionBannerProps) {
  const { t } = useI18n();
  return (
    <div role="status" className="rounded-2xl border border-secondary/40 bg-secondary-soft p-4">
      <p className="flex items-start gap-2 font-medium">
        <LightbulbIcon className="mt-0.5 shrink-0 text-lg text-secondary-text" />
        <span>{message}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAccept}
          className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink hover:bg-accent-hover"
        >
          {t('exercise.suggestionAccept', { n: level })}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-11 rounded-xl px-4 font-semibold text-secondary-text hover:bg-secondary/15"
        >
          {t('exercise.suggestionDismiss')}
        </button>
      </div>
    </div>
  );
}
