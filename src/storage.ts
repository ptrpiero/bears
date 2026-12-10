/**
 * `localStorage` persistence: four keys (settings, statistics, adaptive scores, feature flags), each with its own version and
 * migrations table, validated on load by the guards of the logic modules. The functional key lives in
 * `functional/storage.ts`, on the same `versionedStore`.
 */
import { emptyScores, sanitizeScores, type AdaptiveScores } from './logic/adaptive';
import { NO_CHOICES, sanitizeFeatures, type FeatureChoices } from './logic/features';
import { sanitizeSettings, type Settings } from './logic/settings';
import { emptyHistory, sanitizeHistory, UNKNOWN_DIRECTION, type StatsHistory } from './logic/stats';

/**
 * The keys keep the app's old working name ("intervalli") on purpose: renaming them would lose saved
 * settings and statistics, and users never see them. `public/theme-init.js` reads the same key
 * (theme and palette).
 */
export const STORAGE_KEY = 'ear-training-intervalli:settings';
export const SCHEMA_VERSION = 1;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** Turns stored data of version N into the shape of version N + 1. */
export type Migration = (data: unknown) => unknown;
/** Migrations by the version they start from: `{ 1: v1ToV2, 2: v2ToV3 }`. */
export type Migrations = Readonly<Record<number, Migration>>;

/**
 * Brings data saved with `version` up to `current`, one step at a time. Null when the version is
 * unknown: not a whole number ≥ 1, newer than `current` (saved by a later version of the app) or with
 * a missing step. The result still goes through the usual validation.
 */
export function migrate(
  data: unknown,
  version: unknown,
  current: number,
  migrations: Migrations,
): { data: unknown } | null {
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1 || version > current) return null;
  let out = data;
  for (let v = version; v < current; v++) {
    const step = migrations[v];
    if (!step) return null;
    out = step(out);
  }
  return { data: out };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** How one key is stored: `{ version, ...envelope }` in JSON. */
export interface StoreSpec<T> {
  key: string;
  /** The current version, written with every save. */
  version: number;
  migrations: Migrations;
  /** The data to migrate and validate, out of the parsed object (e.g. its `settings` field). */
  read: (stored: Readonly<Record<string, unknown>>) => unknown;
  /** The fields saved next to `version`. */
  write: (value: T) => Record<string, unknown>;
  /** Validates migrated data (never throws, falls back field by field). */
  sanitize: (data: unknown) => T;
  /** The value when nothing usable is stored: no storage, no key, invalid JSON, a failing read. */
  empty: () => T;
  /** The value for an unknown or future version (default: `empty()`). */
  onUnknownVersion?: (stored: Readonly<Record<string, unknown>>) => T;
}

/**
 * Load and save for one versioned key. `load` never throws: missing or blocked storage, invalid JSON
 * and anything but an object give `empty()`; a known version is migrated and sanitized. `save`
 * returns false when the storage is missing, full or blocked: the caller reports it to
 * `useSaveNotice().checkSaved`, which shows `SaveNotice`.
 */
export function versionedStore<T>(spec: StoreSpec<T>): {
  load: (storage?: StorageLike | null) => T;
  save: (value: T, storage?: StorageLike | null) => boolean;
} {
  const { key, version, migrations, read, write, sanitize, empty } = spec;
  const onUnknownVersion = spec.onUnknownVersion ?? (() => empty());
  return {
    load(storage = defaultStorage()) {
      if (!storage) return empty();
      try {
        const text = storage.getItem(key);
        if (!text) return empty();
        const parsed: unknown = JSON.parse(text);
        if (!isRecord(parsed)) return empty();
        const migrated = migrate(read(parsed), parsed.version, version, migrations);
        return migrated ? sanitize(migrated.data) : onUnknownVersion(parsed);
      } catch {
        return empty();
      }
    },
    save(value, storage = defaultStorage()) {
      if (!storage) return false;
      try {
        storage.setItem(key, JSON.stringify({ version, ...write(value) }));
        return true;
      } catch {
        return false;
      }
    },
  };
}

/**
 * Settings migrations, by the version they start from. Add one whenever `SCHEMA_VERSION` is bumped
 * for an incompatible change (a renamed or reshaped field); new fields need none, `sanitizeSettings`
 * fills them with their defaults.
 */
export const SETTINGS_MIGRATIONS: Migrations = {};

const settingsStore = versionedStore<Settings>({
  key: STORAGE_KEY,
  version: SCHEMA_VERSION,
  migrations: SETTINGS_MIGRATIONS,
  read: (stored) => stored.settings,
  write: (settings) => ({ settings }),
  sanitize: sanitizeSettings,
  empty: () => sanitizeSettings(null),
  // Unknown or future version: defaults, but whoever was past the first setup is not sent back to it.
  onUnknownVersion: (stored) => ({
    ...sanitizeSettings(null),
    onboarded: isRecord(stored.settings) && stored.settings.onboarded !== false,
  }),
});

export function loadSettings(storage: StorageLike | null = defaultStorage()): Settings {
  return settingsStore.load(storage);
}

/**
 * Saves the settings. Like `saveStats` and `saveAdaptive`, returns false when the storage is missing,
 * full or blocked: the caller reports it to `useSaveNotice().checkSaved`
 * (`SaveNotice`).
 */
export function saveSettings(settings: Settings, storage: StorageLike | null = defaultStorage()): boolean {
  return settingsStore.save(settings, storage);
}

/* Statistics: a key separate from the settings, so a reset does not touch the preferences. */
export const STATS_KEY = 'ear-training-intervalli:stats';
/**
 * 2: singing tallies are [rounds, first, within3, helped].
 * 3: tallies are kept per direction ({ interval: { direction: tally } }).
 */
export const STATS_VERSION = 3;

/** Applies `fn` to every day record of a stored history, leaving anything unexpected to the validation. */
function mapDays(history: unknown, fn: (day: Record<string, unknown>) => Record<string, unknown>): unknown {
  if (!isRecord(history) || !isRecord(history.days)) return history;
  const days: Record<string, unknown> = {};
  for (const [key, day] of Object.entries(history.days)) days[key] = isRecord(day) ? fn(day) : day;
  return { ...history, days };
}

/** `{ interval: tally }` → `{ interval: { unknown: tally } }`. */
function withUnknownDirection(tallies: unknown): unknown {
  if (!isRecord(tallies)) return tallies;
  return Object.fromEntries(Object.entries(tallies).map(([id, tally]) => [id, { [UNKNOWN_DIRECTION]: tally }]));
}

/** Statistics migrations, by the version they start from (they receive the stored `history`). */
export const STATS_MIGRATIONS: Migrations = {
  // v1 singing tallies were [attempts, right]: they cannot be turned into points, so only listening is kept.
  1: (history) => mapDays(history, (day) => ({ choose: day.choose })),
  // v2 tallies had no direction: they keep counting in the totals, but prove no specific direction.
  2: (history) =>
    mapDays(history, (day) => ({ choose: withUnknownDirection(day.choose), sing: withUnknownDirection(day.sing) })),
};

const statsStore = versionedStore<StatsHistory>({
  key: STATS_KEY,
  version: STATS_VERSION,
  migrations: STATS_MIGRATIONS,
  read: (stored) => stored.history,
  write: (history) => ({ history }),
  sanitize: sanitizeHistory,
  empty: emptyHistory,
});

export function loadStats(storage: StorageLike | null = defaultStorage()): StatsHistory {
  return statsStore.load(storage);
}

export function saveStats(history: StatsHistory, storage: StorageLike | null = defaultStorage()): boolean {
  return statsStore.save(history, storage);
}

/* Adaptive learning scores: their own key and version, cleared together with the statistics. */
export const ADAPTIVE_KEY = 'ear-training-intervalli:adaptive';
export const ADAPTIVE_VERSION = 1;

/** Adaptive scores migrations, by the version they start from (they receive the whole stored object). */
export const ADAPTIVE_MIGRATIONS: Migrations = {};

const adaptiveStore = versionedStore<AdaptiveScores>({
  key: ADAPTIVE_KEY,
  version: ADAPTIVE_VERSION,
  migrations: ADAPTIVE_MIGRATIONS,
  // The scores are stored next to the version, not in a field of their own.
  read: (stored) => stored,
  write: (scores) => ({ ...scores }),
  sanitize: sanitizeScores,
  // Unknown versions start from scratch: the scores only tune how often items are asked.
  empty: emptyScores,
});

export function loadAdaptive(storage: StorageLike | null = defaultStorage()): AdaptiveScores {
  return adaptiveStore.load(storage);
}

export function saveAdaptive(scores: AdaptiveScores, storage: StorageLike | null = defaultStorage()): boolean {
  return adaptiveStore.save(scores, storage);
}

/* Feature flags: app infrastructure, not a setting; the statistics reset never touches it. */
export const FEATURES_KEY = 'ear-training-intervalli:features';
export const FEATURES_VERSION = 1;

/** Feature flags migrations, by the version they start from (they receive the whole stored object). */
export const FEATURES_MIGRATIONS: Migrations = {};

const featuresStore = versionedStore<FeatureChoices>({
  key: FEATURES_KEY,
  version: FEATURES_VERSION,
  migrations: FEATURES_MIGRATIONS,
  read: (stored) => stored,
  write: (choices) => ({ ...choices }),
  sanitize: sanitizeFeatures,
  empty: () => NO_CHOICES,
});

export function loadFeatures(storage: StorageLike | null = defaultStorage()): FeatureChoices {
  return featuresStore.load(storage);
}

export function saveFeatures(choices: FeatureChoices, storage: StorageLike | null = defaultStorage()): boolean {
  return featuresStore.save(choices, storage);
}
