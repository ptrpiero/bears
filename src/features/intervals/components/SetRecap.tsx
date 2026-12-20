import { useEffect, useRef } from 'react';
import { useI18n } from '../../../core/i18n';
import { intervalShort } from '../../../core/i18n/labels';
import SessionBar from '../../../core/ui/components/SessionBar';
import { EMPTY_SESSION } from '../../../core/intervals/logic/session';
import { attemptedIn, pairToReview, type IntervalPair, type PracticeSet } from '../logic/set';

/** The end of a set: its counts, the pair worth another go (one tap) and another set. */
export default function SetRecap({ set, unscored, onPair, onAgain, onHome }: {
  set: PracticeSet;
  unscored: boolean;
  onPair: (pair: IntervalPair) => void;
  onAgain: () => void;
  onHome: () => void;
}) {
  const { t } = useI18n();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const review = pairToReview(set);
  const counts = [['set.correct', set.correct], ['set.attempted', attemptedIn(set)], ['set.skipped', set.skipped]] as const;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby="set-title" className="flex flex-1 flex-col py-3 short-landscape:py-1">
      <SessionBar stats={EMPTY_SESSION} label={unscored ? t('exercise.unscored') : ''} onHome={onHome} />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 text-center short-landscape:gap-3">
        <h2 id="set-title" ref={titleRef} tabIndex={-1} className="font-display text-3xl font-bold focus:outline-none short-landscape:text-2xl">
          {t('set.title')}
        </h2>
        <dl className="grid w-full grid-cols-3 gap-2">
          {counts.map(([key, n]) => (
            <div key={key} className="flex min-w-0 flex-col-reverse rounded-2xl border border-line bg-surface px-1 py-3 short-landscape:py-1.5">
              <dt className="text-xs leading-tight font-medium text-muted">{t(key)}</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
        <div className="flex w-full flex-col gap-3 short-landscape:gap-2">
          {review && (
            <button
              type="button"
              onClick={() => onPair(review.pair)}
              className="min-h-14 rounded-2xl bg-brand px-4 font-bold text-accent-ink shadow-lg shadow-accent/25 short-landscape:min-h-12"
            >
              {t(review.repeated ? 'set.review' : 'set.try', { a: intervalShort(t, review.pair[0]), b: intervalShort(t, review.pair[1]) })}
            </button>
          )}
          <button
            type="button"
            onClick={onAgain}
            className={`min-h-14 rounded-2xl px-4 font-bold short-landscape:min-h-12 ${review ? 'border border-line bg-surface hover:bg-surface-2' : 'bg-brand text-accent-ink shadow-lg shadow-accent/25'}`}
          >
            {t('set.again')}
          </button>
        </div>
      </div>
    </section>
  );
}
