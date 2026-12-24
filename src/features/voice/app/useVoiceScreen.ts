import { useEffect, useRef, useState } from 'react';
import { stopAll, unlockAudio } from '../../../core/audio/engine';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import type { VoicePart } from '../logic/data';

/** The microphone of the screen: it outlives the wait for the lazy view. */
export type VoiceMic = ReturnType<typeof useMicFrames>;

/**
 * The Voice screen over the home, if any, and its microphone. Closed, the focus goes back to the button it was opened from.
 * The warm-up starts with the tap that opens it, so its microphone is asked here, inside that tap, whether or not the view
 * is loaded.
 */
export function useVoiceScreen() {
  const [screen, setScreen] = useState<VoicePart | null>(null);
  const mic = useMicFrames();
  /** The buttons of the home, by the screen they open. */
  const openers = useRef<Partial<Record<VoicePart, HTMLButtonElement | null>>>({});
  const last = useRef<VoicePart | null>(null);
  useEffect(() => {
    if (!screen && last.current) openers.current[last.current]?.focus();
    last.current = screen;
  }, [screen]);
  return {
    screen,
    openers,
    mic,
    open(next: VoicePart): void {
      // A replay on another page must not go on under the exercise.
      stopAll();
      // The warm-up plays by itself later: iOS wants the tap.
      void unlockAudio();
      if (next === 'warmUp') void mic.mic.start();
      setScreen(next);
    },
    close(): void {
      mic.mic.stop();
      setScreen(null);
    },
  };
}
