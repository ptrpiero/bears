/**
 * What Voice remembers on its own (storage key `ear-training-intervalli:voice`, v1). The range itself is in the shared
 * settings; `voiceSet` there can be true for the default Soprano nobody chose, so Voice keeps its own answer.
 *
 * - `rangeAnswered`: the range question was answered in Voice. A voice chosen anywhere is `voiceChosen` in the shared settings.
 * - `practiceDays`: the local days (`YYYY-MM-DD`) an ending was reached with the voice heard, for the shared streak.
 * - `done`: the last day the ending of each part was reached, heard or not. It is only for the home, never for the streak.
 * - `easyNote`: the note chosen for Hold a note (MIDI), or null for the usual one. `easyNote` in `notes.ts` keeps it in the range.
 * - `hold`: the goal of Hold a note (seconds) and the successful days towards the next (`growth.ts`).
 * - `arpeggio`, `leaps`: the same for the level of Arpeggios and of Leaps. The notes of each level are in `arpeggio.ts` and
 *   `leaps.ts`.
 *
 * Validated field by field. A later field is added without a version bump: `sanitizeVoiceData` gives it its default.
 * A change is a function from data to data that returns the same object when there is nothing to save.
 */
import { isValidDayKey } from '../../../shared/logic/days';

/** What there is to do in Voice, in the order the home suggests it. */
export const VOICE_PARTS = ['warmUp', 'hold', 'scale', 'arpeggio', 'leaps'] as const;
export type VoicePart = (typeof VOICE_PARTS)[number];
/** The last day (`YYYY-MM-DD`) each part was done; a part never done is left out. */
export type DoneDays = Readonly<Partial<Record<VoicePart, string>>>;

/** The seconds to hold in Hold a note, in order. */
export const HOLD_GOALS = [4, 7, 10] as const;
export type HoldGoal = (typeof HOLD_GOALS)[number];

/** The levels of Arpeggios, in order: the last four are the first and the second inversion. */
export const ARPEGGIO_LEVELS = ['major', 'minor', 'majorFirst', 'minorFirst', 'majorSecond', 'minorSecond'] as const;
export type ArpeggioLevel = (typeof ARPEGGIO_LEVELS)[number];

/** The levels of Leaps, in order: the interval sung. */
export const LEAP_LEVELS = ['fourths', 'fifths'] as const;
export type LeapLevel = (typeof LEAP_LEVELS)[number];

/** Where the player is in an exercise that grows, and what counts towards the next offer. The rule is in `growth.ts`. */
export interface Growth<L> {
  /** The goal or level in use. */
  current: L;
  /** The successful days (`YYYY-MM-DD`) at `current` since the last offer. */
  successDays: readonly string[];
  /** The last day counted by an offer that was answered with "Stay here": it does not count again. */
  stayedOn: string | null;
}

export interface VoiceData {
  rangeAnswered: boolean;
  practiceDays: readonly string[];
  done: DoneDays;
  easyNote: number | null;
  hold: Growth<HoldGoal>;
  arpeggio: Growth<ArpeggioLevel>;
  leaps: Growth<LeapLevel>;
}

export function firstGrowth<L>(ladder: readonly L[]): Growth<L> {
  return { current: ladder[0]!, successDays: [], stayedOn: null };
}

export function emptyVoiceData(): VoiceData {
  return { rangeAnswered: false, practiceDays: [], done: {}, easyNote: null, hold: firstGrowth(HOLD_GOALS), arpeggio: firstGrowth(ARPEGGIO_LEVELS), leaps: firstGrowth(LEAP_LEVELS) };
}

const isDay = (raw: unknown): raw is string => typeof raw === 'string' && isValidDayKey(raw);
const readDays = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter(isDay))] : []);

const readDone = (raw: unknown): DoneDays =>
  Object.fromEntries(VOICE_PARTS.map((part) => [part, (raw as DoneDays | null | undefined)?.[part]]).filter(([, day]) => isDay(day)));

/** Days at something that is not on the ladder say nothing about the first one: all starts over. */
export function sanitizeGrowth<L>(raw: unknown, ladder: readonly L[]): Growth<L> {
  const { current, successDays, stayedOn } = (raw ?? {}) as Partial<Record<keyof Growth<L>, unknown>>;
  const known = ladder.find((l) => l === current);
  if (known === undefined) return firstGrowth(ladder);
  return { current: known, successDays: readDays(successDays), stayedOn: isDay(stayedOn) ? stayedOn : null };
}

export function sanitizeVoiceData(raw: unknown): VoiceData {
  const { rangeAnswered, practiceDays, done, easyNote, hold, arpeggio, leaps } = (raw ?? {}) as Partial<Record<keyof VoiceData, unknown>>;
  return {
    rangeAnswered: rangeAnswered === true,
    practiceDays: readDays(practiceDays),
    done: readDone(done),
    easyNote: Number.isInteger(easyNote) && (easyNote as number) >= 0 && (easyNote as number) <= 127 ? (easyNote as number) : null,
    hold: sanitizeGrowth(hold, HOLD_GOALS),
    arpeggio: sanitizeGrowth(arpeggio, ARPEGGIO_LEVELS),
    leaps: sanitizeGrowth(leaps, LEAP_LEVELS),
  };
}

export function answerRange(data: VoiceData): VoiceData {
  return data.rangeAnswered ? data : { ...data, rangeAnswered: true };
}

export function practisedOn(data: VoiceData, day: string): VoiceData {
  return data.practiceDays.includes(day) ? data : { ...data, practiceDays: [...data.practiceDays, day] };
}

/** Whether a reset would clear anything. A successful day is always a practice day too. */
export const hasProgress = ({ practiceDays, done }: VoiceData): boolean => practiceDays.length + Object.keys(done).length > 0;

/** The reset of the statistics: every day goes; the levels, the easy note and the answer about the range stay. */
export function resetProgress(data: VoiceData): VoiceData {
  const { rangeAnswered, easyNote, hold, arpeggio, leaps } = data;
  return hasProgress(data) ? {
    ...emptyVoiceData(), rangeAnswered, easyNote,
    hold: firstGrowth([hold.current]), arpeggio: firstGrowth([arpeggio.current]), leaps: firstGrowth([leaps.current]),
  } : data;
}
