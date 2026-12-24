import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { formatPercent } from '../../i18n/format';
import { logoSrc, type Palette } from '../../theme/logic/palettes';
import { StarIcon } from './viewIcons';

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

export interface ExerciseTopRowProps {
  palette: Palette;
  onHome: () => void;
  /** Leaves the question for the next one; absent where there is nothing to skip (the recap of a set). */
  onSkip?: () => void;
  /** In place of Skip, on a screen that is only left (Voice's range question). */
  onClose?: () => void;
  /** In place of Skip, a quiet action with its own word (Voice: Skip, or Next after a miss). */
  action?: { label: string; onClick: () => void } | null;
  /** The exercise answers the `N` key: said on Skip. */
  shortcut?: boolean;
  /** In a set: the question on screen and how many there are, drawn as marks in place of the score. */
  set?: { question: number; total: number; /** What the marks count, when not questions. */ label?: string } | null;
  /** Marks of another kind, in place of those of a set. */
  marks?: ReactNode;
  /** An open session: the score so far. */
  score?: SessionScore;
  /** Singing: the stars collected (`points` of `maxPoints`) are shown instead of the right answers. */
  stars?: boolean;
  /** The round is practice only: said under the marks, or in place of the score. */
  unscored?: boolean;
}

/** The marks of a set: one per question, filled up to the one on screen. Named "Question n of 5". */
function SetMarks({ question, total, label }: { question: number; total: number; label?: string }) {
  const { t } = useI18n();
  return (
    <span role="img" aria-label={label ?? t('placement.ear.progress', { n: question, total })} className="flex max-w-full gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-3 w-7 rounded-full border max-[359px]:w-5 ${i < question ? 'border-accent-strong bg-accent-strong' : 'border-line bg-surface'}`} />
      ))}
    </span>
  );
}

/**
 * The one top row of every exercise, in place of the app's header: the way home (the logo), where the player is, and Skip.
 * Statistics and Settings stay out of an exercise. The hidden `<h1>` keeps the app's name on the page.
 */
export default function ExerciseTopRow({ palette, onHome, onSkip, onClose, action, shortcut = false, set, marks, score, stars = false, unscored = false }: ExerciseTopRowProps) {
  const { t, language } = useI18n();
  const pill = (content: ReactNode) => (
    <span className="relative inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-sm text-ink tabular-nums">{content}</span>
  );
  return (
    <header className="flex min-h-14 items-center justify-between gap-2 short-landscape:min-h-11">
      <h1 className="sr-only">{t('app.name')}</h1>
      <button type="button" onClick={onHome} aria-label={t('app.homeLabel')} className="grid size-11 shrink-0 place-items-center rounded-chip">
        <img src={logoSrc(palette)} alt="" className="size-10 rounded-xl" />
      </button>
      <div className="flex min-w-0 flex-col items-center gap-1 text-center">
        {marks}
        {set && <SetMarks {...set} />}
        {unscored ? (
          set ? <span className="text-xs leading-tight text-muted">{t('exercise.unscored')}</span> : pill(<span className="text-muted">{t('exercise.unscored')}</span>)
        ) : !set && score && pill(
          <>
            {/* Read before the score, which alone ("2/3 · 67%") would have no context. */}
            <span className="sr-only">{t('exercise.stats')}</span>
            {stars ? (
              <>
                <StarIcon filled className="text-secondary" />
                <span>{score.points ?? 0}<span className="text-muted">/{score.maxPoints ?? 0}</span></span>
              </>
            ) : (
              <span>
                {score.correct}/{score.answered}
                {score.answered > 0 && <span className="text-muted"> · {formatPercent(language, Math.round((score.correct / score.answered) * 100))}</span>}
              </span>
            )}
          </>,
        )}
      </div>
      {onSkip || onClose || action ? (
        <button
          type="button"
          onClick={action?.onClick ?? onSkip ?? onClose}
          aria-label={onSkip && t('exercise.skip')}
          aria-keyshortcuts={shortcut ? 'N' : undefined}
          className="min-h-11 min-w-11 shrink-0 rounded-chip px-2 text-[0.9375rem] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {action?.label ?? t(onSkip ? 'sing.skip' : 'common.close')}
        </button>
      ) : (
        <span className="size-11 shrink-0" />
      )}
    </header>
  );
}
