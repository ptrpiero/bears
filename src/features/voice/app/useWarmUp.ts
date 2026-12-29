/**
 * The warm-up (`logic/warmUp.ts`) on the shared driver, hands-free. The tap on Start that opens it has already asked for the
 * microphone (`useVoiceScreen`), and the clock starts with the answer. `withoutMic` goes on without it, for the rest of the warm-up.
 */
import { useMemo } from 'react';
import type { ScheduleResult } from '../../../core/audio/engine';
import type { NoteRange } from '../../../core/music/logic/voices';
import { cueOf, initialWarmUp, stepWarmUp, warmUpPlan, type Asked, type Cue, type Step, type WarmUp } from '../logic/warmUp';
import { shownSteps } from './shownSteps';
import type { VoiceMic } from './useVoiceScreen';
import { useVoiceDriver, type Problem, type Stage } from './useVoiceDriver';

export interface WarmUpHandlers {
  /** Plays the notes or the glide of a Listen. */
  play: (cue: Asked) => Promise<ScheduleResult>;
  /** After every change, frames included: draws what moves. */
  onStep: (state: WarmUp, cue: Cue) => void;
  /** It is over, to the last step or before. */
  onEnd: (state: WarmUp) => void;
}

export interface WarmUpRun {
  state: WarmUp;
  plan: readonly Step[];
  problem: Problem | null;
  /** Resume, or the microphone once more. */
  start: () => void;
  withoutMic: () => void;
  pause: () => void;
  /** The next step; from a pause, it starts at once. */
  skip: () => void;
  end: () => void;
}

type Tap = { type: 'start'; mic: boolean } | { type: 'skip' | 'end' };

const OPENING: Tap = { type: 'start', mic: true };

const STAGES: Readonly<Record<WarmUp['phase'], Stage>> = { waiting: 'ready', running: 'running', paused: 'paused', ended: 'over' };

export function useWarmUp(mic: VoiceMic, range: NoteRange, { play, onStep, onEnd }: WarmUpHandlers): WarmUpRun {
  const { low, high } = range;
  const plan = useMemo(() => warmUpPlan(shownSteps(), { low, high }), [low, high]);
  const { state, problem, send, ask, goWithoutMic, pause } = useVoiceDriver<WarmUp, Tap>(mic, () => initialWarmUp(plan), {
    step: (now, event) => stepWarmUp(plan, now, event),
    stage: ({ phase }) => STAGES[phase],
    place: ({ phase, step, cycle, cue }) => `${phase} ${step} ${cycle} ${cue}`,
    detail: ({ second, quiet }) => `${second} ${quiet}`,
    withoutMic: ({ mic }) => !mic,
    listens: (now) => cueOf(plan, now).kind === 'listen',
    play: (now) => play(cueOf(plan, now) as Asked),
    onStep: (now) => onStep(now, cueOf(plan, now)),
    onOver: onEnd,
  }, OPENING);
  const start = ({ mic }: WarmUp) => {
    const tap: Tap = { type: 'start', mic };
    if (mic) ask(tap);
    else goWithoutMic(tap);
  };

  return {
    state,
    plan,
    problem,
    start: () => start(state),
    withoutMic: () => goWithoutMic({ type: 'start', mic: false }),
    pause,
    skip() {
      const now = send({ type: 'skip' });
      if (now.phase === 'paused') start(now);
    },
    end: () => void send({ type: 'end' }),
  };
}
