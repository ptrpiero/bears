/**
 * What Voice remembers on its own (storage key `ear-training-intervalli:voice`, v1). The range itself is in the shared
 * settings; `voiceSet` there can be true for the default Soprano nobody chose, so Voice keeps its own answer.
 *
 * - `rangeAnswered`: the range question was answered in Voice.
 * - `practiceDays`: the local days (`YYYY-MM-DD`) an ending was reached with the voice heard, for the shared streak.
 *
 * Validated field by field. A later field is added without a version bump: `sanitizeVoiceData` gives it its default.
 * A change is a function from data to data that returns the same object when there is nothing to save.
 */
import { isValidDayKey } from '../../../shared/logic/days';

export interface VoiceData {
  rangeAnswered: boolean;
  practiceDays: readonly string[];
}

export function emptyVoiceData(): VoiceData {
  return { rangeAnswered: false, practiceDays: [] };
}

export function sanitizeVoiceData(raw: unknown): VoiceData {
  const { rangeAnswered, practiceDays } = (raw ?? {}) as Partial<Record<keyof VoiceData, unknown>>;
  const days = Array.isArray(practiceDays) ? practiceDays.filter((day) => typeof day === 'string' && isValidDayKey(day)) : [];
  return { rangeAnswered: rangeAnswered === true, practiceDays: [...new Set(days as string[])] };
}

export function answerRange(data: VoiceData): VoiceData {
  return data.rangeAnswered ? data : { ...data, rangeAnswered: true };
}

export function practisedOn(data: VoiceData, day: string): VoiceData {
  return data.practiceDays.includes(day) ? data : { ...data, practiceDays: [...data.practiceDays, day] };
}
