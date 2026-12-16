import { useCallback, useRef } from 'react';
import { startHeldNote, type HeldNote } from '../../../core/audio/engine';
import { TUNER_REFERENCE_QUIET_MS, TUNER_REFERENCE_S } from '../../../core/singing/logic/tuner';

interface ReferencePlayback {
  handle: HeldNote | null;
  soundsUntil: number;
  quietUntil: number;
}

/** Plays a fixed reference on the output context and reports when capture can read the voice again. */
export function useTunerReference(volume: number) {
  const target = useRef<number | null>(null);
  const playback = useRef<ReferencePlayback | null>(null);

  const clear = useCallback((): void => {
    const previous = playback.current;
    playback.current = null;
    previous?.handle?.release();
    target.current = null;
  }, []);

  function play(note: number, onChange: () => void): void {
    target.current = note;
    const request: ReferencePlayback = { handle: null, soundsUntil: Infinity, quietUntil: Infinity };
    playback.current = request;
    const unavailable = (): void => {
      clear();
      onChange();
    };
    try {
      request.handle = startHeldNote(note, { volume, timbre: 'triangle' }, {
        duration: TUNER_REFERENCE_S,
        onScheduled: timing => {
          if (playback.current !== request) return;
          if (!timing) {
            unavailable();
            return;
          }
          request.soundsUntil = performance.now() + timing.startsInMs + timing.total * 1000;
          request.quietUntil = request.soundsUntil + TUNER_REFERENCE_QUIET_MS;
          onChange();
        },
      });
    } catch {
      unavailable();
      return;
    }
    if (!request.handle && playback.current === request) unavailable();
    else onChange();
  }

  const read = useCallback((time: number) => ({
    note: target.current,
    masked: time < (playback.current?.quietUntil ?? -Infinity),
    sounding: time < (playback.current?.soundsUntil ?? -Infinity),
  }), []);

  /** Release the capture mask after the reference and its post-playback quiet interval. */
  function masksFrame(time: number): boolean {
    if (time < (playback.current?.quietUntil ?? -Infinity)) return true;
    playback.current = null;
    return false;
  }

  return { read, masksFrame, clear, play };
}
