/**
 * `localStorage` persistence: three keys (settings, statistics, adaptive scores), each with its own
 * version and migrations table, validated on load by the guards of the logic modules.
 */
import { emptyScores, sanitizeScores, type AdaptiveScores } from './logic/adaptive';
import { sanitizeSettings, type Settings } from './logic/settings';
import { emptyHistory, sanitizeHistory, UNKNOWN_DIRECTION, type StatsHistory } from './logic/stats';

/**
 * The keys keep the app's old working name ("intervalli") on purpose: renaming them would lose saved
 * settings and statistics, and users never see them. `public/theme-init.js` reads the same key
 * (theme and palette).
 */
export const STORAGE_KEY = 'ear-training-intervalli:settings';
export const SCHEMA_VERSION = 1;

interface StoredEnvelope {
  version: number;
  settings: unknown;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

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

/**
 * Settings migrations, by the version they start from. Add one whenever `SCHEMA_VERSION` is bumped
 * for an incompatible change (a renamed or reshaped field); new fields need none, `sanitizeSettings`
 * fills them with their defaults.
 */
export const SETTINGS_MIGRATIONS: Migrations = {};

export function loadSettings(storage: StorageLike | null = defaultStorage()): Settings {
  if (!storage) return sanitizeSettings(null);
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return sanitizeSettings(null);
    const parsed = JSON.parse(text) as Partial<StoredEnvelope> | null;
    if (!isRecord(parsed)) return sanitizeSettings(null);
    const migrated = migrate(parsed.settings, parsed.version, SCHEMA_VERSION, SETTINGS_MIGRATIONS);
    if (migrated) return sanitizeSettings(migrated.data);
    // Unknown or future version: defaults, but whoever was past the first setup is not sent back to it.
    const stored = parsed.settings;
    return { ...sanitizeSettings(null), onboarded: isRecord(stored) && stored.onboarded !== false };
  } catch {
    return sanitizeSettings(null);
  }
}

/**
 * Saves the settings. Like `saveStats` and `saveAdaptive`, returns false when the storage is missing,
 * full or blocked: `usePersistentState` then shows `SaveNotice`.
 */
export function saveSettings(
  settings: Settings,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    const envelope: StoredEnvelope = { version: SCHEMA_VERSION, settings };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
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

export function loadStats(storage: StorageLike | null = defaultStorage()): StatsHistory {
  if (!storage) return emptyHistory();
  try {
    const text = storage.getItem(STATS_KEY);
    if (!text) return emptyHistory();
    const parsed = JSON.parse(text) as { version?: unknown; history?: unknown } | null;
    if (!isRecord(parsed)) return emptyHistory();
    const migrated = migrate(parsed.history, parsed.version, STATS_VERSION, STATS_MIGRATIONS);
    return migrated ? sanitizeHistory(migrated.data) : emptyHistory();
  } catch {
    return emptyHistory();
  }
}

export function saveStats(history: StatsHistory, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STATS_KEY, JSON.stringify({ version: STATS_VERSION, history }));
    return true;
  } catch {
    return false;
  }
}

/* Adaptive learning scores: their own key and version, cleared together with the statistics. */
export const ADAPTIVE_KEY = 'ear-training-intervalli:adaptive';
export const ADAPTIVE_VERSION = 1;

/** Adaptive scores migrations, by the version they start from (they receive the whole stored object). */
export const ADAPTIVE_MIGRATIONS: Migrations = {};

export function loadAdaptive(storage: StorageLike | null = defaultStorage()): AdaptiveScores {
  if (!storage) return emptyScores();
  try {
    const text = storage.getItem(ADAPTIVE_KEY);
    if (!text) return emptyScores();
    const parsed = JSON.parse(text) as { version?: unknown } | null;
    if (!isRecord(parsed)) return emptyScores();
    const migrated = migrate(parsed, parsed.version, ADAPTIVE_VERSION, ADAPTIVE_MIGRATIONS);
    // Unknown versions start from scratch: the scores only tune how often items are asked.
    return migrated ? sanitizeScores(migrated.data) : emptyScores();
  } catch {
    return emptyScores();
  }
}

export function saveAdaptive(scores: AdaptiveScores, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ADAPTIVE_KEY, JSON.stringify({ version: ADAPTIVE_VERSION, ...scores }));
    return true;
  } catch {
    return false;
  }
}
