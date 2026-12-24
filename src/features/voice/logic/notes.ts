/** The notes Voice asks for, out of the player's range: never at its ends, where a voice strains. */
import type { NoteRange } from '../../../core/music/logic/voices';

/** Semitones kept free at each end of the range. */
const SAFE_MARGIN = 2;
/** The widest pattern, an arpeggio or a scale (semitones): a narrow range gives up its margin before this. */
const PATTERN_SPAN = 7;
/** Hold's note, in semitones above the lowest. */
const HOLD_ABOVE_LOWEST = 9;

export function safeRange({ low, high }: NoteRange): NoteRange {
  const margin = Math.max(0, Math.min(SAFE_MARGIN, Math.floor((high - low - PATTERN_SPAN) / 2)));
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
