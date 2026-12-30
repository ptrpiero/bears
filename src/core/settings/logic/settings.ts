/**
 * The settings model: types, guards, defaults and `sanitizeSettings`, which validates whatever was
 * stored (or seeded) field by field. Pure: `core/storage/storage.ts` only adds the `localStorage` key, the version
 * and the migrations around it.
 */
import { isLanguagePreference, type LanguagePreference } from '../../i18n/translations';
import { isChooseIntervalId, isSingIntervalId, sortIntervalIds, type IntervalId } from '../../intervals/logic/intervals';
import { playableLevel, MIN_CUSTOM_INTERVALS, type LevelSetting } from '../../intervals/logic/levels';
import { isMode, type Mode } from '../../intervals/logic/modes';
import { DEFAULT_PALETTE, isPalette, type Palette } from '../../theme/logic/palettes';
import { TOLERANCE_MAX, TOLERANCE_MIN, type Tolerance } from '../../singing/logic/singing';
import { DEFAULT_VOICES, isVoice, isVoiceList, sanitizeNoteRange, type NoteRange, type Voice } from '../../music/logic/voices';

export type Timbre = 'sine' | 'triangle' | 'piano';
/** 'choose': answer with the buttons; 'sing': sing into the microphone. */
export type Practice = 'choose' | 'sing';
export type ThemePreference = 'system' | 'light' | 'dark';

/** Both practices, in the order they are shown (Training, Stats). */
export const PRACTICES: readonly Practice[] = ['choose', 'sing'];

/** How many questions a listening session of Intervals asks, in the order shown; `endless` goes on until the player leaves. */
export const SESSION_LENGTHS = [5, 10, 20, 'endless'] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];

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
  /** How the answers write an interval: "M3" or "Major third". */
  intervalNames: 'short' | 'full';
  /** Melodies (Degrees): a Check button confirms the answer; when false the last note does. */
  melodyCheck: boolean;
  theme: ThemePreference;
  /** Colour palette ("theme" in the UI), independent of light/dark. */
  palette: Palette;
  language: LanguagePreference;
  trainingDomain: 'intervals' | 'degrees';
  practice: Practice;
  /** Intervals, Listen only: singing is always endless. */
  sessionLength: SessionLength;
  /** Vocal range used to generate the questions. */
  voices: Voice[];
  /** Whether the user has chosen (or declined to choose) a vocal range: until then the first Start in Sing asks for it. */
  voiceSet: boolean;
  /** The voices are the player's own choice, not the default: Voice then does not ask for them again. */
  voiceChosen: boolean;
  /** Maximum error in cents for a sung note to count as in tune. */
  tolerance: Tolerance;
  /** Active range selected by measurement or set by hand. */
  measuredRange: NoteRange | null;
  /** Singing level (its own progression, separate from listening's). */
  singLevel: LevelSetting;
  /** Singing intervals when singLevel === 'custom' (may include unison). */
  singCustomIntervals: IntervalId[];
  /** Live guide while singing (target note band and a dot following the voice). */
  singGuide: boolean;
  /** First-run onboarding done (or skipped). */
  onboarded: boolean;
}

export const NOTE_DURATION_MIN = 0.4;
export const NOTE_DURATION_MAX = 2;

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze<Settings>({
  mode: 'ascending',
  level: 1,
  customIntervals: ['M3', 'P5', 'P8'],
  volume: 0.7,
  noteDuration: 0.9,
  timbre: 'piano',
  autoPlay: true,
  intervalNames: 'short',
  melodyCheck: false,
  theme: 'system',
  palette: DEFAULT_PALETTE,
  language: 'system',
  trainingDomain: 'degrees',
  practice: 'choose',
  sessionLength: 'endless',
  voices: [...DEFAULT_VOICES],
  voiceSet: false,
  voiceChosen: false,
  tolerance: 'auto',
  measuredRange: null,
  singLevel: 1,
  singCustomIntervals: ['P1', 'M2', 'M3'],
  singGuide: true,
  onboarded: false,
});

export function isTimbre(v: unknown): v is Timbre {
  return v === 'sine' || v === 'triangle' || v === 'piano';
}

export function isPractice(v: unknown): v is Practice {
  return v === 'choose' || v === 'sing';
}

export function isSessionLength(v: unknown): v is SessionLength {
  return (SESSION_LENGTHS as readonly unknown[]).includes(v);
}

export function isTheme(v: unknown): v is ThemePreference {
  return v === 'system' || v === 'light' || v === 'dark';
}

/** A finite number brought within [min, max]; anything else (NaN, ±Infinity, not a number) is `fallback`. */
function finiteIn(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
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
    ? sortIntervalIds(r.singCustomIntervals.filter(isSingIntervalId))
    : [];

  // `voice` (single) is the previous format
  const voices: Voice[] = isVoiceList(r.voices) ? r.voices : isVoice(r.voice) ? [r.voice] : [...d.voices];

  return {
    mode: isMode(r.mode) ? r.mode : d.mode,
    level: playableLevel(r.level),
    customIntervals: custom.length >= MIN_CUSTOM_INTERVALS ? custom : [...d.customIntervals],
    volume: finiteIn(r.volume, 0, 1, d.volume),
    noteDuration: finiteIn(r.noteDuration, NOTE_DURATION_MIN, NOTE_DURATION_MAX, d.noteDuration),
    timbre: isTimbre(r.timbre) ? r.timbre : d.timbre,
    autoPlay: typeof r.autoPlay === 'boolean' ? r.autoPlay : d.autoPlay,
    intervalNames: r.intervalNames === 'full' ? 'full' : d.intervalNames,
    melodyCheck: typeof r.melodyCheck === 'boolean' ? r.melodyCheck : d.melodyCheck,
    theme: isTheme(r.theme) ? r.theme : d.theme,
    palette: isPalette(r.palette) ? r.palette : d.palette,
    language: isLanguagePreference(r.language) ? r.language : d.language,
    trainingDomain: r.trainingDomain === 'intervals' ? 'intervals' : d.trainingDomain,
    practice: isPractice(r.practice) ? r.practice : d.practice,
    sessionLength: isSessionLength(r.sessionLength) ? r.sessionLength : d.sessionLength,
    voices,
    // Settings saved before this field existed belong to people who already have their voices.
    voiceSet: typeof r.voiceSet === 'boolean' ? r.voiceSet : true,
    // Before this field, only voices other than the default are surely the player's.
    voiceChosen: typeof r.voiceChosen === 'boolean' ? r.voiceChosen : voices.join() !== d.voices.join(),
    tolerance: typeof r.tolerance === 'number' && r.tolerance >= TOLERANCE_MIN && r.tolerance <= TOLERANCE_MAX
      ? r.tolerance : 'auto',
    measuredRange: sanitizeNoteRange(r.measuredRange),
    singLevel: playableLevel(r.singLevel),
    singCustomIntervals: singCustom.length >= MIN_CUSTOM_INTERVALS ? singCustom : [...d.singCustomIntervals],
    singGuide: typeof r.singGuide === 'boolean' ? r.singGuide : d.singGuide,
    // Settings saved before onboarding existed belong to people who already use the app.
    onboarded: typeof r.onboarded === 'boolean' ? r.onboarded : true,
  };
}

/** The playback options of the settings: volume, note duration and timbre. */
export function playOptions(s: Pick<Settings, 'volume' | 'noteDuration' | 'timbre'>) {
  return { volume: s.volume, duration: s.noteDuration, timbre: s.timbre };
}
