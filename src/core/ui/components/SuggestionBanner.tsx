import { useI18n } from '../../i18n';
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
  /** Short landscape only: the buttons sit beside the text instead of under it, for a banner that spans the screen's width. */
  beside?: boolean;
}

/**
 * Gentle proposal to change level: back one level when struggling, up one when the level is
 * mastered. It can be accepted or ignored, never forced.
 */
export default function SuggestionBanner({ suggestion, message, onAccept, onDismiss, beside = false }: SuggestionBannerProps) {
  const { t } = useI18n();
  const up = suggestion.kind === 'up';
  return (
    <div
      role="status"
      className={`rounded-[1.625rem] border border-secondary/40 bg-secondary-soft p-4 text-secondary-text motion-safe:animate-rise short-landscape:p-2 ${
        beside ? 'short-landscape:flex short-landscape:items-center short-landscape:gap-3' : ''
      }`}
    >
      <p className="flex min-w-0 flex-1 items-start gap-2 font-bold short-landscape:text-sm">
        {up ? (
          <StarIcon filled className="mt-0.5 shrink-0 text-lg short-landscape:hidden text-secondary motion-safe:animate-flame" />
        ) : (
          <LightbulbIcon className="mt-0.5 shrink-0 text-lg short-landscape:hidden text-secondary-text" />
        )}
        <span>{message}</span>
      </p>
      <div className={`mt-3 flex flex-wrap gap-2 ${beside ? 'short-landscape:mt-0 short-landscape:shrink-0' : 'short-landscape:mt-1.5'}`}>
        <button
          type="button"
          onClick={onAccept}
          className="min-h-11 rounded-full bg-accent px-4 short-landscape:px-3 short-landscape:text-sm font-bold text-accent-ink hover:bg-accent-hover"
        >
          {t('exercise.suggestionAccept', { n: suggestion.level })}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-11 rounded-full px-4 short-landscape:px-3 short-landscape:text-sm font-bold text-muted hover:bg-ink/5 hover:text-ink"
        >
          {t('exercise.suggestionDismiss')}
        </button>
      </div>
    </div>
  );
}
