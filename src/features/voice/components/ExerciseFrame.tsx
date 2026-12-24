import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import type { Palette } from '../../../core/theme/logic/palettes';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { firstClick } from '../../../core/ui/components/firstClick';
import HelpToggle from '../../../core/ui/components/HelpToggle';
import { MicIcon, PlayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { cardClass, mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import { BreathIcon, PauseIcon } from '../../../core/ui/components/viewIcons';
import type { ExerciseFlow } from '../app/useExerciseFlow';
import { isRunning, TURNS } from '../logic/flow';

/** The icon leaves the room to the words on small phones. */
const mainIcon = 'shrink-0 text-[1.375rem] short-portrait:hidden short-landscape:max-[40rem]:hidden';

/** The band of each phase that has one: told apart from arm's length by colour, icon and word. */
const BANDS = {
  listen: { className: 'bg-accent text-accent-ink', icon: SpeakerIcon, word: 'voice.listen' },
  breathe: { className: 'bg-surface-2', icon: BreathIcon, word: 'voice.breathe' },
  sing: { className: 'bg-secondary text-secondary-ink', icon: MicIcon, word: 'voice.turn' },
  paused: { className: 'bg-surface-2', icon: PauseIcon, word: 'voice.paused' },
} as const;

/**
 * The frame of every Voice exercise: the top row, what to sing, the card with the band of the phase and the picture of the
 * notes, and the actions. The card has the same size in every phase, so the room for the actions is always kept. In short
 * landscape the card takes the right side.
 *
 * What does not depend on the exercise is all here: Pause while a turn runs, the Paused screen, the microphone's messages
 * with their ways on, and where the focus goes. The exercise gives the actions of Ready and of a result.
 */
export default function ExerciseFrame({ palette, title, task, help, run, marks = 'placement.voice.progress', action, onHome, chip, result, mainRef, offer = null, children, actions }: {
  palette: Palette;
  title: string;
  /** What to sing, in one line under the title. */
  task: string;
  /** Behind the "?": one or two sentences. */
  help: string;
  /** From `useExerciseFlow`. */
  run: ExerciseFlow<unknown>;
  /** What the marks of the turns are called: "Note 1 of 3". */
  marks?: 'placement.voice.progress' | 'voice.arpeggio.progress';
  /** The quiet way on in the top row during a turn and on its result (Skip, Next). */
  action: { label: string; onClick: () => void } | null;
  onHome: () => void;
  /** On Ready, in place of the band. */
  chip?: ReactNode;
  /** The sentence of the result, in place of the band. */
  result?: ReactNode;
  /** The main button of a result, for the focus. */
  mainRef: RefObject<HTMLButtonElement | null>;
  /** The level offered among the actions of Ready. Once it is answered its buttons are gone, and the title takes the focus. */
  offer?: number | string | null;
  /** The card under the band. */
  children: ReactNode;
  /** The buttons of Ready and of a result. */
  actions: ReactNode;
}) {
  const { t } = useI18n();
  const { flow: { phase, turn, tries }, problem } = run;
  /** After Higher the marks start again. */
  const n = (turn % TURNS) + 1;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const band = phase === 'ready' || phase === 'result' || phase === 'ending' ? null : BANDS[phase];
  const stopped = phase === 'paused' || problem !== null;
  const message = problem && (problem.kind === 'sound' ? t('exercise.audioError', { label: t('voice.resume') }) : t(problem.message));

  // The title takes the focus from a button that is gone; a stop and a result give it to the way on.
  const problemKind = problem?.kind;
  useEffect(() => {
    const wayOn = problemKind !== 'requesting' && (phase === 'result' || phase === 'paused' || problemKind !== undefined);
    (wayOn ? mainRef : titleRef).current?.focus();
  }, [phase, turn, tries, problemKind, mainRef, offer]);

  const main = (label: string, icon: ReactNode, onClick: () => void) => (
    <button ref={mainRef} type="button" onClick={firstClick(onClick)} aria-describedby={message ? 'voice-problem' : undefined} className={`${mainButtonClass} w-full px-3 short-portrait:flex-[1.3]`}>
      {icon} {label}
    </button>
  );
  const quiet = (label: string) => (
    <button type="button" onClick={firstClick(onHome)} className={`${quietButtonClass} leading-tight text-muted! short-portrait:min-h-15 short-portrait:flex-1`}>{label}</button>
  );

  function stopActions(): ReactNode {
    if (problem?.kind === 'requesting') return quiet(t('voice.back'));
    if (problem?.kind === 'mic') {
      if (!problem.canRetry) return main(t('voice.back'), null, onHome);
      return <>{main(t('sing.retry'), <MicIcon className={mainIcon} />, run.tryAgain)}{quiet(t('voice.back'))}</>;
    }
    return <>{main(t('voice.resume'), <PlayIcon className={mainIcon} />, run.start)}{quiet(t('voice.stop'))}</>;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-[minmax(0,5fr)_minmax(0,9fr)] short-landscape:grid-rows-[auto_1fr] short-landscape:gap-x-6 short-landscape:max-[40rem]:grid-cols-[13.5rem_minmax(0,1fr)] short-landscape:max-[40rem]:gap-x-4">
      <div>
        <ExerciseTopRow
          palette={palette}
          onHome={onHome}
          set={phase === 'ready' ? null : { question: n, total: TURNS, label: t(marks, { n, total: TURNS }) }}
          action={stopped ? null : action}
        />
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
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
            {band && <><band.icon className="text-2xl" />{t(band.word)}</>}
            {result}
          </p>
        </div>
        <div className={`relative flex-1 ${stopped ? 'opacity-35' : ''}`}>{children}</div>
      </section>
      <div className="mt-auto pb-[max(env(safe-area-inset-bottom),1.25rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:col-start-1">
        {/* Tall enough for the tallest actions, so the card never changes size: two rows, or on small phones a line over a button. */}
        <div className={`flex min-h-29.5 flex-col items-center justify-end gap-2.5 short-portrait:min-h-23 short-landscape:min-h-0 ${stopped ? 'short-portrait:flex-row-reverse short-portrait:items-end' : ''}`}>
          {stopped ? stopActions() : isRunning(phase) ? (
            <button type="button" onClick={firstClick(run.pause)} aria-label={t('voice.pause')} className="grid size-22 shrink-0 place-items-center rounded-full bg-brand text-[2rem] text-accent-ink shadow-main transition hover:brightness-105 active:scale-95 short-portrait:size-19 short-landscape:size-21">
              <PauseIcon />
            </button>
          ) : actions}
        </div>
      </div>
    </div>
  );
}
