import { describe, expect, it } from 'vitest';
import { midiToFrequency } from '../audio/midi';
import { foldCents, frequencyToMidi, noteName } from './singing';

describe('cent e ottave', () => {
  it('converte frequenza e MIDI', () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(frequencyToMidi(midiToFrequency(52))).toBeCloseTo(52, 6);
  });

  it('foldCents riporta in (−600, 600]', () => {
    expect(foldCents(0)).toBe(0);
    expect(foldCents(1200)).toBe(0);
    expect(foldCents(-1200)).toBe(0);
    expect(foldCents(1250)).toBeCloseTo(50, 6);
    expect(foldCents(-1250)).toBeCloseTo(-50, 6);
    expect(foldCents(600)).toBe(600);
    expect(foldCents(-600)).toBe(600);
  });
});

describe('noteName', () => {
  it('in italiano e inglese', () => {
    expect(noteName(60, 'it')).toBe('Do4');
    expect(noteName(60, 'en')).toBe('C4');
    expect(noteName(61, 'it')).toBe('Do♯4');
    expect(noteName(40, 'en')).toBe('E2');
    expect(noteName(69, 'it')).toBe('La4');
  });
});
