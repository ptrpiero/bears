/**
 * What Voice remembers on its own (storage key `ear-training-intervalli:voice`, v1). The range itself is in the shared
 * settings; `voiceSet` there can be true for the default Soprano nobody chose, so Voice keeps its own answer.
 *
 * - `rangeAnswered`: the range question was answered in Voice.
 * - `practiceDays`: the local days (`YYYY-MM-DD`) an ending was reached with the voice heard, for the shared streak.
 * - `done`: the last day the ending of each part was reached, heard or not. It is only for the home, never for the streak.
 * - `easyNote`: the note chosen for Hold a note (MIDI), or null for the usual one. `easyNote` in `notes.ts` keeps it in the range.
 * - `hold`: the goal of Hold a note (seconds) and the successful days towards the next (`growth.ts`).
 * - `arpeggio`: the same for the level of Arpeggios. The notes of each level are in `arpeggio.ts`.
 *
 * Validated field by field. A later field is added without a version bump: `sanitizeVoiceData` gives it its default.
 * A change is a function from data to data that returns the same object when there is nothing to save.
 */
import { isValidDayKey } from '../../../shared/logic/days';

/** What there is to do in Voice, in the order the home suggests it. */
export const VOICE_PARTS = ['warmUp', 'hold', 'arpeggio'] as const;
export type VoicePart = (typeof VOICE_PARTS)[number];
/** The last day (`YYYY-MM-DD`) each part was done, or null. */
export type DoneDays = Readonly<Record<VoicePart, string | null>>;

/** The seconds to hold in Hold a note, in order. */
export const HOLD_GOALS = [4, 7, 10] as const;
export type HoldGoal = (typeof HOLD_GOALS)[number];

/** The levels of Arpeggios, in order. */
export const ARPEGGIO_LEVELS = ['major', 'minor'] as const;
export type ArpeggioLevel = (typeof ARPEGGIO_LEVELS)[number];

/** Where the player is in an exercise that grows, and what counts towards the next offer. The rule is in `growth.ts`. */
export interface Growth<L> {
  /** The level or goal in use. */
  level: L;
  /** The successful days (`YYYY-MM-DD`) at this level since the last offer. */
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
}

export function firstGrowth<L>(levels: readonly L[]): Growth<L> {
  return { level: levels[0]!, successDays: [], stayedOn: null };
}

const NOT_DONE: DoneDays = { warmUp: null, hold: null, arpeggio: null };

export function emptyVoiceData(): VoiceData {
  return { rangeAnswered: false, practiceDays: [], done: NOT_DONE, easyNote: null, hold: firstGrowth(HOLD_GOALS), arpeggio: firstGrowth(ARPEGGIO_LEVELS) };
}

const isDay = (raw: unknown): raw is string => typeof raw === 'string' && isValidDayKey(raw);
const readDays = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter(isDay))] : []);

function readDone(raw: unknown): DoneDays {
  const done: Record<VoicePart, string | null> = { ...NOT_DONE };
  for (const part of VOICE_PARTS) {
    const day = (raw as Partial<Record<VoicePart, unknown>> | null | undefined)?.[part];
    if (isDay(day)) done[part] = day;
  }
  return done;
}

/** Days at a level that is not known say nothing about the first one: all starts over. */
export function sanitizeGrowth<L>(raw: unknown, levels: readonly L[]): Growth<L> {
  const { level, successDays, stayedOn } = (raw ?? {}) as Partial<Record<keyof Growth<L>, unknown>>;
  const known = levels.find((l) => l === level);
  if (known === undefined) return firstGrowth(levels);
  return { level: known, successDays: readDays(successDays), stayedOn: isDay(stayedOn) ? stayedOn : null };
}

export function sanitizeVoiceData(raw: unknown): VoiceData {
  const { rangeAnswered, practiceDays, done, easyNote, hold, arpeggio } = (raw ?? {}) as Partial<Record<keyof VoiceData, unknown>>;
  return {
    rangeAnswered: rangeAnswered === true,
    practiceDays: readDays(practiceDays),
    done: readDone(done),
    easyNote: Number.isInteger(easyNote) && (easyNote as number) >= 0 && (easyNote as number) <= 127 ? (easyNote as number) : null,
    hold: sanitizeGrowth(hold, HOLD_GOALS),
    arpeggio: sanitizeGrowth(arpeggio, ARPEGGIO_LEVELS),
  };
}

export function answerRange(data: VoiceData): VoiceData {
  return data.rangeAnswered ? data : { ...data, rangeAnswered: true };
}

export function practisedOn(data: VoiceData, day: string): VoiceData {
  return data.practiceDays.includes(day) ? data : { ...data, practiceDays: [...data.practiceDays, day] };
}

/** The ending of `part` was reached on `day`. */
export function doneOn(data: VoiceData, part: VoicePart, day: string): VoiceData {
  return data.done[part] === day ? data : { ...data, done: { ...data.done, [part]: day } };
}

/** Whether a reset would clear anything. A successful day is always a practice day too. */
export function hasProgress({ practiceDays, done }: VoiceData): boolean {
  return practiceDays.length > 0 || VOICE_PARTS.some((part) => done[part] !== null);
}

/** The reset of the statistics: every day goes; the levels, the easy note and the answer about the range stay. */
export function resetProgress(data: VoiceData): VoiceData {
  if (!hasProgress(data)) return data;
  const { rangeAnswered, easyNote, hold, arpeggio } = data;
  const cleared = { successDays: [], stayedOn: null };
  return { ...emptyVoiceData(), rangeAnswered, easyNote, hold: { ...hold, ...cleared }, arpeggio: { ...arpeggio, ...cleared } };
}
