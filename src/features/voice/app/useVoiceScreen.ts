import { useEffect, useRef, useState } from 'react';
import { stopAll } from '../../../core/audio/engine';

/** The exercises that open from a tile of the Voice home. */
export type VoiceScreenId = 'hold' | 'arpeggio';

/** The Voice screen over the home, if any. Closed, the focus goes back to the tile it was opened from. */
export function useVoiceScreen() {
  const [screen, setScreen] = useState<VoiceScreenId | null>(null);
  /** The tiles of the home, by the screen they open. */
  const tiles = useRef<Partial<Record<VoiceScreenId, HTMLButtonElement | null>>>({});
  const last = useRef<VoiceScreenId | null>(null);
  useEffect(() => {
    if (!screen && last.current) tiles.current[last.current]?.focus();
    last.current = screen;
  }, [screen]);
  return {
    screen,
    tiles,
    open(next: VoiceScreenId): void {
      // A replay on another page must not go on under the exercise.
      stopAll();
      setScreen(next);
    },
    close: () => setScreen(null),
  };
}
