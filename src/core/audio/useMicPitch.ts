import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MicStatus } from '../singing/logic/mic';
import { audioIsHidden, getAudioContextCtor, resumeWithin, setAudioSession, watchContext } from '../../shared/audio/context';
import { ANALYSIS_BUFFER_SIZE, detectPitch, rms, type PitchResult } from '../../shared/audio/pitch';

/**
 * Receives every analysis frame: the detected pitch (null when there is no voice), the time
 * (`performance.now()`) and the volume (RMS).
 */
export type FrameHandler = (pitch: PitchResult | null, time: number, level: number) => void;

/** Interval between two analyses (ms). */
const FRAME_INTERVAL_MS = 50;
/** Estimates less reliable than this are discarded. */
const MIN_CLARITY = 0.85;

interface MicResources {
  context: AudioContext;
  abort: AbortController;
  dispose?: () => void;
}

function micContextCtor(): typeof AudioContext | null {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
    ? getAudioContextCtor()
    : null;
}

export function isMicSupported(): boolean {
  return micContextCtor() !== null;
}

/**
 * Listens to the microphone and calls `onFrame` about 20 times a second with the detected pitch
 * (or null when there is no voice) and the volume (RMS). `start` must be called from a user gesture.
 * The microphone turns off on unmount and when the page goes to the background.
 */
export function useMicPitch(onFrame: FrameHandler): {
  status: MicStatus;
  /** Starts listening; true if the microphone is on. */
  start: () => Promise<boolean>;
  stop: () => void;
} {
  const [Ctor] = useState(micContextCtor);
  const [status, setStatus] = useState<MicStatus>(Ctor ? 'idle' : 'unsupported');
  const resources = useRef<MicResources | null>(null);
  /** The start in progress, shared by concurrent calls so they never open two streams. */
  const pending = useRef<Promise<boolean> | null>(null);
  const callback = useRef(onFrame);

  useLayoutEffect(() => {
    callback.current = onFrame;
  });

  const release = useCallback((): void => {
    pending.current = null;
    const current = resources.current;
    if (!current) return;
    resources.current = null;
    current.abort.abort();
    current.dispose?.();
    void current.context.close().catch(() => undefined);
    setAudioSession('playback');
  }, []);

  const stop = useCallback((): void => {
    release();
    setStatus((s) => (s === 'listening' || s === 'requesting' ? 'idle' : s));
  }, [release]);

  const open = useCallback(async (Context: typeof AudioContext): Promise<boolean> => {
    setStatus('requesting');
    let current: MicResources | undefined;
    try {
      setAudioSession('play-and-record');
      // Open the context within the gesture, before the permission prompt (Safari).
      const context = new Context();
      const abort = new AbortController();
      current = { context, abort };
      resources.current = current;
      void resumeWithin(context, undefined, abort.signal);
      const stream = await navigator.mediaDevices.getUserMedia({
        // The phone's voice processing alters the pitch and fades held notes.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const tracks = stream.getTracks();
      const stopTracks = (): void => { for (const track of tracks) track.stop(); };
      if (abort.signal.aborted) {
        // Permission arrived after stop, background or unmount. Only the tracks are still ours.
        stopTracks();
        return false;
      }
      current.dispose = stopTracks;
      if (audioIsHidden()) {
        stop();
        return false;
      }

      const analyser = context.createAnalyser();
      analyser.fftSize = ANALYSIS_BUFFER_SIZE;
      analyser.smoothingTimeConstant = 0;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      const sampleRate = context.sampleRate;
      const timer = window.setInterval(() => {
        if (context.state !== 'running') return;
        analyser.getFloatTimeDomainData(buffer);
        const pitch = detectPitch(buffer, sampleRate);
        callback.current(pitch && pitch.clarity >= MIN_CLARITY ? pitch : null, performance.now(), rms(buffer));
      }, FRAME_INTERVAL_MS);

      const fail = (): void => {
        if (resources.current !== current) return;
        release();
        setStatus('error');
      };
      const unwatch = watchContext(context, fail);
      for (const track of tracks) track.addEventListener('ended', fail);
      current.dispose = () => {
        unwatch();
        window.clearInterval(timer);
        for (const track of tracks) track.removeEventListener('ended', fail);
        stopTracks();
        source.disconnect();
      };
      setStatus('listening');
      return true;
    } catch (error) {
      if (current?.abort.signal.aborted) return false;
      if (current) release();
      else setAudioSession('playback');
      const name = error instanceof DOMException ? error.name : '';
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
      return false;
    }
  }, [release, stop]);

  const start = useCallback((): Promise<boolean> => {
    if (!Ctor || audioIsHidden()) return Promise.resolve(false);
    if (pending.current) return pending.current;
    if (resources.current) return Promise.resolve(true);
    const attempt = open(Ctor).finally(() => {
      if (pending.current === attempt) pending.current = null;
    });
    pending.current = attempt;
    return attempt;
  }, [Ctor, open]);

  useEffect(() => {
    const onHidden = (): void => {
      if (audioIsHidden()) stop();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      release();
    };
  }, [stop, release]);

  return { status, start, stop };
}
