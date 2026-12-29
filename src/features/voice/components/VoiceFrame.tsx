import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import type { Palette } from '../../../core/theme/logic/palettes';
import ExerciseTopRow, { type ExerciseTopRowProps } from '../../../core/ui/components/ExerciseTopRow';
import { firstClick } from '../../../core/ui/components/firstClick';
import HelpToggle from '../../../core/ui/components/HelpToggle';
import { MicIcon, SpeakerIcon, type IconProps } from '../../../core/ui/components/icons';
import { cardClass, mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import { PauseIcon } from '../../../core/ui/components/viewIcons';
import type { Problem } from '../app/useVoiceDriver';

/** The band of a phase: told apart from arm's length by colour, icon and word. */
export interface Band {
  className: string;
  icon: (props: IconProps) => ReactNode;
  word: string;
}

/**
 * The screen of everything sung in Voice: the top row, the title with what to do, the card with its band and its picture, and
 * the actions. The card has the same size in every phase, so the room for the actions is always kept. In short landscape the
 * card takes the right side.
 */
export default function VoiceFrame({ palette, onHome, title, titleRef, announced = false, task, help, set, marks, action, band, chip, result, problem, stopped, children, actions }: {
  palette: Palette;
  title: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  /** The title changes by itself, without taking the focus: it is announced. */
  announced?: boolean;
  /** What to do, in one line under the title. */
  task: string;
  /** Behind the "?": one or two sentences. */
  help: string;
  band: Band | null;
  /** In place of the band. */
  chip?: ReactNode;
  /** The sentence in place of the band. */
  result?: ReactNode;
  /** Said over the picture. */
  problem: Problem | null;
  /** Nothing runs: the picture steps back behind the ways on. */
  stopped: boolean;
  /** The card under the band. */
  children: ReactNode;
  actions: ReactNode;
} & Pick<ExerciseTopRowProps, 'onHome' | 'set' | 'marks' | 'action'>) {
  const { t } = useI18n();
  const message = problem && (problem.kind === 'sound' ? t('exercise.audioError', { label: t('voice.resume') }) : t(problem.message));
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-[minmax(0,5fr)_minmax(0,9fr)] short-landscape:grid-rows-[auto_1fr] short-landscape:gap-x-6 short-landscape:max-[40rem]:grid-cols-[13.5rem_minmax(0,1fr)] short-landscape:max-[40rem]:gap-x-4">
      <div>
        <ExerciseTopRow
          palette={palette}
          onHome={onHome}
          set={set}
          marks={marks}
          action={action}
        />
        <div className="flex items-center gap-2">
          <div aria-live={announced ? 'polite' : undefined} className="min-w-0 flex-1">
            <h2 ref={titleRef} tabIndex={-1} className="text-[1.75rem] leading-[1.1] font-extrabold tracking-tight outline-none short-portrait:text-[1.375rem] short-landscape:text-[1.375rem]">{title}</h2>
            <p className="text-[0.9375rem] leading-snug text-muted short-portrait:text-sm short-landscape:text-sm">{task}</p>
          </div>
          <HelpToggle text={help} />
        </div>
      </div>
      <section className={`${cardClass} relative my-2.5 flex max-h-128 min-h-52 flex-1 flex-col overflow-hidden short-portrait:my-1.5 short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:mt-1 short-landscape:mb-3 short-landscape:max-h-none`}>
        {/* Always there, so that a message put in it is announced. */}
        <div role="status" className="absolute inset-x-2.5 top-1/2 z-10 -translate-y-1/2">
          {message && (
            <p id="voice-problem" className="flex gap-3 rounded-button border border-line bg-surface p-4.5 leading-snug shadow-card">
              {problem?.kind === 'sound' ? <SpeakerIcon className="shrink-0 text-2xl text-muted" /> : <MicIcon className="shrink-0 text-2xl text-muted" />}
              {message}
            </p>
          )}
        </div>
        <div className={`flex h-16 shrink-0 items-center justify-center px-3.5 text-center text-[1.3125rem] leading-[1.15] font-extrabold short-portrait:h-13 short-portrait:text-lg short-landscape:h-13 short-landscape:text-lg ${band?.className ?? ''}`}>
          {/* Nothing may open over an exercise that is about to start. */}
          <div inert={problem?.kind === 'requesting'} className="contents">{chip}</div>
          <p role="status" className="flex items-center gap-2.5">
            {band && <><band.icon className="text-2xl" />{band.word}</>}
            {result}
          </p>
        </div>
        <div className={`relative flex-1 ${stopped ? 'opacity-35' : ''}`}>{children}</div>
      </section>
      <div className="mt-auto pb-[max(env(safe-area-inset-bottom),1.25rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:col-start-1">
        {/* Tall enough for the tallest actions, so the card never changes size: two rows, or on small phones a line over a button. */}
        <div className={`flex min-h-29.5 flex-col items-center justify-end gap-2.5 short-portrait:min-h-23 short-landscape:min-h-0 ${stopped ? 'short-portrait:flex-row-reverse short-portrait:items-end' : ''}`}>
          {actions}
        </div>
      </div>
    </div>
  );
}

/** The way on from a stop. `icon` leaves the room to the words on small phones and on phones turned sideways, which keep them on one line. */
export function MainAction({ ref, icon: Icon, label, onClick, explained }: {
  ref: RefObject<HTMLButtonElement | null>;
  icon?: (props: IconProps) => ReactNode;
  label: string;
  onClick: () => void;
  /** The frame shows a problem: it is read with the button. */
  explained: boolean;
}) {
  return (
    <button ref={ref} type="button" onClick={firstClick(onClick)} aria-describedby={explained ? 'voice-problem' : undefined} className={`${mainButtonClass} w-full px-3 short-portrait:flex-[1.3] short-landscape:max-[48rem]:px-2 short-landscape:max-[48rem]:text-base`}>
      {Icon && <Icon className="shrink-0 text-[1.375rem] short-portrait:hidden short-landscape:hidden" />} {label}
    </button>
  );
}

/** Beside or under the main one. */
export function QuietAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={firstClick(onClick)} className={`${quietButtonClass} leading-tight text-muted! short-portrait:min-h-15 short-portrait:flex-1 short-portrait:px-0`}>{label}</button>
  );
}

export function PauseButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={firstClick(onClick)} aria-label={t('voice.pause')} className="grid size-22 shrink-0 place-items-center rounded-full bg-brand text-[2rem] text-accent-ink shadow-main transition hover:brightness-105 active:scale-95 short-portrait:size-19 short-landscape:size-21">
      <PauseIcon />
    </button>
  );
}
