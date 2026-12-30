import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import type { Palette } from '../../../core/theme/logic/palettes';
import { firstClick } from '../../../core/ui/components/firstClick';
import { MicIcon, PlayIcon } from '../../../core/ui/components/icons';
import { mainButtonClass } from '../../../core/ui/components/styles';
import type { ExerciseFlow } from '../app/useExerciseFlow';
import type { VoiceMic } from '../app/useVoiceScreen';
import type { VoiceStore } from '../app/useVoiceStore';
import { isRunning, TURNS } from '../logic/flow';
import type { ExerciseId } from '../logic/today';
import { BANDS } from './bands';
import LevelOffer, { type Offer } from './LevelOffer';
import VoiceFrame, { MainAction, PauseButton, QuietAction } from './VoiceFrame';

/** What `VoiceScreen` gives to every exercise. */
export interface ExerciseProps {
  mic: VoiceMic;
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The ending was reached: whether the voice was heard, and the turns landed. */
  onEnding: (heard: boolean, landed: readonly boolean[]) => void;
  onHome: () => void;
}

/**
 * The frame of every Voice exercise: the top row, what to sing, the card with the band of the phase and the picture of the
 * notes, and the actions. The card has the same size in every phase, so the room for the actions is always kept. In short
 * landscape the card takes the right side.
 *
 * What does not depend on the exercise is all here: Pause while a turn runs, the Paused screen, the microphone's messages
 * with their ways on, Start or the offer that takes its place, and where the focus goes. The exercise gives the actions of a
 * result.
 */
export default function ExerciseFrame({ palette, title, task, help, run, marks = 'placement.voice.progress', action, onHome, chip, result, mainRef, offer, children, actions }: {
  palette: Palette;
  title: string;
  /** What to sing, in one line under the title. */
  task: string;
  /** Behind the "?": one or two sentences. */
  help: string;
  /** From `useExerciseFlow`. */
  run: ExerciseFlow<unknown>;
  /** What the marks of the turns are called: "Note 1 of 3". */
  marks?: 'placement.voice.progress' | `voice.${Exclude<ExerciseId, 'hold'>}.progress`;
  /** The quiet way on in the top row during a turn and on its result (Skip, Next). */
  action: { label: string; onClick: () => void } | null;
  onHome: () => void;
  /** On Ready, in place of the band. */
  chip?: ReactNode;
  /** The sentence of the result, in place of the band. */
  result?: ReactNode;
  /** The main button of a result, for the focus. */
  mainRef: RefObject<HTMLButtonElement | null>;
  /** The next goal or level, in place of Start. Once it is answered its buttons are gone, and the title takes the focus. */
  offer: Offer | null;
  /** The card under the band. */
  children: ReactNode;
  /** The buttons of a result. */
  actions: ReactNode;
}) {
  const { t } = useI18n();
  const { flow: { phase, turn, tries }, problem } = run;
  /** After Higher the marks start again. */
  const n = (turn % TURNS) + 1;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const band = phase === 'ready' || phase === 'result' || phase === 'ending' ? null : BANDS[phase];
  const stopped = phase === 'paused' || problem !== null;

  const offering = offer !== null;
  // The title takes the focus from a button that is gone; a stop and a result give it to the way on.
  const problemKind = problem?.kind;
  useEffect(() => {
    const wayOn = problemKind !== 'requesting' && (phase === 'result' || phase === 'paused' || problemKind !== undefined);
    (wayOn ? mainRef : titleRef).current?.focus();
  }, [phase, turn, tries, problemKind, mainRef, offering]);

  const explained = problem !== null;
  const backToVoice = <QuietAction label={t('voice.back')} onClick={onHome} />;
  function stopActions(): ReactNode {
    if (problem?.kind === 'requesting') return backToVoice;
    if (problem?.kind === 'mic') {
      if (!problem.canRetry) return <MainAction ref={mainRef} label={t('voice.back')} onClick={onHome} explained={explained} />;
      return <><MainAction ref={mainRef} icon={MicIcon} label={t('sing.retry')} onClick={run.tryAgain} explained={explained} />{backToVoice}</>;
    }
    return (
      <>
        <MainAction ref={mainRef} icon={PlayIcon} label={t('voice.resume')} onClick={run.start} explained={explained} />
        <QuietAction label={t('voice.stop')} onClick={onHome} />
      </>
    );
  }

  const readyActions = offer ? <LevelOffer {...offer} /> : (
    <button type="button" onClick={firstClick(run.start)} className={`${mainButtonClass} w-full`}>
      <PlayIcon className="text-xl" /> {t('start.begin')}
    </button>
  );

  return (
    <VoiceFrame
      palette={palette}
      onHome={onHome}
      title={title}
      titleRef={titleRef}
      task={task}
      help={help}
      set={phase === 'ready' ? null : { question: n, total: TURNS, label: t(marks, { n, total: TURNS }) }}
      action={stopped ? null : action}
      band={band && { ...band, word: t(band.word) }}
      chip={chip}
      result={result}
      problem={problem}
      stopped={stopped}
      actions={stopped ? stopActions() : isRunning(phase) ? <PauseButton onClick={run.pause} /> : phase === 'ready' ? readyActions : actions}
    >
      {children}
    </VoiceFrame>
  );
}
