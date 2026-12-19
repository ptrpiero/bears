import { effectiveTolerance, singJudge } from './singing';
import { describe, expect, it } from 'vitest';
import { midiToFrequency } from '../../../shared/audio/midi';
import { foldCents, formatNote, frequencyToMidi, splitNoteName, type NoteNames } from './singing';

describe('cents and octaves', () => {
  it('converts between frequency and MIDI', () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(frequencyToMidi(midiToFrequency(52))).toBeCloseTo(52, 6);
  });

  it('foldCents brings into (−600, 600]', () => {
    expect(foldCents(0)).toBe(0);
    expect(foldCents(1200)).toBe(0);
    expect(foldCents(-1200)).toBe(0);
    expect(foldCents(1250)).toBeCloseTo(50, 6);
    expect(foldCents(-1250)).toBeCloseTo(-50, 6);
    expect(foldCents(600)).toBe(600);
    expect(foldCents(-600)).toBe(600);
  });
});

/** Note names of languages the app does not ship: the format must not depend on the shipped ones. */
const SOLFEGE: NoteNames = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const FRENCH: NoteNames = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const GERMAN: NoteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'];

describe('formatNote', () => {
  it('names the pitch class with the given names and the octave in scientific numbering', () => {
    expect(formatNote(60, SOLFEGE)).toBe('Do4');
    expect(formatNote(61, SOLFEGE)).toBe('Do♯4');
    expect(formatNote(67, SOLFEGE)).toBe('Sol4');
    expect(formatNote(63, FRENCH)).toBe('Ré♯4');
    expect(formatNote(71, GERMAN)).toBe('H4');
    expect(formatNote(59, GERMAN)).toBe('H3');
  });

  it('rounds to the nearest note and numbers octaves below MIDI 12 as negative', () => {
    expect(formatNote(60.4, GERMAN)).toBe('C4');
    expect(formatNote(60.6, GERMAN)).toBe('C♯4');
    expect(formatNote(0, GERMAN)).toBe('C-1');
    expect(formatNote(-1, GERMAN)).toBe('H-2');
  });
});

describe('splitNoteName', () => {
  it('splits pitch class and octave, whatever the names', () => {
    expect(splitNoteName('La♯4')).toEqual(['La♯', '4']);
    expect(splitNoteName('Do♯4')).toEqual(['Do♯', '4']);
    expect(splitNoteName('Sol4')).toEqual(['Sol', '4']);
    expect(splitNoteName('H4')).toEqual(['H', '4']);
    expect(splitNoteName('Ré♯4')).toEqual(['Ré♯', '4']);
    expect(splitNoteName('C-1')).toEqual(['C', '-1']);
  });

  it('is the inverse of formatNote for every note and set of names', () => {
    for (const names of [SOLFEGE, FRENCH, GERMAN]) {
      for (let midi = 0; midi <= 127; midi++) {
        const [name, octave] = splitNoteName(formatNote(midi, names));
        expect(name).toBe(names[midi % 12]);
        expect(Number(octave)).toBe(Math.floor(midi / 12) - 1);
      }
    }
  });
});

it('sets the F7 tolerance curve and preserves manual settings', () => {
  const levels = [1, 2, 3, 4, 5, 6, 7, 8] as const;
  expect(levels.map(level => effectiveTolerance('auto', level))).toEqual([35, 30, 30, 25, 25, 25, 20, 15]);
  expect(effectiveTolerance('auto', 'custom')).toBe(25);
  expect(effectiveTolerance('auto')).toBe(25);
  expect(levels.map(level => effectiveTolerance(40, level))).toEqual(Array(levels.length).fill(40));
  expect(levels.map(singJudge)).toEqual(['class', ...Array(7).fill('exact')]);
  expect(singJudge('custom')).toBe('exact');
});
