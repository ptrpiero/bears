/**
 * Plays notes one after the other and tells which one is heard, for a picture that lights them. A timer per note, never per
 * frame, from the moment the sound reaches the speaker. A newer sound drops the older timers, and so does
 * `forget`, for a sound that is cut.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { playSchedule, type PlayOptions, type ScheduledNote, type ScheduleResult } from '../../../core/audio/engine';

export function useSoundingNote(): {
  /** The note heard, from 0, since the last `play`; null before the first one. */
  sounding: number | null;
  play: (notes: readonly ScheduledNote[], options: Pick<PlayOptions, 'volume' | 'timbre'>) => Promise<ScheduleResult>;
  /** Forgets the notes still to come. Stable. */
  forget: () => void;
} {
  const [sounding, setSounding] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const token = useRef(0);
  const forget = useCallback(() => {
    token.current++;
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }, []);
  useEffect(() => forget, [forget]);
  return {
    sounding,
    forget,
    async play(notes, options) {
      forget();
      setSounding(null);
      const playing = token.current;
      const result = await playSchedule(notes, options);
      if (playing === token.current) {
        timers.current = notes.map(({ at }, i) => window.setTimeout(() => setSounding(i), result.startsInMs + at * 1000));
      }
      return result;
    },
  };
}
