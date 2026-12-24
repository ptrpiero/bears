/**
 * Runs the warm-up (`logic/warmUp.ts`) hands-free: reads the clock on a short tick, plays the notes of each Listen and owns
 * the microphone.
 *
 * - It opens in the tap on Start: the microphone is asked at once, and the clock starts with the answer. `withoutMic` goes on
 *   without it, for the rest of the warm-up.
 * - A pause, the background, a lost microphone or a sound that cannot play stop the clock and close the microphone. Nothing
 *   starts again by itself.
 * - React sees the seconds, not the frames: those go to `onStep`, for the display's refs.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { unlockAudio, type ScheduleResult } from '../../../core/audio/engine';
import type { NoteRange } from '../../../core/music/logic/voices';
import { useFrameHandler, useMicFrames } from '../../../core/singing/app/useMicFrames';
import { frequencyToSample } from '../../../core/singing/logic/attempt';
import { micMessage } from '../../../core/singing/logic/mic';
import { cueOf, initialWarmUp, stepWarmUp, warmUpPlan, type Cue, type Step, type TimedNote, type WarmUp, type WarmUpEvent } from '../logic/warmUp';
import { TICK_MS, type Problem } from './useExerciseFlow';
import { useGuide } from './useGuide';
import { useWakeLock } from './useWakeLock';

export interface WarmUpHandlers {
  /** Plays the notes of a Listen. */
  play: (notes: readonly TimedNote[]) => Promise<ScheduleResult>;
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

/** What React has to show again. */
const SHOWN = ['phase', 'step', 'round', 'cue', 'second', 'quiet'] as const satisfies readonly (keyof WarmUp)[];

export function useWarmUp(range: NoteRange, handlers: WarmUpHandlers): WarmUpRun {
  const { mic, registerFrameHandler } = useMicFrames();
  const { status: micStatus, start: startMic, stop: stopMic } = mic;
  const { low, high } = range;
  const plan = useMemo(() => warmUpPlan({ low, high }), [low, high]);
  const [state, setState] = useState<WarmUp>(() => initialWarmUp(plan));
  const [audioError, setAudioError] = useState(false);
  /** The state between renders: the frames of a turn are only here. */
  const live = useRef(state);
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });

  const { listen, silence } = useGuide();
  const send = useCallback((event: WarmUpEvent) => {
    /** Applies one event, and tells whether a Listen began. */
    const apply = (next: WarmUpEvent): boolean => {
      const before = live.current;
      const after = stepWarmUp(plan, before, next);
      if (after === before) return false;
      live.current = after;
      if (SHOWN.some((key) => after[key] !== before[key])) setState(after);
      const cue = cueOf(plan, after);
      latest.current.onStep(after, cue);
      const moved = after.phase !== before.phase || after.since !== before.since;
      if (moved) silence();
      if (after.phase !== 'running' && moved) stopMic();
      if (after.phase === 'ended' && moved) latest.current.onEnd(after);
      return moved && after.phase === 'running' && cue.kind === 'listen';
    };
    if (!apply(event)) return;
    const cue = cueOf(plan, live.current);
    if (cue.kind !== 'listen') return;
    listen(
      () => latest.current.play(cue.notes),
      (until) => apply({ type: 'sounding', until }),
      () => {
        setAudioError(true);
        apply({ type: 'pause' });
      },
    );
  }, [plan, listen, silence, stopMic]);

  const running = state.phase === 'running';
  useWakeLock(running);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => send({ type: 'tick', now: performance.now() }), TICK_MS);
    // Without the microphone, nothing else notices the background.
    const onHidden = () => { if (document.hidden) send({ type: 'pause' }); };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [running, send]);
  useFrameHandler(registerFrameHandler, (pitch, time) => {
    send({ type: 'frame', sample: frequencyToSample(time, pitch?.frequency ?? null) });
    send({ type: 'tick', now: time });
  });

  // The microphone stopped by itself.
  useEffect(() => {
    if (micStatus !== 'listening' && live.current.mic) send({ type: 'pause' });
  }, [micStatus, send]);

  const listenThenStart = useCallback(() => {
    void startMic().then((granted) => {
      if (granted) send({ type: 'start', now: performance.now(), mic: true });
    });
  }, [startMic, send]);
  // The screen opens inside the tap on Start.
  useEffect(listenThenStart, [listenThenStart]);

  function start(withMic: boolean): void {
    void unlockAudio();
    setAudioError(false);
    if (withMic) {
      listenThenStart();
      return;
    }
    // A permission that comes later opens nothing.
    stopMic();
    send({ type: 'start', now: performance.now(), mic: false });
  }

  function currentProblem(): Problem | null {
    if (state.phase !== 'waiting' && state.phase !== 'paused') return null;
    const message = state.mic ? micMessage(micStatus) : null;
    if (message?.tone === 'info') return { kind: 'requesting', message: message.key };
    if (message) return { kind: 'mic', message: message.key, canRetry: micStatus !== 'unsupported' };
    return audioError ? { kind: 'sound' } : null;
  }

  return {
    state,
    plan,
    problem: currentProblem(),
    start: () => start(live.current.mic),
    withoutMic: () => start(false),
    pause: () => send({ type: 'pause' }),
    skip: () => {
      send({ type: 'skip', now: performance.now() });
      if (live.current.phase === 'paused') start(live.current.mic);
    },
    end: () => send({ type: 'end' }),
  };
}
