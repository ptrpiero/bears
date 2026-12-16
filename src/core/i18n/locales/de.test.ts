import '../../../test/dictionaries';
import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, noteName } from '../format';
import { createT, pluralCategory, resolveLanguage, translatePlural } from '../translations';

describe('German (de)', () => {
  it('serves every German browser tag, regional variants included', () => {
    for (const tag of ['de', 'de-DE', 'de-AT', 'de-CH', 'de-LI', 'de-LU', 'DE', 'de_DE']) {
      expect(resolveLanguage('system', [tag]), tag).toBe('de');
    }
    expect(resolveLanguage('system', ['xx-XX', 'de-AT', 'en'])).toBe('de');
    expect(resolveLanguage('system', ['ja-JP', 'de'])).toBe('de');
    expect(resolveLanguage('system', ['en-US', 'de-DE'])).toBe('en');
    expect(resolveLanguage('de', ['it-IT'])).toBe('de');
  });

  it('names notes with H for the English B and scientific octave numbers', () => {
    expect(noteName(60, 'de')).toBe('C4');
    expect(noteName(61, 'de')).toBe('C♯4');
    expect(noteName(70, 'de')).toBe('B4');
    expect(noteName(70, 'de', 'sharp')).toBe('A♯4');
    expect(noteName(71, 'de')).toBe('H4');
    expect(noteName(47, 'de')).toBe('H2');
  });

  it('plurals: one for 1, other for every other count', () => {
    expect(pluralCategory('de', 1)).toBe('one');
    for (const n of [0, 2, 5, 21, 1_000_000]) expect(pluralCategory('de', n), String(n)).toBe('other');
    expect(translatePlural('de', 'app.dayStreak', 0)).toBe('0 Tage in Folge');
    expect(translatePlural('de', 'app.dayStreak', 1)).toBe('1 Tag in Folge');
    expect(translatePlural('de', 'app.dayStreak', 2)).toBe('2 Tage in Folge');
    expect(translatePlural('de', 'answers.semitone', 1)).toBe('1 Halbton');
    expect(createT('de').plural('stats.correct.sing', 3)).toBe('3 Sterne');
  });

  it('formats numbers with a decimal comma and a space before %', () => {
    expect(formatDecimal('de', 1.5, 1)).toBe('1,5');
    expect(formatDecimal('de', 2, 1)).toBe('2,0');
    expect(formatPercent('de', 85)).toBe('85 %');
    expect(formatPercent('de', 69.6)).toBe('70 %');
  });
});
