import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, noteName } from './format';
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

  it('every language names 12 distinct pitch classes, with ♯ for the sharps and no digits', () => {
    for (const language of LANGUAGES) {
      const names = localeOf(language).noteNames;
      expect(new Set(names).size, language).toBe(12);
      for (const [i, name] of names.entries()) {
        expect(name, `${language} ${i}`).not.toMatch(/[\d#]/);
        expect(name.endsWith('♯'), `${language} ${name}`).toBe([1, 3, 6, 8, 10].includes(i));
      }
    }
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
