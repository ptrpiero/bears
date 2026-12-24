import { useEffect } from 'react';

/**
 * Keeps the screen on while `active`: nobody touches the phone while singing, and a locked phone would pause the exercise.
 * Where the browser has no wake lock, or refuses it (low battery), nothing changes. The browser drops the lock in the
 * background; the exercise pauses there too, so Resume asks for a new one.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    const release = (lock: WakeLockSentinel): Promise<void> => lock.release();
    const lock = navigator.wakeLock.request('screen');
    lock.catch(() => undefined);
    return () => void lock.then(release).catch(() => undefined);
  }, [active]);
}
