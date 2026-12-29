import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, formatSignedCents, keyNote, noteName, spokenNoteName } from './format';
import { LANGUAGES, localeOf } from './translations';

describe('noteName', () => {
  it('in Italian and English', () => {
    expect(noteName(60, 'it')).toBe('Do4');
    expect(noteName(60, 'en')).toBe('C4');
    expect(noteName(61, 'it')).toBe('Do♯4');
    expect(noteName(40, 'en')).toBe('E2');
    expect(noteName(69, 'it')).toBe('La4');
    expect(noteName(71, 'en')).toBe('B4');
  });

  it('every language names 12 distinct pitch classes, C♯, E♭, F♯, A♭ and B♭ on the black keys (B in German) and no digits', () => {
    for (const language of LANGUAGES) {
      const names = localeOf(language).noteNames;
      expect(new Set(names).size, language).toBe(12);
      for (const [i, name] of names.entries()) {
        expect(name, `${language} ${i}`).not.toMatch(/[\d#]/);
        const symbol = [1, 6].includes(i) ? '♯' : [3, 8].includes(i) || (i === 10 && language !== 'de') ? '♭' : '';
        expect(/[♯♭]?$/.exec(name)?.[0], `${language} ${name}`).toBe(symbol);
      }
    }
  });
});

describe('keyNote', () => {
  it('names a key by its usual spelling: flats for the major keys on black notes but F♯, sharps for the minor ones but E♭ and B♭', () => {
    const names = (mode: 'major' | 'minor') => Array.from({ length: 12 }, (_, pc) => keyNote(60 + pc, mode, 'en').name);
    expect(names('major')).toEqual(['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']);
    expect(names('minor')).toEqual(['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']);
  });

  it('has no octave and is said in words, also where a key is not spelled like its note', () => {
    expect(keyNote(54, 'major', 'it')).toEqual({ name: 'Fa♯', spoken: 'Fa diesis' });
    expect(keyNote(61, 'major', 'it')).toEqual({ name: 'Re♭', spoken: 'Re bemolle' });
    expect(keyNote(61, 'major', 'de')).toEqual({ name: 'D♭', spoken: 'Des' });
    expect(keyNote(68, 'minor', 'de')).toEqual({ name: 'g♯', spoken: 'Gis' });
  });

  it('writes the minor keys of German in lower case', () => {
    expect(keyNote(57, 'minor', 'de').name).toBe('a');
    expect(keyNote(57, 'major', 'de').name).toBe('A');
  });
});

describe('number formatting', () => {
  it('decimals use the language separator', () => {
    expect(formatDecimal('it', 0.9, 1)).toBe('0,9');
    expect(formatDecimal('it', 1.5, 1)).toBe('1,5');
    expect(formatDecimal('en', 1.5, 1)).toBe('1.5');
    expect(formatDecimal('en', 2, 1)).toBe('2.0');
  });

  it('percentages: the same output as before in Italian and English, rounded', () => {
    for (const language of ['it', 'en'] as const) {
      expect(formatPercent(language, 85)).toBe('85%');
      expect(formatPercent(language, 0)).toBe('0%');
      expect(formatPercent(language, 100)).toBe('100%');
      expect(formatPercent(language, 69.6)).toBe('70%');
    }
  });
});

it.each(LANGUAGES)('uses one spelling and the scientific octave throughout the piano in %s', language => {
  const locale = localeOf(language);
  for (let midi = 21; midi <= 108; midi++) {
    const pc = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    expect(noteName(midi, language)).toBe(`${locale.noteNames[pc]}${octave}`);
    expect(spokenNoteName(midi, language)).toBe(`${locale.spokenNoteNames[pc]} ${octave}`);
  }
});

it('uses the agreed spellings, including B and H in German', () => {
  expect([61, 63, 66, 68, 70].map(midi => noteName(midi, 'en'))).toEqual(['C♯4', 'E♭4', 'F♯4', 'A♭4', 'B♭4']);
  expect(spokenNoteName(61, 'it')).toBe('Do diesis 4');
  expect(spokenNoteName(63, 'it')).toBe('Mi bemolle 4');
  expect(spokenNoteName(70, 'de')).toBe('B 4');
  expect(spokenNoteName(71, 'de')).toBe('H 4');
});

it.each(LANGUAGES)('formats signed whole cents using the numbering locale in %s', language => {
  const expected = new Intl.NumberFormat(localeOf(language).tag, { signDisplay: 'exceptZero', maximumFractionDigits: 0 });
  expect([-12, 0, 7].map(cents => formatSignedCents(language, cents))).toEqual([-12, 0, 7].map(cents => expected.format(cents)));
  expect(formatSignedCents(language, -0.1)).toBe('0');
});
