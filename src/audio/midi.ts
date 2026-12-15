/** Pitch uses twelve-tone equal temperament. MIDI 69 is A4 at 440 Hz and each semitone multiplies frequency by the twelfth root of two. */
export const A4_MIDI = 69;
export const A4_FREQUENCY = 440;

/** f = 440 · 2^((n − 69) / 12) */
export function midiToFrequency(midi: number): number {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / 12);
}
