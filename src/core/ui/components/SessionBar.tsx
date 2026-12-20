import { useI18n } from '../../i18n';
import { formatPercent } from '../../i18n/format';
import { ArrowLeftIcon, StarIcon } from './icons';

/**
 * The score of an exercise session, structural so that both domains pass their own totals (the interval
 * `SessionTotals`, the functional session totals) without this shared component importing either.
 */
export interface SessionScore {
  answered: number;
  correct: number;
  /** Singing only: the stars collected and the most that could have been. */
  points?: number;
  maxPoints?: number;
}

interface SessionBarProps {
  stats: SessionScore;
  /** Singing: the stars collected (`points` of `maxPoints`) are shown instead of the right answers. */
  stars?: boolean;
  /** Shown instead of the score: where a set is, or that the round is not scored. */
  label?: string;
  onHome: () => void;
}

/** Top bar of the exercises (intervals and degrees): back to the start and session score. */
export default function SessionBar({ stats, stars = false, label, onHome }: SessionBarProps) {
  const { t, language } = useI18n();
  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : null;
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <button
        type="button"
        onClick={onHome}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 font-semibold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeftIcon /> {t('exercise.home')}
      </button>
      <div className="relative flex items-center gap-2">
        {/* Read before the score, which alone ("2/3 · 67%") would have no context. */}
        {label === undefined && <span className="sr-only">{t('exercise.stats')}</span>}
        {label !== undefined ? (
          <span className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold text-muted tabular-nums empty:hidden">{label}</span>
        ) : stars ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
            <StarIcon filled className="text-secondary" />
            <span>
              {stats.points ?? 0}
              <span className="font-normal text-muted">/{stats.maxPoints ?? 0}</span>
            </span>
          </span>
        ) : (
          <span className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
            {stats.correct}/{stats.answered}
            {accuracy !== null && <span className="font-normal text-muted"> · {formatPercent(language, accuracy)}</span>}
          </span>
        )}
      </div>
    </div>
  );
}
