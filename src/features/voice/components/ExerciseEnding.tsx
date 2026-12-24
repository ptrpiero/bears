import { useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../../../core/i18n';
import { logoSrc, type Palette } from '../../../core/theme/logic/palettes';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { FlameIcon, type IconProps } from '../../../core/ui/components/icons';
import { mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import { CheckIcon } from '../../../core/ui/components/viewIcons';

/** The voice that comes out of the picture: three notes held. */
const HELD_NOTES = 'M150 150C166 150 166 128 182 128H222M240 128H282M300 128H342';

/** The end of a Voice exercise or of the warm-up: what was done and, when the voice was heard, the day streak it counts for. */
export default function ExerciseEnding({ palette, title, done, tune = HELD_NOTES, dayStreak, next, onDone, onAgain }: {
  palette: Palette;
  title: string;
  /** "3 notes"; nothing when there is nothing to count. */
  done?: string;
  /** The voice drawn beside the picture, a path in 350 × 210. */
  tune?: string;
  /** Null when the voice was not heard: nothing is said about it. */
  dayStreak: number | null;
  /** What to go on to. It takes the place of Done, which becomes the quiet way out. */
  next?: { label: string; icon: (props: IconProps) => ReactNode; onClick: () => void };
  onDone: () => void;
  onAgain?: () => void;
}) {
  const { t } = useI18n();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const heard = dayStreak !== null;
  useEffect(() => titleRef.current?.focus(), []);
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col short-landscape:max-w-none">
      <ExerciseTopRow palette={palette} onHome={onDone} />
      <div className="mx-auto flex w-full flex-1 flex-col short-landscape:max-w-3xl short-landscape:flex-row short-landscape:items-center short-landscape:gap-8">
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 pb-5 text-center short-landscape:gap-1.5 short-landscape:pb-3">
          <div className={`relative ${heard ? 'aspect-5/3 w-87.5 max-w-full short-landscape:w-44' : 'size-42 short-landscape:size-24'}`}>
            <img src={logoSrc(palette)} alt="" className={`absolute left-0 rounded-[22%] ${heard ? 'top-[12%] w-[48%]' : 'size-full'}`} />
            {/* The bear's note goes on: the voice that was heard. */}
            {heard && (
              <svg viewBox="0 0 350 210" aria-hidden="true" className="absolute inset-0 size-full">
                <path d={tune} fill="none" className="stroke-secondary" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <h2 ref={titleRef} tabIndex={-1} className="text-[2rem] leading-tight font-extrabold tracking-tight outline-none short-landscape:text-2xl">{title}</h2>
          {done && <p className="text-lg text-muted">{done}</p>}
          {heard && (
            <p className="mt-2 flex short-landscape:mt-0 min-h-10 items-center gap-2 rounded-full bg-secondary-soft px-4 font-extrabold text-secondary-text">
              <FlameIcon className="text-xl" /> {t.plural('app.dayStreak', dayStreak)}
            </p>
          )}
        </div>
        <div className="flex flex-col items-center gap-1.5 pb-[max(env(safe-area-inset-bottom),1.25rem)] short-landscape:flex-1 short-landscape:pb-0">
          <button type="button" onClick={next?.onClick ?? onDone} className={`${mainButtonClass} w-full`}>
            {next ? <next.icon className="text-[1.375rem]" /> : <CheckIcon className="text-[1.375rem]" />} {next?.label ?? t('common.done')}
          </button>
          {next && <button type="button" onClick={onDone} className={`${quietButtonClass} text-muted!`}>{t('common.done')}</button>}
          {onAgain && <button type="button" onClick={onAgain} className={`${quietButtonClass} text-muted!`}>{t('voice.again')}</button>}
          {/* Alone, Done stays where the main action always is. */}
          {!next && !onAgain && <div className="h-11 short-landscape:hidden" />}
        </div>
      </div>
    </div>
  );
}
