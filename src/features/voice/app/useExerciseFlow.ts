/**
 * Drives the flow of a Voice exercise (`logic/flow.ts`): reads the clock on a short tick, plays the notes of each turn, and
 * owns the microphone. Every singing screen of Voice runs on it.
 *
 * - The microphone opens only inside a tap (Start, Resume, or a new turn after it stopped by itself) and closes on a pause,
 *   at the ending and on leaving. The flow moves once it is granted; until then, and when it is refused, `problem` says so.
 * - React sees a change of phase, turn or try. What changes with every frame goes to `onStep`, for the display's refs.
 * - A microphone that stops during a turn (the app in the background, a call) or a sound that cannot play pauses it.
 *   Nothing starts again by itself. A result stays as it is.
 * - The screen is kept awake while a turn runs.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { stopAll, unlockAudio, type ScheduleResult } from '../../../core/audio/engine';
import { useFrameHandler, useMicFrames } from '../../../core/singing/app/useMicFrames';
import { frequencyToSample } from '../../../core/singing/logic/attempt';
import { micMessage, type MicMessageKey } from '../../../core/singing/logic/mic';
import { initialFlow, isLastTurn, isRunning, step, type Flow, type FlowEvent, type TurnRules } from '../logic/flow';
import { useWakeLock } from './useWakeLock';

const TICK_MS = 50;

/** The taps that need the microphone. */
type MicTap = 'start' | 'retry' | 'next' | 'more';

/** Why the flow cannot go on now. */
export type Problem =
  /** The permission is being asked. */
  | { kind: 'requesting'; message: MicMessageKey }
  /** No microphone. `canRetry`: asking again may help. */
  | { kind: 'mic'; message: MicMessageKey; canRetry: boolean }
  /** The sound could not play, which paused the turn. */
  | { kind: 'sound' };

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

export function useExerciseFlow<V>(exercise: Exercise<V>): ExerciseFlow<V> {
  const { mic, registerFrameHandler } = useMicFrames();
  const { status: micStatus, start: startMic, stop: stopMic } = mic;
  const [flow, setFlow] = useState<Flow<V>>(initialFlow);
  const [audioError, setAudioError] = useState(false);
  /** The tap that waits for the microphone, or did not get it. */
  const [waiting, setWaiting] = useState<MicTap | null>(null);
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
      if (moved && (after.phase === 'ending' || after.phase === 'paused')) {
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
        apply({ type: 'pause' });
      },
    );
  }, [silence, stopMic]);

  const running = isRunning(flow.phase);
  useWakeLock(running);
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
    if (micStatus !== 'listening' && isRunning(live.current.phase)) send({ type: 'pause' });
  }, [micStatus, send]);
  useEffect(() => silence, [silence]);

  /** Runs `event` now, or as soon as the microphone is granted. */
  function withMic(event: MicTap): void {
    void unlockAudio();
    setAudioError(false);
    setWaiting(event);
    const go = () => {
      setWaiting(null);
      send({ type: event, now: performance.now() });
    };
    if (micStatus === 'listening') go();
    else void startMic().then((granted) => { if (granted) go(); });
  }

  /** A microphone lost while a result is on screen matters only once it is needed again. */
  function currentProblem(): Problem | null {
    if (running || flow.phase === 'ending') return null;
    const mic = flow.phase === 'result' && !waiting ? null : micMessage(micStatus);
    if (mic?.tone === 'info') return { kind: 'requesting', message: mic.key };
    if (mic) return { kind: 'mic', message: mic.key, canRetry: micStatus !== 'unsupported' };
    return audioError ? { kind: 'sound' } : null;
  }

  return {
    flow,
    problem: currentProblem(),
    start: () => withMic('start'),
    pause: () => send({ type: 'pause' }),
    tryAgain: () => withMic(waiting ?? 'start'),
    retry: () => withMic('retry'),
    // The ending needs no microphone.
    next: () => (isLastTurn(flow) ? send({ type: 'next', now: performance.now() }) : withMic('next')),
    more: () => withMic('more'),
    again: () => send({ type: 'again' }),
  };
}
