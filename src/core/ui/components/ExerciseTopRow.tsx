import type { ComponentProps, ReactNode } from 'react';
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
  /** Leaves the question for the next one; absent where there is nothing to skip (the recap of a session). */
  onSkip?: () => void;
  /** In place of Skip, a quiet action with its own word (Voice: Skip, Next after a miss, or Close). */
  action?: { label: string; onClick: () => void } | null;
  /** The exercise answers the `N` key: said on Skip. */
  shortcut?: boolean;
  /** In a session with an end: the question on screen and how many there are, in place of the score. */
  set?: { question: number; total: number; /** What the marks count, when not questions. */ label?: string } | null;
  /** Marks of another kind, in place of those of `set`. */
  marks?: ReactNode;
  /** An endless session: the score so far. */
  score?: SessionScore;
  /** Singing: the stars collected (`points` of `maxPoints`) are shown instead of the right answers. */
  stars?: boolean;
  /** The round is practice only: said under the marks, or in place of the score. */
  unscored?: boolean;
}

function Pill({ className = '', ...props }: ComponentProps<'span'>) {
  return <span {...props} className={`${className} relative inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-sm text-ink tabular-nums`} />;
}

/** More questions than this are written ("7 of 20"): so many marks could not be counted, nor fit a small phone. */
const MARKS_MAX = 10;

/**
 * One mark per question, filled up to the one on screen, or the count in words. Named "Question n of 5". More than five
 * marks turn into words where larger text leaves them no room (a 320 px phone at the normal size still has it).
 */
function SetMarks({ question, total, label }: { question: number; total: number; label?: string }) {
  const { t } = useI18n();
  const name = label ?? t('placement.ear.progress', { n: question, total });
  const few = total <= 5;
  return (
    <span role="img" aria-label={name} className={`flex max-w-full ${few ? 'gap-1.5' : 'gap-1'}`}>
      {total <= MARKS_MAX && Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-3 w-7 rounded-full border max-[359px]:w-5 ${few ? '' : 'max-[19.9rem]:hidden'} ${i < question ? 'border-accent-strong bg-accent-strong forced-colors:bg-[Highlight]' : 'border-line bg-surface'}`} />
      ))}
      {!few && <Pill className={total <= MARKS_MAX ? 'min-[19.9rem]:hidden' : ''}>{t('exercise.position', { n: question, total })}</Pill>}
    </span>
  );
}

/**
 * The one top row of every exercise, in place of the app's header: the way home (the logo), where the player is, and Skip.
 * Statistics and Settings stay out of an exercise. The hidden `<h1>` keeps the app's name on the page.
 */
export default function ExerciseTopRow({ palette, onHome, onSkip, action, shortcut = false, set, marks, score, stars = false, unscored = false }: ExerciseTopRowProps) {
  const { t, language } = useI18n();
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
          set ? <span className="text-xs leading-tight text-muted">{t('exercise.unscored')}</span> : <Pill><span className="text-muted">{t('exercise.unscored')}</span></Pill>
        ) : !set && score && (
          <Pill>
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
          </Pill>
        )}
      </div>
      {onSkip || action ? (
        <button
          type="button"
          onClick={action?.onClick ?? onSkip}
          aria-label={onSkip && t('exercise.skip')}
          aria-keyshortcuts={shortcut ? 'N' : undefined}
          className="min-h-11 min-w-11 shrink-0 rounded-chip px-2 text-[0.9375rem] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {action?.label ?? t('sing.skip')}
        </button>
      ) : (
        <span className="size-11 shrink-0" />
      )}
    </header>
  );
}
