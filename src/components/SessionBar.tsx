import { useI18n } from '../i18n';
import { ArrowLeftIcon, BoltIcon } from './icons';

/** Statistiche della sessione corrente, solo in memoria. */
export interface SessionStats {
  answered: number;
  correct: number;
  streak: number;
}

interface SessionBarProps {
  stats: SessionStats;
  onHome: () => void;
}

/** Barra superiore degli esercizi: ritorno all'inizio e punteggio della sessione. */
export default function SessionBar({ stats, onHome }: SessionBarProps) {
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
      <div className="flex items-center gap-2" aria-label={t('exercise.stats')}>
        {stats.streak >= 2 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1.5 font-semibold text-accent-text">
            <BoltIcon /> {t('exercise.streak', { n: stats.streak })}
          </span>
        )}
        <span className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
          {stats.correct}/{stats.answered}
          {accuracy !== null && <span className="font-normal text-muted"> · {accuracy}%</span>}
        </span>
      </div>
    </div>
  );
}
