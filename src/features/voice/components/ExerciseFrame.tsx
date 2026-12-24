import type { ReactNode, Ref } from 'react';
import { useI18n } from '../../../core/i18n';
import type { Palette } from '../../../core/theme/logic/palettes';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import HelpToggle from '../../../core/ui/components/HelpToggle';
import { MicIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { cardClass } from '../../../core/ui/components/styles';
import { BreathIcon } from '../../../core/ui/components/viewIcons';
import { TURNS, type Phase } from '../logic/flow';

/** The band of each phase that has one: told apart from arm's length by colour, icon and word. */
const BANDS = {
  listen: { className: 'bg-accent text-accent-ink', icon: SpeakerIcon, word: 'voice.listen' },
  breathe: { className: 'bg-surface-2', icon: BreathIcon, word: 'voice.breathe' },
  sing: { className: 'bg-secondary text-secondary-ink', icon: MicIcon, word: 'voice.turn' },
} as const;

/**
 * The frame of every Voice exercise: the top row, what to sing, the card with the band of the phase and the picture of the
 * notes, and the actions. The card has the same size in every phase, so the room for the actions is always kept. In short
 * landscape the card takes the right side.
 */
export default function ExerciseFrame({ palette, title, titleRef, task, help, phase, turn, marks = 'placement.voice.progress', action, onHome, chip, result, children, actions }: {
  palette: Palette;
  title: string;
  titleRef: Ref<HTMLHeadingElement>;
  /** What to sing, in one line under the title. */
  task: string;
  /** Behind the "?": one or two sentences. */
  help: string;
  phase: Phase;
  /** The turn on screen, from 0. */
  turn: number;
  /** What the marks of the turns are called: "Note 1 of 3". */
  marks?: 'placement.voice.progress' | 'voice.arpeggio.progress';
  /** The quiet way on in the top row (Skip, Next). */
  action: { label: string; onClick: () => void } | null;
  onHome: () => void;
  /** On Ready, in place of the band. */
  chip?: ReactNode;
  /** The sentence of the result, in place of the band. */
  result?: ReactNode;
  /** The card under the band. */
  children: ReactNode;
  actions: ReactNode;
}) {
  const { t } = useI18n();
  /** After Higher the marks start again. */
  const n = (turn % TURNS) + 1;
  const band = phase === 'listen' || phase === 'breathe' || phase === 'sing' ? BANDS[phase] : null;
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-[minmax(0,5fr)_minmax(0,9fr)] short-landscape:grid-rows-[auto_1fr] short-landscape:gap-x-6 short-landscape:max-[40rem]:grid-cols-[13.5rem_minmax(0,1fr)] short-landscape:max-[40rem]:gap-x-4">
      <div>
        <ExerciseTopRow
          palette={palette}
          onHome={onHome}
          set={phase === 'ready' ? null : { question: n, total: TURNS, label: t(marks, { n, total: TURNS }) }}
          action={action}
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
        <div className={`flex h-16 shrink-0 items-center justify-center px-3.5 text-center text-[1.3125rem] leading-[1.15] font-extrabold short-portrait:h-13 short-portrait:text-lg short-landscape:h-13 short-landscape:text-lg ${band?.className ?? ''}`}>
          {chip}
          <p role="status" className="flex items-center gap-2.5">
            {band && <><band.icon className="text-2xl" />{t(band.word)}</>}
            {result}
          </p>
        </div>
        <div className="relative flex-1">{children}</div>
      </section>
      <div className="mt-auto pb-[max(env(safe-area-inset-bottom),1.25rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:col-start-1">
        {/* Tall enough for a line over a button, and for the round one (5.5rem): the card never changes size. */}
        <div className="flex min-h-23 flex-col items-center justify-end gap-2.5 short-landscape:min-h-0">{actions}</div>
      </div>
    </div>
  );
}
