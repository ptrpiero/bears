import { useI18n } from '../i18n';
import { LightbulbIcon, StarIcon } from './icons';

/** The proposal shown: structural, so both domains' level types fit. */
interface BannerSuggestion {
  level: number;
  kind: 'down' | 'up';
}

interface SuggestionBannerProps {
  suggestion: BannerSuggestion;
  message: string;
  onAccept: () => void;
  onDismiss: () => void;
}

/**
 * Gentle proposal to change level: back one level when struggling, up one when the level is
 * mastered. It can be accepted or ignored, never forced.
 */
export default function SuggestionBanner({ suggestion, message, onAccept, onDismiss }: SuggestionBannerProps) {
  const { t } = useI18n();
  const up = suggestion.kind === 'up';
  return (
    <div role="status" className="rounded-2xl border border-secondary/40 bg-secondary-soft p-4 motion-safe:animate-rise short-landscape:p-2">
      <p className="flex items-start gap-2 font-medium short-landscape:text-sm">
        {up ? (
          <StarIcon filled className="mt-0.5 shrink-0 text-lg short-landscape:hidden text-secondary motion-safe:animate-flame" />
        ) : (
          <LightbulbIcon className="mt-0.5 shrink-0 text-lg short-landscape:hidden text-secondary-text" />
        )}
        <span>{message}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2 short-landscape:mt-1.5">
        <button
          type="button"
          onClick={onAccept}
          className="min-h-11 rounded-xl bg-accent px-4 short-landscape:min-h-10 short-landscape:px-3 short-landscape:text-sm font-semibold text-accent-ink hover:bg-accent-hover"
        >
          {t('exercise.suggestionAccept', { n: suggestion.level })}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-11 rounded-xl px-4 short-landscape:min-h-10 short-landscape:px-3 short-landscape:text-sm font-semibold text-muted hover:bg-ink/5 hover:text-ink"
        >
          {t('exercise.suggestionDismiss')}
        </button>
      </div>
    </div>
  );
}
