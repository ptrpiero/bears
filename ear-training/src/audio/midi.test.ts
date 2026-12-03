import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './midi';

describe('midiToFrequency', () => {
  it('A4 (69) = 440 Hz', () => {
    expect(midiToFrequency(69)).toBe(440);
  });

  it('ottave raddoppiano/dimezzano la frequenza', () => {
    expect(midiToFrequency(81)).toBeCloseTo(880, 10);
    expect(midiToFrequency(57)).toBeCloseTo(220, 10);
  });

  it('valori di riferimento noti', () => {
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3); // C4
    expect(midiToFrequency(48)).toBeCloseTo(130.8128, 3); // C3
    expect(midiToFrequency(72)).toBeCloseTo(523.2511, 3); // C5
    expect(midiToFrequency(67)).toBeCloseTo(391.9954, 3); // G4
  });

  it('un semitono = rapporto 2^(1/12)', () => {
    expect(midiToFrequency(61) / midiToFrequency(60)).toBeCloseTo(2 ** (1 / 12), 12);
  });
});
