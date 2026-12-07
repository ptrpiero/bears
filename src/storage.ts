import { isChooseIntervalId, isIntervalId, sortIntervalIds, type IntervalId } from './logic/intervals';
import { isLevelSetting, MIN_CUSTOM_INTERVALS, type LevelSetting } from './logic/levels';
import { isLanguagePreference, type LanguagePreference } from './i18n/translations';
import { isMode, type Mode } from './logic/modes';
import { DEFAULT_VOICES, isVoice, isVoiceList, type Voice } from './logic/voices';
import { TOLERANCE_DEFAULT, TOLERANCE_MAX, TOLERANCE_MIN } from './logic/singing';
import { emptyHistory, sanitizeHistory, type StatsHistory } from './logic/stats';
import { emptyScores, sanitizeScores, type AdaptiveScores } from './logic/adaptive';
import { DEFAULT_PALETTE, isPalette, type Palette } from './logic/palettes';

export type Timbre = 'sine' | 'triangle' | 'piano';
/** 'choose': si risponde con i pulsanti; 'sing': si canta nel microfono. */
export type Practice = 'choose' | 'sing';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  mode: Mode;
  level: LevelSetting;
  /** Intervalli usati quando level === 'custom'. */
  customIntervals: IntervalId[];
  /** 0–1 */
  volume: number;
  /** Durata di ciascuna nota in secondi. */
  noteDuration: number;
  timbre: Timbre;
  /** Start and Next play the question at once; when false it waits for the play button. */
  autoPlay: boolean;
  theme: ThemePreference;
  /** Colour palette ("theme" in the UI), independent of light/dark. */
  palette: Palette;
  language: LanguagePreference;
  practice: Practice;
  /** Estensione vocale usata per generare i quesiti. */
  voices: Voice[];
  /** Scarto massimo in cent per considerare intonata una nota cantata. */
  tolerance: number;
  /** Livello del canto (progressione propria, diversa da quella dell'ascolto). */
  singLevel: LevelSetting;
  /** Intervalli del canto quando singLevel === 'custom' (può includere l'unisono). */
  singCustomIntervals: IntervalId[];
  /** Guida dal vivo mentre si canta (fascia della nota d'arrivo e punto che segue la voce). */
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

/** Valida campo per campo; ciò che non è valido torna al default. */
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
    // `voice` (singola) è il formato precedente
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

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSettings(storage: StorageLike | null = defaultStorage()): Settings {
  if (!storage) return sanitizeSettings(null);
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return sanitizeSettings(null);
    const parsed = JSON.parse(text) as Partial<StoredEnvelope> | null;
    if (!parsed || parsed.version !== SCHEMA_VERSION) {
      // Versioni sconosciute o future: si riparte dai default.
      return sanitizeSettings(null);
    }
    return sanitizeSettings(parsed.settings);
  } catch {
    return sanitizeSettings(null);
  }
}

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

/* Statistiche: chiave separata dalle impostazioni, così un reset non tocca le preferenze. */
export const STATS_KEY = 'ear-training-intervalli:stats';
/** 2: il canto salva [quesiti, primo, entro3, conAiuto] (nessuna migrazione: lo storico precedente si scarta). */
export const STATS_VERSION = 2;

export function loadStats(storage: StorageLike | null = defaultStorage()): StatsHistory {
  if (!storage) return emptyHistory();
  try {
    const text = storage.getItem(STATS_KEY);
    if (!text) return emptyHistory();
    const parsed = JSON.parse(text) as { version?: unknown; history?: unknown } | null;
    if (!parsed || parsed.version !== STATS_VERSION) return emptyHistory();
    return sanitizeHistory(parsed.history);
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

export function loadAdaptive(storage: StorageLike | null = defaultStorage()): AdaptiveScores {
  if (!storage) return emptyScores();
  try {
    const text = storage.getItem(ADAPTIVE_KEY);
    if (!text) return emptyScores();
    const parsed = JSON.parse(text) as { version?: unknown } | null;
    if (!parsed || parsed.version !== ADAPTIVE_VERSION) return emptyScores();
    return sanitizeScores(parsed);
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
