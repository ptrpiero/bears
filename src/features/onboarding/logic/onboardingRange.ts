/** Validates measured endpoints against the supported pitch and span limits of the onboarding range check. */
import { MIN_MEASURED_SPAN, type NoteRange } from '../../../core/music/logic/voices';

export const RANGE_FLOOR = 38;
export const RANGE_CEIL = 86;
export const RANGE_MAX_WIDTH = 30;

type RangeIssue = 'onboarding.rangeInverted' | 'onboarding.rangeNarrow' | 'onboarding.rangeWide';
type RangeCheck = { range: NoteRange } | { message: RangeIssue; confirm: number | null };

/** Check measured endpoints, retaining the user's low note when they need to retry the high one. */
export function checkMeasuredRange(lowMidi: number, highMidi: number, confirmation: number | null): RangeCheck {
  const low = Math.round(lowMidi);
  const high = Math.round(highMidi);
  const width = high - low;
  if (width <= 0) return { message: 'onboarding.rangeInverted', confirm: null };
  if (width < MIN_MEASURED_SPAN) return { message: 'onboarding.rangeNarrow', confirm: null };
  if (width > RANGE_MAX_WIDTH) {
    if (confirmation === null) return { message: 'onboarding.rangeWide', confirm: highMidi };
    const distance = Math.abs(highMidi - confirmation) * 100;
    // An octave disagreement needs a plausible width. Nearby confirmation or a genuinely new reading is accepted.
    if (distance >= 1050 && distance <= 1350) return { message: 'onboarding.rangeWide', confirm: highMidi };
  }
  return { range: { low, high } };
}
