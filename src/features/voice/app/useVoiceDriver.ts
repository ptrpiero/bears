/**
 * Drives the state machine of a sung screen (`logic/flow.ts`, `logic/warmUp.ts`): reads the clock on a short tick, plays the
 * sound of each Listen, and opens and closes the microphone (`useVoiceScreen` owns it, and closes it on leaving).
 *
 * - The microphone opens only inside a tap (`ask`) and closes on a pause and at the ending. The machine moves once it is
 *   granted; until then, and when it is refused, `problem` says so.
 * - React sees a change of place or of `detail`. What changes with every frame goes to `onStep`, for the display's refs.
 * - The background, a microphone that stops, and a call or another app that takes the audio while the page stays visible all
 *   pause it, and so does a sound that cannot play. Such a call shows at once on the playback, and as missing frames on the
 *   microphone, which reports a failure only seconds later. Nothing starts again by itself. A result stays as it is.
 * - The screen is kept awake from the start to a pause or the end, results included: they are read without a touch.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onPlaybackLost, unlockAudio, type ScheduleResult } from '../../../core/audio/engine';
import { useFrameHandler } from '../../../core/singing/app/useMicFrames';
import { frequencyToSample, type Sample } from '../../../core/singing/logic/attempt';
import { micMessage, type MicMessageKey } from '../../../core/singing/logic/mic';
import { deafFor, LOST_MS, TICK_MS } from '../logic/clock';
import { useGuide } from './useGuide';
import type { VoiceMic } from './useVoiceScreen';
import { useWakeLock } from './useWakeLock';

/** What the driver tells a machine by itself. */
export type DriverEvent =
  /** The sound of Listen is scheduled and ends at `until`. */
  | { type: 'sounding'; until: number }
  | { type: 'tick'; now: number }
  | { type: 'frame'; sample: Sample }
  | { type: 'pause' };

/** What the player is waiting for: the machine to be started, itself, a tap on a result, Resume, or nothing more. */
export type Stage = 'ready' | 'running' | 'result' | 'paused' | 'over';

/** Why it cannot go on now. */
export type Problem =
  /** The permission is being asked. */
  | { kind: 'requesting'; message: MicMessageKey }
  /** No microphone. `canRetry`: asking again may help. */
  | { kind: 'mic'; message: MicMessageKey; canRetry: boolean }
  /** The sound could not play, which paused it. */
  | { kind: 'sound' };

/** A machine and the screen it runs for. `Tap`: the events of its own, sent by the player's taps with the time added. */
export interface Machine<State, Tap> {
  /** The state after an event, or the same object when nothing changed. */
  step: (state: State, event: DriverEvent | (Tap & { now: number })) => State;
  stage: (state: State) => Stage;
  /** Where it is: another place cuts the sound of the one before. */
  place: (state: State) => string;
  /** What else React has to show again. */
  detail?: (state: State) => string;
  /** Goes on without the microphone. */
  withoutMic?: (state: State) => boolean;
  /** Whether the place is a Listen. */
  listens: (state: State) => boolean;
  /** Plays what a Listen asks for. */
  play: (state: State) => Promise<ScheduleResult>;
  /** After every change, frames included: draws what moves. */
  onStep: (state: State) => void;
  /** It is over. */
  onOver: (state: State) => void;
}

export interface VoiceDriver<State, Tap> {
  state: State;
  problem: Problem | null;
  /** Sends a tap that needs no microphone, and gives the state after it. */
  send: (tap: Tap) => State;
  /** Sends a tap now, or as soon as the microphone is granted. */
  ask: (tap: Tap) => void;
  /** Sends a tap that goes on without the microphone. A permission that comes later opens nothing. */
  goWithoutMic: (tap: Tap) => void;
  pause: () => void;
  /** The tap that waits for the microphone, or did not get it. */
  waiting: Tap | null;
}

/** `asked`: the tap that opened the screen, which has asked for the microphone already. */
export function useVoiceDriver<State, Tap extends { type: string }>(
  { mic, registerFrameHandler }: VoiceMic,
  initial: () => State,
  machine: Machine<State, Tap>,
  asked: Tap | null = null,
): VoiceDriver<State, Tap> {
  const { status: micStatus, start: startMic, stop: stopMic } = mic;
  const [state, setState] = useState(initial);
  const [audioError, setAudioError] = useState(false);
  const [waiting, setWaiting] = useState(asked);
  /** The state between renders: the frames of a turn are only here. */
  const live = useRef(state);
  /** For how long the microphone has given no frame (ms), while the clock runs; null until its first one. */
  const deaf = useRef<number | null>(null);
  const latest = useRef(machine);
  useLayoutEffect(() => {
    latest.current = machine;
  });

  const { listen, silence } = useGuide();
  const dispatch = useCallback((event: DriverEvent | (Tap & { now: number })) => {
    /** Applies one event, and tells whether a Listen began. */
    const apply = (next: typeof event): boolean => {
      const { step, stage, place, detail, listens, onStep, onOver } = latest.current;
      const before = live.current;
      const after = step(before, next);
      if (after === before) return false;
      live.current = after;
      const moved = place(after) !== place(before);
      if (moved || detail?.(after) !== detail?.(before)) setState(after);
      onStep(after);
      if (!moved) return false;
      setWaiting(null);
      silence();
      const now = stage(after);
      if (now === 'paused' || now === 'over') stopMic();
      if (now === 'over') onOver(after);
      return now === 'running' && listens(after);
    };
    if (!apply(event)) return;
    listen(
      () => latest.current.play(live.current),
      (until) => apply({ type: 'sounding', until }),
      () => {
        setAudioError(true);
        apply({ type: 'pause' });
      },
    );
  }, [listen, silence, stopMic]);
  const send = useCallback((tap: Tap) => {
    dispatch({ ...tap, now: performance.now() });
    return live.current;
  }, [dispatch]);
  const pause = useCallback(() => dispatch({ type: 'pause' }), [dispatch]);

  const stage = machine.stage(state);
  const running = stage === 'running';
  useWakeLock(running || stage === 'result');
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (deaf.current !== null) deaf.current = deafFor(deaf.current, now - last);
      last = now;
      if (deaf.current !== null && deaf.current >= LOST_MS) pause();
      else dispatch({ type: 'tick', now });
    }, TICK_MS);
    const forget = onPlaybackLost(pause);
    // Without the microphone, nothing else notices the background.
    const onHidden = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.clearInterval(timer);
      forget();
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [running, dispatch, pause]);
  useFrameHandler(registerFrameHandler, (pitch, time) => {
    deaf.current = 0;
    dispatch({ type: 'frame', sample: frequencyToSample(time, pitch?.frequency ?? null) });
    dispatch({ type: 'tick', now: time });
  });

  // The microphone stopped by itself: whatever is sung now would not be heard.
  useEffect(() => {
    if (micStatus === 'listening') return;
    deaf.current = null;
    const { stage, withoutMic } = latest.current;
    if (stage(live.current) === 'running' && !withoutMic?.(live.current)) pause();
  }, [micStatus, pause]);

  // The microphone is granted.
  useEffect(() => {
    if (micStatus === 'listening' && waiting) send(waiting);
  }, [micStatus, waiting, send]);

  function begin(): void {
    void unlockAudio();
    setAudioError(false);
  }
  function ask(tap: Tap): void {
    begin();
    if (micStatus === 'listening') {
      send(tap);
      return;
    }
    setWaiting(tap);
    void startMic();
  }

  function currentProblem(): Problem | null {
    if (running || stage === 'over') return null;
    // Before a start and on a result the microphone matters only once it is asked: what became of it before is past.
    const matters = waiting || stage === 'paused' || micStatus === 'unsupported';
    const message = matters && !machine.withoutMic?.(state) ? micMessage(micStatus) : null;
    if (message?.tone === 'info') return { kind: 'requesting', message: message.key };
    if (message) return { kind: 'mic', message: message.key, canRetry: micStatus !== 'unsupported' };
    return audioError ? { kind: 'sound' } : null;
  }

  return {
    state,
    problem: currentProblem(),
    send,
    ask,
    goWithoutMic(tap) {
      begin();
      stopMic();
      send(tap);
    },
    pause,
    waiting,
  };
}
