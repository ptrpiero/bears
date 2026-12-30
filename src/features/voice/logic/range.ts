/** The one range Voice works in, out of the shared settings and of what Voice remembers. */
import { singingRange, type NoteRange, type Voice } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';

/** An answer to the range question, in the shared settings. */
export type RangeAnswer = Pick<Settings, 'voices' | 'measuredRange'>;

/**
 * The player's range, or null while it has to be asked: neither measured nor one voice type the player chose, anywhere in
 * the app or (`answered`) in Voice. Several voice types are never merged into one range.
 */
export function voiceRange(settings: RangeAnswer & Pick<Settings, 'voiceChosen'>, answered: boolean): NoteRange | null {
  const chosen = answered || settings.voiceChosen;
  return settings.measuredRange || (chosen && settings.voices.length === 1) ? singingRange(settings) : null;
}

/** What can be chosen: one voice type, or the player's own measured range. */
export type RangeChoice = Voice | 'mine';

/**
 * What the question starts from: the measured range, or the one voice type saved. Nothing with several, and nothing for the
 * default voice nobody chose, so that a bass is never one tap away from a soprano's notes.
 */
export function firstChoice({ measuredRange, voices, voiceSet }: Pick<Settings, 'measuredRange' | 'voices' | 'voiceSet'>): RangeChoice | null {
  if (measuredRange) return 'mine';
  return (voiceSet && voices.length === 1 && voices[0]) || null;
}
