/** The flow of a Voice exercise (`logic/flow.ts`) on the shared driver: what its taps do. Hold a note and Arpeggios run on it. */
import type { ScheduleResult } from '../../../core/audio/engine';
import { initialFlow, isLastTurn, step, type Flow, type Phase, type TurnRules } from '../logic/flow';
import type { VoiceMic } from './useVoiceScreen';
import { useVoiceDriver, type Problem, type Stage } from './useVoiceDriver';

export interface Exercise<V> {
  rules: TurnRules<V>;
  /** Plays what the turn asks for. */
  play: (flow: Flow<V>) => Promise<ScheduleResult>;
  /** After every change, frames included: draws what moves. */
  onStep: (flow: Flow<V>) => void;
  /** The ending is reached. */
  onEnding: (flow: Flow<V>) => void;
}

export interface ExerciseFlow<V> {
  flow: Flow<V>;
  problem: Problem | null;
  /** Start, or Resume, in its tap. */
  start: () => void;
  pause: () => void;
  /** After a microphone `problem`: once more what was asked. */
  tryAgain: () => void;
  /** Try again, or Again after a landed turn. */
  retry: () => void;
  /** Next, or Skip. */
  next: () => void;
  /** From the last result, as many turns again. */
  more: () => void;
  /** From the ending back to Ready. */
  again: () => void;
}

type Tap = { type: 'start' | 'retry' | 'next' | 'more' | 'again' };

const STAGES: Readonly<Record<Phase, Stage>> = {
  ready: 'ready', listen: 'running', breathe: 'running', sing: 'running', result: 'result', paused: 'paused', ending: 'over',
};

export function useExerciseFlow<V>(mic: VoiceMic, { rules, play, onStep, onEnding }: Exercise<V>): ExerciseFlow<V> {
  const { state: flow, problem, send, ask, pause, waiting } = useVoiceDriver<Flow<V>, Tap>(mic, initialFlow, {
    step: (state, event) => step(state, event, rules),
    stage: ({ phase }) => STAGES[phase],
    place: ({ phase, turn, tries }) => `${phase} ${turn} ${tries}`,
    listens: ({ phase }) => phase === 'listen',
    play,
    onStep,
    onOver: onEnding,
  });
  return {
    flow,
    problem,
    start: () => ask({ type: 'start' }),
    pause,
    tryAgain: () => ask(waiting ?? { type: 'start' }),
    retry: () => ask({ type: 'retry' }),
    // The ending needs no microphone.
    next: () => (isLastTurn(flow) ? void send({ type: 'next' }) : ask({ type: 'next' })),
    more: () => ask({ type: 'more' }),
    again: () => void send({ type: 'again' }),
  };
}
