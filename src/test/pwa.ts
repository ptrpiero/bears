import { useSyncExternalStore } from 'react';
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type * as PwaRegister from 'virtual:pwa-register/react';

const listeners = new Set<() => void>();
let waiting = false;

function setWaiting(value: boolean): void {
  waiting = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Controller of the fake service worker registration (no service worker in happy-dom):
 * `pwa.newVersion()` makes a new version available, `pwa.updateServiceWorker` records the reloads.
 */
export const pwa = {
  updateServiceWorker: vi.fn<(reloadPage?: boolean) => Promise<void>>(async () => {}),

  reset(): void {
    waiting = false;
    listeners.clear();
  },

  /** A new version is installed and waiting, as after a deploy. */
  newVersion(): void {
    act(() => setWaiting(true));
  },
};

/** Fake `useRegisterSW`: `needRefresh` follows `pwa.newVersion()`; nothing is registered. */
function useFakeRegisterSW(): ReturnType<typeof PwaRegister.useRegisterSW> {
  const needRefresh = useSyncExternalStore(subscribe, () => waiting);
  return {
    needRefresh: [needRefresh, (value) => setWaiting(typeof value === 'function' ? value(waiting) : value)],
    offlineReady: [false, () => {}],
    updateServiceWorker: pwa.updateServiceWorker,
  };
}

/** Installed by `setup.ts` with `vi.mock`. */
export const pwaModule = { useRegisterSW: useFakeRegisterSW } satisfies typeof PwaRegister;
