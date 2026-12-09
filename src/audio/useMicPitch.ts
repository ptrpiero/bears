import { useCallback, useEffect, useRef, useState } from 'react';
import { ANALYSIS_BUFFER_SIZE, detectPitch, rms, type PitchResult } from './pitch';

export type MicStatus = 'idle' | 'requesting' | 'listening' | 'denied' | 'unsupported' | 'error';

/**
 * Receives every analysis frame: the detected pitch (null when there is no voice), the time
 * (`performance.now()`) and the volume (RMS).
 */
export type FrameHandler = (pitch: PitchResult | null, time: number, level: number) => void;

/** Interval between two analyses (ms). */
const FRAME_INTERVAL_MS = 50;
/** Estimates less reliable than this are discarded. */
const MIN_CLARITY = 0.85;

type AudioContextCtor = typeof AudioContext;

interface MicResources {
  stream: MediaStream;
  context: AudioContext;
  timer: number;
}

interface AudioSessionLike {
  type: string;
}

function getCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function isMicSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    getCtor() !== null
  );
}

/** iOS/Safari: recording and playing together needs "play-and-record". */
function setAudioSession(type: 'play-and-record' | 'playback'): void {
  try {
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (nav.audioSession) nav.audioSession.type = type;
  } catch {
    // not supported: nothing to do
  }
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
  const [status, setStatus] = useState<MicStatus>(() => (isMicSupported() ? 'idle' : 'unsupported'));
  const resources = useRef<MicResources | null>(null);
  /**
   * Bumped by every release (stop, unmount, background): a start whose permission request
   * resolves after it is stale and closes what it got instead of keeping the microphone on.
   */
  const generation = useRef(0);
  /** The start in progress, shared by concurrent calls so they never open two streams. */
  const pending = useRef<Promise<boolean> | null>(null);
  const callback = useRef(onFrame);

  useEffect(() => {
    callback.current = onFrame;
  });

  const release = useCallback((): void => {
    generation.current += 1;
    pending.current = null;
    const current = resources.current;
    if (!current) return;
    resources.current = null;
    window.clearInterval(current.timer);
    for (const track of current.stream.getTracks()) track.stop();
    void current.context.close().catch(() => undefined);
    setAudioSession('playback');
  }, []);

  const stop = useCallback((): void => {
    release();
    setStatus((s) => (s === 'listening' || s === 'requesting' ? 'idle' : s));
  }, [release]);

  const open = useCallback(async (): Promise<boolean> => {
    const Ctor = getCtor();
    if (!Ctor || !isMicSupported()) {
      setStatus('unsupported');
      return false;
    }
    const token = generation.current;
    const stale = (): boolean => generation.current !== token;
    setStatus('requesting');
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    const discard = (): void => {
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close().catch(() => undefined);
      setAudioSession('playback');
    };
    try {
      setAudioSession('play-and-record');
      // The context is created right away, while the user gesture is still valid (Safari):
      // the permission request may take a while.
      context = new Ctor();
      void context.resume().catch(() => undefined);
      stream = await navigator.mediaDevices.getUserMedia({
        // The phone's voice processing alters the pitch and fades held notes.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      await context.resume().catch(() => undefined);
      if (stale()) {
        // Stopped (or unmounted) while the permission was pending: the microphone must not stay on.
        discard();
        return false;
      }

      const analyser = context.createAnalyser();
      analyser.fftSize = ANALYSIS_BUFFER_SIZE;
      analyser.smoothingTimeConstant = 0;
      context.createMediaStreamSource(stream).connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      const sampleRate = context.sampleRate;
      const timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        const pitch = detectPitch(buffer, sampleRate);
        callback.current(pitch && pitch.clarity >= MIN_CLARITY ? pitch : null, performance.now(), rms(buffer));
      }, FRAME_INTERVAL_MS);

      const current: MicResources = { stream, context, timer };
      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => {
          if (resources.current !== current) return;
          release();
          setStatus('error');
        });
      }
      resources.current = current;
      setStatus('listening');
      return true;
    } catch (error) {
      discard();
      if (stale()) return false;
      const name = error instanceof DOMException ? error.name : '';
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
      return false;
    }
  }, [release]);

  const start = useCallback((): Promise<boolean> => {
    if (resources.current) return Promise.resolve(true);
    if (pending.current) return pending.current;
    const attempt = open().finally(() => {
      if (pending.current === attempt) pending.current = null;
    });
    pending.current = attempt;
    return attempt;
  }, [open]);

  useEffect(() => {
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') stop();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      release();
    };
  }, [stop, release]);

  return { status, start, stop };
}
