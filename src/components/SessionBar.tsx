import { useI18n } from '../i18n';
import { ArrowLeftIcon, StarIcon } from './icons';

/** Statistiche della sessione corrente, solo in memoria. */
export interface SessionStats {
  answered: number;
  correct: number;
  /** Punti (ascolto: uno per risposta giusta; canto: stelle). */
  points: number;
  maxPoints: number;
}

interface SessionBarProps {
  stats: SessionStats;
  /** Canto: si mostrano le stelle raccolte invece delle risposte giuste. */
  stars?: boolean;
  onHome: () => void;
}

/** Barra superiore degli esercizi: ritorno all'inizio e punteggio della sessione. */
export default function SessionBar({ stats, stars = false, onHome }: SessionBarProps) {
  const { t } = useI18n();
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
        <span className="sr-only">{t('exercise.stats')}</span>
        {stars ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
            <StarIcon filled className="text-secondary" />
            <span>
              {stats.points}
              <span className="font-normal text-muted">/{stats.maxPoints}</span>
            </span>
          </span>
        ) : (
          <span className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
            {stats.correct}/{stats.answered}
            {accuracy !== null && <span className="font-normal text-muted"> · {accuracy}%</span>}
          </span>
        )}
      </div>
    </div>
  );
}
