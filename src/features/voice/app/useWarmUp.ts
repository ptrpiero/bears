/**
 * The warm-up (`logic/warmUp.ts`) on the shared driver, hands-free. It opens in the tap on Start: the microphone is asked at
 * once, and the clock starts with the answer. `withoutMic` goes on without it, for the rest of the warm-up.
 */
import { useEffect, useMemo, useRef } from 'react';
import type { ScheduleResult } from '../../../core/audio/engine';
import type { NoteRange } from '../../../core/music/logic/voices';
import { cueOf, initialWarmUp, stepWarmUp, warmUpPlan, type Asked, type Cue, type Step, type WarmUp } from '../logic/warmUp';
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

const STAGES: Readonly<Record<WarmUp['phase'], Stage>> = { waiting: 'ready', running: 'running', paused: 'paused', ended: 'over' };

export function useWarmUp(range: NoteRange, { play, onStep, onEnd }: WarmUpHandlers): WarmUpRun {
  const { low, high } = range;
  const plan = useMemo(() => warmUpPlan({ low, high }), [low, high]);
  const { state, problem, send, ask, goWithoutMic, pause } = useVoiceDriver<WarmUp, Tap>(() => initialWarmUp(plan), {
    step: (now, event) => stepWarmUp(plan, now, event),
    stage: ({ phase }) => STAGES[phase],
    place: ({ phase, step, round, cue }) => `${phase} ${step} ${round} ${cue}`,
    detail: ({ second, quiet }) => `${second} ${quiet}`,
    withoutMic: ({ mic }) => !mic,
    listens: (now) => cueOf(plan, now).kind === 'listen',
    play: (now) => play(cueOf(plan, now) as Asked),
    onStep: (now) => onStep(now, cueOf(plan, now)),
    onOver: onEnd,
  });
  const start = ({ mic }: WarmUp) => {
    const tap: Tap = { type: 'start', mic };
    if (mic) ask(tap);
    else goWithoutMic(tap);
  };

  // The screen opens inside the tap on Start.
  const open = useRef(() => ask({ type: 'start', mic: true }));
  useEffect(() => open.current(), []);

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
