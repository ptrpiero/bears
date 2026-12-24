import { useCallback, useEffect, useRef } from 'react';
import { stopAll, type ScheduleResult } from '../../../core/audio/engine';

/**
 * The sound of a Listen: one at a time, cut by `silence` and on leaving. What it answers after that is dropped, so a late one
 * cannot move a screen that has gone on. Both are stable.
 */
export function useGuide() {
  const playing = useRef(0);
  const silence = useCallback(() => {
    playing.current++;
    stopAll();
  }, []);
  /** `onSounding` gets when the sound ends (ms); `onBlocked` runs when it cannot play. */
  const listen = useCallback((play: () => Promise<ScheduleResult>, onSounding: (until: number) => void, onBlocked: () => void) => {
    silence();
    const mine = playing.current;
    play().then(
      ({ startsInMs, total }) => {
        if (mine === playing.current) onSounding(performance.now() + startsInMs + total * 1000);
      },
      () => {
        if (mine === playing.current) onBlocked();
      },
    );
  }, [silence]);
  useEffect(() => silence, [silence]);
  return { listen, silence };
}
