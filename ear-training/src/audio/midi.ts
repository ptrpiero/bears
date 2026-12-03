export const A4_MIDI = 69;
export const A4_FREQUENCY = 440;

/** f = 440 · 2^((n − 69) / 12) */
export function midiToFrequency(midi: number): number {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / 12);
}
