import { useEffect, useRef } from 'react';
import { useI18n } from '../../../core/i18n';
import { intervalShort, levelLabel } from '../../../core/i18n/labels';
import type { LevelSetting } from '../../../core/intervals/logic/levels';
import type { Palette } from '../../../core/theme/logic/palettes';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { buttonClass, cardClass, mainButtonClass } from '../../../core/ui/components/styles';
import { attemptedIn, pairToReview, type IntervalPair, type PracticeSet } from '../logic/set';

/** The end of a session of a chosen length: its counts, the pair worth another go (one tap) and another set as long. */
export default function SetRecap({ palette, set, length, level, unscored, onPair, onAgain, onHome }: {
  palette: Palette;
  set: PracticeSet;
  /** How many questions there were. */
  length: number;
  /** The level another set plays. */
  level: LevelSetting;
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
    <section aria-labelledby="set-title" className="flex flex-1 flex-col">
      <ExerciseTopRow palette={palette} onHome={onHome} set={{ question: length, total: length }} unscored={unscored} />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6.5 pb-10 text-center short-landscape:gap-3 short-landscape:pb-2 lg:max-w-md">
        <h2 id="set-title" ref={titleRef} tabIndex={-1} className="text-[2rem] leading-tight font-extrabold tracking-tight focus:outline-none short-landscape:text-2xl lg:text-4xl">
          {t('set.title')}
        </h2>
        <dl className="grid w-full grid-cols-3 gap-2.5">
          {counts.map(([key, n]) => (
            <div key={key} className={`${cardClass} flex min-w-0 flex-col-reverse gap-0.5 px-1 pt-3.5 pb-3 short-landscape:py-1.5`}>
              <dt className="text-[0.8125rem] max-[21.75rem]:text-xs leading-tight text-muted">{t(key)}</dt>
              <dd className="text-[2rem] leading-tight font-extrabold tabular-nums short-landscape:text-2xl">{n}</dd>
            </div>
          ))}
        </dl>
        <div className="flex w-full flex-col gap-3 short-landscape:gap-2">
          {review && (
            <button type="button" onClick={() => onPair(review.pair)} className={mainButtonClass}>
              {t(review.repeated ? 'set.review' : 'set.try', { a: intervalShort(t, review.pair[0]), b: intervalShort(t, review.pair[1]) })}
            </button>
          )}
          <button type="button" onClick={onAgain} className={review ? `${buttonClass} min-h-14! text-[1.0625rem]! font-extrabold! short-landscape:min-h-12!` : mainButtonClass}>
            {`${t('set.again')} · ${levelLabel(t, level)}`}
          </button>
        </div>
      </div>
    </section>
  );
}
