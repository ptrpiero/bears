/**
 * The functional domain's `localStorage` key: `ear-training-intervalli:functional` (the old app prefix is kept on
 * purpose, as for the other keys), version 1, on the shared `versionedStore`. Own key, so the interval keys
 * (settings, stats, adaptive) are never touched and resetting one domain cannot corrupt the other.
 */
import { versionedStore, type Migrations, type StorageLike } from '../../core/storage/storage';
import { emptyFunctionalData, sanitizeFunctionalData, type FunctionalData } from './logic/data';

export const FUNCTIONAL_KEY = 'ear-training-intervalli:functional';
export const FUNCTIONAL_VERSION = 1;

/** Migrations by the version they start from (they receive the stored `data`). Empty in v1. */
export const FUNCTIONAL_MIGRATIONS: Migrations = {};

const functionalStore = versionedStore<FunctionalData>({
  key: FUNCTIONAL_KEY,
  version: FUNCTIONAL_VERSION,
  migrations: FUNCTIONAL_MIGRATIONS,
  read: (stored) => stored.data,
  write: (data) => ({ data }),
  sanitize: sanitizeFunctionalData,
  empty: emptyFunctionalData,
});

/** Never throws: no storage, invalid JSON or an unknown or future version give empty data. */
export function loadFunctional(storage?: StorageLike | null): FunctionalData {
  return functionalStore.load(storage);
}

/** False when the storage is missing, full or blocked (the app then shows `SaveNotice`). */
export function saveFunctional(data: FunctionalData, storage?: StorageLike | null): boolean {
  return functionalStore.save(data, storage);
}
