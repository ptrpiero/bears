/** The notes Voice asks for, out of the player's range: never at its ends, where a voice strains. */
import type { NoteRange } from '../../../core/music/logic/voices';

/** Semitones kept free at each end of the range. */
const SAFE_MARGIN = 2;
/**
 * The fifth that the warm-up moves in (semitones), also the narrowest range there is: a narrow one gives up its margin before
 * this. The pattern of an exercise has a span of its own (`spanOf` in `pattern.ts`).
 */
export const PATTERN_SPAN = 7;
/** The start note, in semitones above the lowest: low, and not the lowest. */
const START_ABOVE_LOWEST = 4;
/** Hold's note, in semitones above the lowest. */
const HOLD_ABOVE_LOWEST = 9;

/** Where a view or a choice starts from while the player's voice is not known. */
export const MIDDLE_C = 60;
/** Where setting the range by hand starts when nothing is chosen yet. */
export const BLANK_RANGE: NoteRange = { low: MIDDLE_C - 6, high: MIDDLE_C + 6 };

/** A note to hear and to sing: when it begins and how long it is held (s, from the start of the sound it belongs to). */
export interface TimedNote {
  midi: number;
  at: number;
  duration: number;
}

/** `span`: how wide the pattern to sing in it is. */
export function safeRange({ low, high }: NoteRange, span = PATTERN_SPAN): NoteRange {
  const margin = Math.max(0, Math.min(SAFE_MARGIN, Math.floor((high - low - span) / 2)));
  return { low: low + margin, high: high - margin };
}

/** One easy note, never above the middle of the range. */
export function holdNote({ low, high }: NoteRange): number {
  return low + Math.min(HOLD_ABOVE_LOWEST, Math.floor((high - low) / 2));
}

/** Hold's note: the one the player chose, brought back inside when the range has changed since, or the usual one. */
export function easyNote(range: NoteRange, chosen: number | null): number {
  if (chosen === null) return holdNote(range);
  const { low, high } = safeRange(range);
  return Math.min(high, Math.max(low, chosen));
}

/**
 * The lowest note of a pattern as wide as `span` that has climbed `climbed` semitones from the start note. It stops where the
 * pattern reaches the top of the safe range; a narrow range lowers the start note until the pattern fits.
 */
export function startNote(range: NoteRange, climbed: number, span = PATTERN_SPAN): number {
  return Math.min(range.low + START_ABOVE_LOWEST + climbed, safeRange(range, span).high - span);
}
