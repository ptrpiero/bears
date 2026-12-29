/**
 * What was done today in Voice, for its home. A part is done once its ending is reached, also when no voice was heard: this
 * is not a practice day. Pure; the day is a parameter, so the home changes with it. Apart from `data.ts`, which is in the
 * startup bundle.
 */
import { VOICE_PARTS, type DoneDays, type VoiceData, type VoicePart } from './data';

/** The exercises, in the order they are suggested. */
export const EXERCISES = VOICE_PARTS.filter((part) => part !== 'warmUp');
export type ExerciseId = (typeof EXERCISES)[number];

/** The ending of `part` was reached on `day`. The same object when there is nothing to save. */
export function doneOn(data: VoiceData, part: VoicePart, day: string): VoiceData {
  return data.done[part] === day ? data : { ...data, done: { ...data.done, [part]: day } };
}

/** What the home suggests: the warm-up, then the first exercise not done yet, or null when all is done. */
export function nextPart(done: DoneDays, today: string): VoicePart | null {
  return VOICE_PARTS.find((part) => done[part] !== today) ?? null;
}
