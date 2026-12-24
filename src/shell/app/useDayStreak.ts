/** Tracks consecutive practice days across both domains and updates the streak at local midnight. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { dayKey, keyToDate, msUntilNextDay, streakFromDays } from '../../shared/logic/days';

export interface DayStreak {
  /** The local day (`YYYY-MM-DD`), kept up to date while the app stays open. */
  today: string;
  /** Consecutive practice days up to today (0 = none). */
  dayStreak: number;
  /** The streak grew while the app was open and the flame has not popped for it yet. */
  streakGrew: boolean;
  /** The flame popped: once per growth, not again each time the header comes back after an exercise. */
  flamePopped: () => void;
  /** A result was recorded on `date`: the streak is counted for that day. */
  markDay: (date: Date) => void;
}

/**
 * The header's day streak over the days with a result (local `YYYY-MM-DD` keys: the union of both domains' days, built by `App`; this hook knows no domain), kept up to
 * date while the app stays open. Pass a stable set (memoised): it is a dependency.
 */
export function useDayStreak(days: ReadonlySet<string>): DayStreak {
  // The day the streak is counted for: refreshed with every result, when the app comes back to the
  // foreground or gets the focus, and at the next local midnight, so an app left open is never stale.
  const [today, setToday] = useState(() => dayKey(new Date()));
  const dayStreak = useMemo(() => streakFromDays(days, keyToDate(today)), [days, today]);
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    let timer: number | undefined;
    const schedule = () => {
      // A second past midnight, then again for the following day.
      timer = window.setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextDay(new Date()) + 1000);
    };
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // The flame pops only when the streak grows during use, not on load nor after a reset.
  const [streakSeen, setStreakSeen] = useState(dayStreak);
  const [streakGrew, setStreakGrew] = useState(false);
  if (dayStreak !== streakSeen) {
    setStreakGrew(dayStreak > streakSeen);
    setStreakSeen(dayStreak);
  }

  const markDay = useCallback((date: Date) => setToday(dayKey(date)), []);
  const flamePopped = useCallback(() => setStreakGrew(false), []);
  return { today, dayStreak, streakGrew, flamePopped, markDay };
}
