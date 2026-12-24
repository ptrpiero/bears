/**
 * Drives the flow of a Voice exercise (`logic/flow.ts`): reads the clock on a short tick, plays the notes of each turn, and
 * owns the microphone. Every singing screen of Voice runs on it.
 *
 * - The microphone opens only inside a tap (`start`, or a new turn after it stopped by itself) and closes at the ending, on
 *   leaving, and when the flow is broken off. The flow starts once it is granted.
 * - React sees a change of phase, turn or try. What changes with every frame goes to `onStep`, for the display's refs.
 * - A microphone that stops during a turn (the app in the background) or a sound that cannot play goes back to Ready, on
 *   the same turn.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { stopAll, unlockAudio, type ScheduleResult } from '../../../core/audio/engine';
import { useFrameHandler, useMicFrames } from '../../../core/singing/app/useMicFrames';
import { frequencyToSample } from '../../../core/singing/logic/attempt';
import type { MicStatus } from '../../../core/singing/logic/mic';
import { initialFlow, isLastTurn, step, type Flow, type FlowEvent, type Phase, type TurnRules } from '../logic/flow';

const TICK_MS = 50;

/** The phases that go on by themselves. */
export const isRunning = (phase: Phase): boolean => phase === 'listen' || phase === 'breathe' || phase === 'sing';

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
  micStatus: MicStatus;
  /** The last sound could not play. */
  audioError: boolean;
  /** From Ready, in its tap. */
  start: () => void;
  /** Try again, or Again after a landed turn. */
  retry: () => void;
  /** Next, or Skip. */
  next: () => void;
  /** From the last result, as many turns again. */
  more: () => void;
  /** From the ending back to Ready. */
  again: () => void;
}

export function useExerciseFlow<V>(exercise: Exercise<V>): ExerciseFlow<V> {
  const { mic, registerFrameHandler } = useMicFrames();
  const { status: micStatus, start: startMic, stop: stopMic } = mic;
  const [flow, setFlow] = useState<Flow<V>>(initialFlow);
  const [audioError, setAudioError] = useState(false);
  /** The state between renders: the frames of a turn are only here. */
  const live = useRef(flow);
  /** The sound being played: an answer that comes for an older one is dropped. */
  const sound = useRef(0);
  const latest = useRef(exercise);
  useLayoutEffect(() => {
    latest.current = exercise;
  });

  const silence = useCallback(() => {
    sound.current++;
    stopAll();
  }, []);

  const send = useCallback((event: FlowEvent) => {
    /** Applies one event, and tells whether a turn began. */
    const apply = (next: FlowEvent): boolean => {
      const before = live.current;
      const after = step(before, next, latest.current.rules);
      if (after === before) return false;
      live.current = after;
      const moved = after.phase !== before.phase || after.turn !== before.turn || after.tries !== before.tries;
      if (moved) setFlow(after);
      latest.current.onStep(after);
      if (moved && (after.phase === 'ending' || after.phase === 'ready')) {
        silence();
        stopMic();
        if (after.phase === 'ending') latest.current.onEnding(after);
      }
      return moved && after.phase === 'listen';
    };
    if (!apply(event)) return;
    silence();
    const playing = sound.current;
    latest.current.play(live.current).then(
      ({ startsInMs, total }) => {
        if (playing === sound.current) apply({ type: 'sounding', until: performance.now() + startsInMs + total * 1000 });
      },
      () => {
        if (playing !== sound.current) return;
        setAudioError(true);
        apply({ type: 'break' });
      },
    );
  }, [silence, stopMic]);

  const running = isRunning(flow.phase);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => send({ type: 'tick', now: performance.now() }), TICK_MS);
    return () => window.clearInterval(timer);
  }, [running, send]);
  useFrameHandler(registerFrameHandler, (pitch, time) => {
    send({ type: 'frame', sample: frequencyToSample(time, pitch?.frequency ?? null) });
    send({ type: 'tick', now: time });
  });

  // The microphone stopped by itself: whatever is sung now would not be heard.
  useEffect(() => {
    if (micStatus !== 'listening' && isRunning(live.current.phase)) send({ type: 'break' });
  }, [micStatus, send]);
  useEffect(() => silence, [silence]);

  /** Runs `event` now, or as soon as the microphone is granted. */
  function withMic(event: 'start' | 'retry' | 'next' | 'more'): void {
    void unlockAudio();
    setAudioError(false);
    const go = () => send({ type: event, now: performance.now() });
    if (micStatus === 'listening') go();
    else void startMic().then((granted) => { if (granted) go(); });
  }

  return {
    flow,
    micStatus,
    audioError,
    start: () => withMic('start'),
    retry: () => withMic('retry'),
    // The ending needs no microphone.
    next: () => (isLastTurn(flow) ? send({ type: 'next', now: performance.now() }) : withMic('next')),
    more: () => withMic('more'),
    again: () => send({ type: 'again' }),
  };
}
