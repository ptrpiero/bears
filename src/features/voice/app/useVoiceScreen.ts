import { useEffect, useRef, useState } from 'react';
import { stopAll, unlockAudio } from '../../../core/audio/engine';

/** What opens from the Voice home: the warm-up from its Start, an exercise from its tile. */
export type VoiceScreenId = 'warmUp' | 'hold' | 'arpeggio';

/** The Voice screen over the home, if any. Closed, the focus goes back to the button it was opened from. */
export function useVoiceScreen() {
  const [screen, setScreen] = useState<VoiceScreenId | null>(null);
  /** The buttons of the home, by the screen they open. */
  const openers = useRef<Partial<Record<VoiceScreenId, HTMLButtonElement | null>>>({});
  const last = useRef<VoiceScreenId | null>(null);
  useEffect(() => {
    if (!screen && last.current) openers.current[last.current]?.focus();
    last.current = screen;
  }, [screen]);
  return {
    screen,
    openers,
    open(next: VoiceScreenId): void {
      // A replay on another page must not go on under the exercise.
      stopAll();
      // The warm-up plays by itself later: iOS wants the tap.
      void unlockAudio();
      setScreen(next);
    },
    close: () => setScreen(null),
  };
}
