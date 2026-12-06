import { useCallback, useEffect, useRef, useState } from 'react';
import { ANALYSIS_BUFFER_SIZE, detectPitch, rms, type PitchResult } from './pitch';

export type MicStatus = 'idle' | 'requesting' | 'listening' | 'denied' | 'unsupported' | 'error';

/** Intervallo tra due analisi (ms). */
const FRAME_INTERVAL_MS = 50;
/** Sotto questa affidabilità la stima viene scartata. */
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

/** iOS/Safari: per registrare e riprodurre insieme serve "play-and-record". */
function setAudioSession(type: 'play-and-record' | 'playback'): void {
  try {
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (nav.audioSession) nav.audioSession.type = type;
  } catch {
    // non supportato: nessuna azione
  }
}

/**
 * Ascolta il microfono e chiama `onFrame` circa 20 volte al secondo con l'altezza
 * rilevata (o null se non c'è voce) e il volume (RMS). `start` va chiamato da un gesto dell'utente.
 * Il microfono si spegne allo smontaggio e quando la pagina va in background.
 */
export function useMicPitch(onFrame: (pitch: PitchResult | null, time: number, level: number) => void): {
  status: MicStatus;
  /** Avvia l'ascolto; true se il microfono è attivo. */
  start: () => Promise<boolean>;
  stop: () => void;
} {
  const [status, setStatus] = useState<MicStatus>(() => (isMicSupported() ? 'idle' : 'unsupported'));
  const resources = useRef<MicResources | null>(null);
  const callback = useRef(onFrame);

  useEffect(() => {
    callback.current = onFrame;
  });

  const release = useCallback((): void => {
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

  const start = useCallback(async (): Promise<boolean> => {
    if (resources.current) return true;
    const Ctor = getCtor();
    if (!Ctor || !isMicSupported()) {
      setStatus('unsupported');
      return false;
    }
    setStatus('requesting');
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    try {
      setAudioSession('play-and-record');
      // Il contesto si crea subito, mentre il gesto dell'utente è ancora valido (Safari):
      // la richiesta del permesso può richiedere tempo.
      context = new Ctor();
      void context.resume().catch(() => undefined);
      stream = await navigator.mediaDevices.getUserMedia({
        // Gli effetti vocali del telefono alterano l'altezza e attenuano le note tenute.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      await context.resume().catch(() => undefined);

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

      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => {
          release();
          setStatus('error');
        });
      }
      resources.current = { stream, context, timer };
      setStatus('listening');
      return true;
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close().catch(() => undefined);
      setAudioSession('playback');
      const name = error instanceof DOMException ? error.name : '';
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
      return false;
    }
  }, [release]);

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
