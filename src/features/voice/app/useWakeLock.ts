import { useEffect } from 'react';

/**
 * Keeps the screen on while `active`: nobody touches the phone while singing, and a locked phone would pause the exercise.
 * Where the browser has no wake lock, or refuses it (low battery), nothing changes. The browser drops the lock in the
 * background, so it is asked again on the way back.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: Promise<WakeLockSentinel> | undefined;
    const release = () => void lock?.then((held) => held.release()).catch(() => undefined);
    const request = () => {
      if (document.visibilityState === 'hidden') return;
      release();
      lock = navigator.wakeLock.request('screen');
      lock.catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      release();
    };
  }, [active]);
}
