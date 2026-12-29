import type { TranslationKey } from '../../../core/i18n/translations';

/** The word for a turn landed `octave` octaves from its notes: it counts all the same. Null in their own octave. */
export function octaveWord(octave: number): TranslationKey | null {
  if (octave === 0) return null;
  return octave === -1 ? 'voice.octaveBelow' : octave === 1 ? 'voice.octaveAbove' : 'voice.octaves';
}
