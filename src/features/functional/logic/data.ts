/**
 * The functional domain's persisted data (storage key `ear-training-intervalli:functional`, v1):
 *
 * - `level`: the chosen level, a preference (1..`MAX_LEVEL`), kept by the reset;
 * - `history`: results per local day → mode → kind → degree (`stats.ts`);
 * - `recent`: the newest answers, newest last, capped at `RECENT_CAP`: what the mastery rule and (phase 2) the
 *   adaptive selection read, and what day-aggregated tallies cannot give (decision D7). `mode` and `kind` are
 *   stored from v1; `day`, `level` (the level the exercise ran at) and `position` (`low` / `high`: the question note
 *   below / at or above the tonic) are optional: entries logged before `level` existed lack it and count for no level
 *   in the mastery rule, entries without `position` count for neither side of the wide register's split.
 *
 * - `prompts` (optional, review #09, `stats.ts`): results per prompt, per day → mode → kind: a degree, a whole melody
 *   (right only when every note is) or a chord, each counted once, as the session counter does. `history` keeps one
 *   tally per answer (a melody's notes each), which the per-degree breakdown and the adaptive data read. Absent until
 *   the first prompt, and for everything answered before it existed (those days stay in `history` only); added without
 *   a version bump, cleared by the statistics reset.
 * - `adaptive` (optional, phase 2, `adaptive.ts`): the per-degree error scores and confusions that steer which degree
 *   comes up. Absent until read: `adaptiveOf` then builds it from `recent`, and the first recorded answer stores it.
 *   Added without a version bump (an optional field changes no existing shape).
 * - `practice` (optional, phase 4): the practice chosen on the Degrees page, a preference kept by the reset: `choose`
 *   (name the degree heard) or `sing` (sing the degree asked), the shared `Practice` of the settings, so the page's
 *   toggle is Training's. Absent means `choose`; stored only once changed, without a version bump.
 * - `sung` (optional, phase 4, story #145, `sung.ts`): the sung rounds, per day and degree (stars) and as a recent log
 *   with their points, apart from the listening answers. Absent until the first sung round is recorded; added without
 *   a version bump (an optional field changes no existing shape).
 * - `melody` (optional, #142, decision D23): the melody level chosen on the Degrees page (1–3, `M1`–`M3`), a preference
 *   kept by the reset; absent means single degrees. Added without a version bump. Each note of a melody is logged as
 *   one listening answer of kind `melody` (history and `recent`, never `sung`); the adaptive data learns from it as from
 *   a single degree.
 * - `chord` (optional, #143, decision D30): the chord level chosen on the Degrees page (1–5, `C1`–`C5`), a preference
 *   kept by the reset; absent means degrees or melodies. Chords and melodies are chosen in one chip, so at most one of
 *   `melody` and `chord` is stored (`setMelody`, `setChord`). Added without a version bump. Each chord is recorded as one
 *   listening answer of kind `chord` (its root asked and answered) in the **history only** (`perDegree` leaves it out,
 *   `perChord` reads it): never in `recent`, so chords cannot evict the degree answers the mastery rules read, nor feed
 *   the adaptive data.
 * - `custom` (optional, #139, decision D33): the custom degree set chosen on the Degrees page, `degrees` (at least
 *   `MIN_CUSTOM_DEGREES`, in pitch order) and whether it is `active` (the level the exercise asks); a preference kept by
 *   the reset. Picking a numbered level switches it off but keeps the degrees, as the interval domain keeps its custom
 *   intervals. Answers given on the set are logged without a level (`level` stays the last numbered one), so they join no
 *   level's current stint. Added without a version bump.
 *
 * Everything is validated field by field: an invalid level falls back to the default without touching the
 * history, invalid days, tallies and recent entries are dropped one by one. Pure; the level guard is local so
 * this module does not depend on the level definitions.
 */
import { dayKey, isValidDayKey } from '../../../shared/logic/days';
import { isPractice, type Practice } from '../../../core/settings/logic/settings';
import { adaptiveFromRecent, isAdaptiveKind, sanitizeAdaptive, updateAdaptive, type AdaptiveData } from './adaptive';
import { CHROMATIC_DEGREES, isDegreeId, isMode, isPosition, isQuestionKind, MIN_CUSTOM_DEGREES, type DegreeId, type Position } from './degrees';
import { emptySung, recordSungRound, sanitizeSung, sungDays, type SungResult, type SungResults } from './sung';
import {
  emptyHistory,
  isRecord,
  isRight,
  practiceDays,
  recordInHistory,
  recordInPrompts,
  sanitizeHistory,
  sanitizePrompts,
  type Answer,
  type FunctionalHistory,
  type Prompt,
  type PromptHistory,
} from './stats';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 8;
export const DEFAULT_LEVEL = MIN_LEVEL;

/** The most recent answers kept in `recent`. */
export const RECENT_CAP = 200;

/** The melody levels `M1`–`M3` (`MELODY_LEVELS` of `levels.ts`; the guard is local, as the level one). */
const MAX_MELODY = 3;
/** The chord levels `C1`–`C5` (`CHORD_LEVELS` of `levels.ts`). */
const MAX_CHORD = 5;

const isNumberUpTo = (max: number) => (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
const isMelodyNumber = isNumberUpTo(MAX_MELODY);
const isChordNumber = isNumberUpTo(MAX_CHORD);

export function isFunctionalLevelNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= MIN_LEVEL && v <= MAX_LEVEL;
}

/** One logged answer. */
export interface RecentAnswer extends Answer {
  right: boolean;
  /** Local day (`YYYY-MM-DD`) it was given on, when known. */
  day?: string;
  /** The level the answer was given at (a valid level number), when known. */
  level?: number;
  /** Where the question note lay against the tonic (the wide register's mastery counts both), when known. */
  position?: Position;
}

/** The custom degree set (#139): its degrees in pitch order, and whether the exercise asks it. */
export interface CustomSet {
  degrees: DegreeId[];
  active: boolean;
}

function sanitizeCustom(raw: unknown): CustomSet | null {
  if (!isRecord(raw) || !Array.isArray(raw.degrees)) return null;
  const degrees = CHROMATIC_DEGREES.filter((degree) => (raw.degrees as unknown[]).includes(degree));
  return degrees.length >= MIN_CUSTOM_DEGREES ? { degrees, active: raw.active === true } : null;
}

export interface FunctionalData {
  level: number;
  history: FunctionalHistory;
  recent: RecentAnswer[];
  adaptive?: AdaptiveData;
  /** The Degrees practice; absent: `choose`. */
  practice?: Practice;
  /** Results per prompt (a melody counted once), next to `history`'s per-answer tallies; absent until the first prompt (review #09). */
  prompts?: PromptHistory;
  /** The sung rounds (`sung.ts`); absent until the first one. */
  sung?: SungResults;
  /** The melody level (1–`MAX_MELODY`); absent: single degrees. */
  melody?: number;
  /** The chord level (1–`MAX_CHORD`); absent: degrees or melodies. Never stored together with `melody`. */
  chord?: number;
  /** The custom degree set; absent: none chosen yet. */
  custom?: CustomSet;
}

export function emptyFunctionalData(): FunctionalData {
  return { level: DEFAULT_LEVEL, history: emptyHistory(), recent: [] };
}

function sanitizeRecent(raw: unknown): RecentAnswer[] {
  if (!Array.isArray(raw)) return [];
  const out: RecentAnswer[] = [];
  for (const e of raw as unknown[]) {
    if (!isRecord(e) || !isDegreeId(e.asked) || !isDegreeId(e.answered)) continue;
    if (!isMode(e.mode) || !isQuestionKind(e.kind)) continue;
    // `right` is derived, never trusted from storage.
    const entry: RecentAnswer = { asked: e.asked, answered: e.answered, right: isRight({ asked: e.asked, answered: e.answered }), mode: e.mode, kind: e.kind };
    if (typeof e.day === 'string' && isValidDayKey(e.day)) entry.day = e.day;
    if (isFunctionalLevelNumber(e.level)) entry.level = e.level;
    if (isPosition(e.position)) entry.position = e.position;
    out.push(entry);
  }
  return out.slice(-RECENT_CAP);
}

/** Validates the data read from localStorage: every field on its own, defaults for what is invalid. */
export function sanitizeFunctionalData(raw: unknown): FunctionalData {
  if (!isRecord(raw)) return emptyFunctionalData();
  const adaptive = sanitizeAdaptive(raw.adaptive);
  const sung = sanitizeSung(raw.sung, isFunctionalLevelNumber);
  const custom = sanitizeCustom(raw.custom);
  const prompts = sanitizePrompts(raw.prompts);
  return {
    level: isFunctionalLevelNumber(raw.level) ? raw.level : DEFAULT_LEVEL,
    history: sanitizeHistory(raw.history),
    recent: sanitizeRecent(raw.recent),
    ...(prompts && { prompts }),
    ...(adaptive && { adaptive }),
    ...(isPractice(raw.practice) && { practice: raw.practice }),
    ...(sung && { sung }),
    // One of the two (an older bundle cannot write both; a hand edit could): the chords win.
    ...(isChordNumber(raw.chord) ? { chord: raw.chord } : isMelodyNumber(raw.melody) && { melody: raw.melody }),
    ...(custom && { custom }),
  };
}

/** The adaptive data: the stored one, or what the recent log would have built, decayed to `now`. */
export function adaptiveOf(data: FunctionalData, now: Date): AdaptiveData {
  return data.adaptive ?? adaptiveFromRecent(data.recent, now);
}

/** Adds an answer to the log, dropping the oldest beyond `RECENT_CAP`. */
export function appendRecent(recent: readonly RecentAnswer[], entry: RecentAnswer): RecentAnswer[] {
  return [...recent, entry].slice(-RECENT_CAP);
}

/**
 * Records an answer given on `date` at `level`, on a question note in `position`: the day's tally under the degree asked,
 * and the recent log. A chord (#143) goes to the history only (D30): `level` and `position` are then unused.
 */
export function recordAnswer(data: FunctionalData, answer: Answer, date: Date, level?: number, position?: Position): FunctionalData {
  if (answer.kind === 'chord') return { ...data, history: recordInHistory(data.history, answer, date) };
  return {
    ...data,
    history: recordInHistory(data.history, answer, date),
    ...(isAdaptiveKind(answer.kind) && { adaptive: updateAdaptive(adaptiveOf(data, date), answer, date) }),
    recent: appendRecent(data.recent, { ...answer, right: isRight(answer), day: dayKey(date), ...(isFunctionalLevelNumber(level) && { level }), ...(position && { position }) }),
  };
}

/** Records a prompt answered on `date`: one result per degree, melody or chord, beside the per-answer tallies of `recordAnswer`. */
export function recordPrompt(data: FunctionalData, prompt: Prompt, date: Date): FunctionalData {
  return { ...data, prompts: recordInPrompts(data.prompts, prompt, date) };
}

/** Records a round sung on `date` at `level` (`sung.ts`): its stars under the degree asked, and the sung log. */
export function recordSung(data: FunctionalData, round: SungResult, date: Date, level?: number): FunctionalData {
  return { ...data, sung: recordSungRound(data.sung ?? emptySung(), round, date, level) };
}

/**
 * Chooses a numbered level (which switches the custom set off, keeping its degrees); an invalid one is ignored, and
 * choosing what is already chosen returns `data` itself (nothing to save).
 */
export function setLevel(data: FunctionalData, level: number): FunctionalData {
  if (!isFunctionalLevelNumber(level) || (level === data.level && !data.custom?.active)) return data;
  return { ...data, level, ...(data.custom?.active && { custom: { ...data.custom, active: false } }) };
}

/**
 * Chooses the custom set (#139): stores `degrees` (in pitch order; fewer than `MIN_CUSTOM_DEGREES` or an invalid id is
 * ignored) and makes it the active level. The same set, already active, returns `data` itself.
 */
export function setCustom(data: FunctionalData, degrees: readonly DegreeId[]): FunctionalData {
  const custom = sanitizeCustom({ degrees, active: true });
  if (!custom || (data.custom?.active && data.custom.degrees.join() === custom.degrees.join())) return data;
  return { ...data, custom };
}

/** Changes the Degrees practice; the same practice returns `data` itself (nothing to save). */
export function setPractice(data: FunctionalData, practice: Practice): FunctionalData {
  return practice === practiceOf(data) ? data : { ...data, practice };
}

/** Changes the melody level (`null`: single degrees) and leaves the chords; an invalid one is ignored, the same returns `data` itself. */
export function setMelody(data: FunctionalData, melody: number | null): FunctionalData {
  if ((melody === (data.melody ?? null) && data.chord === undefined) || (melody !== null && !isMelodyNumber(melody))) return data;
  const next = { ...data };
  delete next.chord;
  if (melody === null) delete next.melody;
  else next.melody = melody;
  return next;
}

/** Chooses the chords at a chord level, leaving the melodies; an invalid one is ignored, the same returns `data` itself. */
export function setChord(data: FunctionalData, chord: number): FunctionalData {
  if (chord === data.chord || !isChordNumber(chord)) return data;
  const next = { ...data, chord };
  delete next.melody;
  return next;
}

/** The Degrees practice: the stored one, `choose` by default. */
export function practiceOf(data: FunctionalData): Practice {
  return data.practice ?? 'choose';
}

/** The statistics reset: clears the history, the recent log, the adaptive data and the sung rounds, keeps the chosen level, custom set, practice, melody and chord level. */
export function resetProgress(data: FunctionalData): FunctionalData {
  return {
    level: data.level,
    history: emptyHistory(),
    recent: [],
    ...(data.practice && { practice: data.practice }),
    ...(data.melody && { melody: data.melody }),
    ...(data.chord && { chord: data.chord }),
    ...(data.custom && { custom: data.custom }),
  };
}

/** Days with at least one answer or sung round (local keys): what the day streak counts. */
export function functionalPracticeDays(data: FunctionalData): string[] {
  const days = practiceDays(data.history);
  return data.sung ? [...new Set([...days, ...sungDays(data.sung.history)])] : days;
}

/** Whether there is anything the reset would clear. */
export function hasProgress(data: FunctionalData): boolean {
  return data.recent.length > 0 || (data.sung?.recent.length ?? 0) > 0 || functionalPracticeDays(data).length > 0;
}
