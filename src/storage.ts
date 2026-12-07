import { isChooseIntervalId, isIntervalId, sortIntervalIds, type IntervalId } from './logic/intervals';
import { isLevelSetting, MIN_CUSTOM_INTERVALS, type LevelSetting } from './logic/levels';
import { isLanguagePreference, type LanguagePreference } from './i18n/translations';
import { isMode, type Mode } from './logic/modes';
import { DEFAULT_VOICES, isVoice, isVoiceList, type Voice } from './logic/voices';
import { TOLERANCE_DEFAULT, TOLERANCE_MAX, TOLERANCE_MIN } from './logic/singing';
import { emptyHistory, sanitizeHistory, UNKNOWN_DIRECTION, type StatsHistory } from './logic/stats';
import { emptyScores, sanitizeScores, type AdaptiveScores } from './logic/adaptive';
import { DEFAULT_PALETTE, isPalette, type Palette } from './logic/palettes';

export type Timbre = 'sine' | 'triangle' | 'piano';
/** 'choose': answer with the buttons; 'sing': sing into the microphone. */
export type Practice = 'choose' | 'sing';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  mode: Mode;
  level: LevelSetting;
  /** Intervals used when level === 'custom'. */
  customIntervals: IntervalId[];
  /** 0–1 */
  volume: number;
  /** Duration of each note in seconds. */
  noteDuration: number;
  timbre: Timbre;
  /** Start and Next play the question at once; when false it waits for the play button. */
  autoPlay: boolean;
  theme: ThemePreference;
  /** Colour palette ("theme" in the UI), independent of light/dark. */
  palette: Palette;
  language: LanguagePreference;
  practice: Practice;
  /** Vocal range used to generate the questions. */
  voices: Voice[];
  /** Maximum error in cents for a sung note to count as in tune. */
  tolerance: number;
  /** Singing level (its own progression, separate from listening's). */
  singLevel: LevelSetting;
  /** Singing intervals when singLevel === 'custom' (may include unison). */
  singCustomIntervals: IntervalId[];
  /** Live guide while singing (target note band and a dot following the voice). */
  singGuide: boolean;
  /** First-run onboarding done (or skipped). */
  onboarded: boolean;
}

/**
 * The keys keep the app's old working name ("intervalli") on purpose: renaming them would lose saved
 * settings and statistics, and users never see them. `public/theme-init.js` reads the same key
 * (theme and palette).
 */
export const STORAGE_KEY = 'ear-training-intervalli:settings';
export const SCHEMA_VERSION = 1;

export const NOTE_DURATION_MIN = 0.4;
export const NOTE_DURATION_MAX = 2;

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze<Settings>({
  mode: 'mixed',
  level: 1,
  customIntervals: ['M3', 'P5', 'P8'],
  volume: 0.7,
  noteDuration: 0.9,
  timbre: 'piano',
  autoPlay: true,
  theme: 'system',
  palette: DEFAULT_PALETTE,
  language: 'system',
  practice: 'choose',
  voices: [...DEFAULT_VOICES],
  tolerance: TOLERANCE_DEFAULT,
  singLevel: 1,
  singCustomIntervals: ['P1', 'M2', 'M3'],
  singGuide: true,
  onboarded: false,
});

interface StoredEnvelope {
  version: number;
  settings: unknown;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isTimbre(v: unknown): v is Timbre {
  return v === 'sine' || v === 'triangle' || v === 'piano';
}

function isPractice(v: unknown): v is Practice {
  return v === 'choose' || v === 'sing';
}

function isTheme(v: unknown): v is ThemePreference {
  return v === 'system' || v === 'light' || v === 'dark';
}

/** Validates field by field; whatever is invalid falls back to the default. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (typeof raw !== 'object' || raw === null) {
    return {
      ...d,
      customIntervals: [...d.customIntervals],
      singCustomIntervals: [...d.singCustomIntervals],
      voices: [...d.voices],
    };
  }
  const r = raw as Record<string, unknown>;

  const custom = Array.isArray(r.customIntervals)
    ? sortIntervalIds(r.customIntervals.filter(isChooseIntervalId))
    : [];
  const singCustom = Array.isArray(r.singCustomIntervals)
    ? sortIntervalIds(r.singCustomIntervals.filter(isIntervalId))
    : [];

  return {
    mode: isMode(r.mode) ? r.mode : d.mode,
    level: isLevelSetting(r.level) ? r.level : d.level,
    customIntervals: custom.length >= MIN_CUSTOM_INTERVALS ? custom : [...d.customIntervals],
    volume:
      typeof r.volume === 'number' && Number.isFinite(r.volume) ? clamp(r.volume, 0, 1) : d.volume,
    noteDuration:
      typeof r.noteDuration === 'number' && Number.isFinite(r.noteDuration)
        ? clamp(r.noteDuration, NOTE_DURATION_MIN, NOTE_DURATION_MAX)
        : d.noteDuration,
    timbre: isTimbre(r.timbre) ? r.timbre : d.timbre,
    autoPlay: typeof r.autoPlay === 'boolean' ? r.autoPlay : d.autoPlay,
    theme: isTheme(r.theme) ? r.theme : d.theme,
    palette: isPalette(r.palette) ? r.palette : d.palette,
    language: isLanguagePreference(r.language) ? r.language : d.language,
    practice: isPractice(r.practice) ? r.practice : d.practice,
    // `voice` (single) is the previous format
    voices: isVoiceList(r.voices) ? r.voices : isVoice(r.voice) ? [r.voice] : [...d.voices],
    tolerance:
      typeof r.tolerance === 'number' && Number.isFinite(r.tolerance)
        ? clamp(r.tolerance, TOLERANCE_MIN, TOLERANCE_MAX)
        : d.tolerance,
    singLevel: isLevelSetting(r.singLevel) ? r.singLevel : d.singLevel,
    singCustomIntervals: singCustom.length >= MIN_CUSTOM_INTERVALS ? singCustom : [...d.singCustomIntervals],
    singGuide: typeof r.singGuide === 'boolean' ? r.singGuide : d.singGuide,
    // Settings saved before onboarding existed belong to people who already use the app.
    onboarded: typeof r.onboarded === 'boolean' ? r.onboarded : true,
  };
}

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
