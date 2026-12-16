import '../../../test/dictionaries';
import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, noteName } from '../format';
import { createT, localeOf, pluralCategory, resolveLanguage, translatePlural } from '../translations';

describe('Portuguese (pt)', () => {
  it('is Brazilian Portuguese', () => {
    expect(localeOf('pt').tag).toBe('pt-BR');
    expect(localeOf('pt').name).toBe('Português');
  });

  it('serves every Portuguese browser tag, Brazilian and European', () => {
    for (const tag of ['pt', 'pt-BR', 'pt-PT', 'pt-AO', 'pt-MZ', 'PT-br', 'pt_BR']) {
      expect(resolveLanguage('system', [tag]), tag).toBe('pt');
    }
  });

  it('is picked after an unsupported first language, and an explicit preference wins', () => {
    expect(resolveLanguage('system', ['xx-XX', 'pt-BR', 'en'])).toBe('pt');
    expect(resolveLanguage('system', ['xx', 'pt-PT'])).toBe('pt');
    expect(resolveLanguage('system', ['en-US', 'pt-BR'])).toBe('en');
    expect(resolveLanguage('pt', ['it-IT'])).toBe('pt');
    expect(resolveLanguage('en', ['pt-BR'])).toBe('en');
  });

  it('names the notes in solfège, with scientific octave numbers', () => {
    expect(noteName(60, 'pt')).toBe('Dó4');
    expect(noteName(61, 'pt')).toBe('Dó♯4');
    expect(noteName(62, 'pt')).toBe('Ré4');
    expect(noteName(65, 'pt')).toBe('Fá4');
    expect(noteName(69, 'pt')).toBe('Lá4');
    expect(noteName(71, 'pt')).toBe('Si4');
    expect(noteName(40, 'pt')).toBe('Mi2');
  });

  it('takes the singular for 0 and 1, the plural from 2', () => {
    expect(pluralCategory('pt', 0)).toBe('other'); // zeroIsOther: "0 estrelas", not CLDR's singular
    expect(pluralCategory('pt', 1)).toBe('one');
    expect(pluralCategory('pt', 2)).toBe('other');
    expect(translatePlural('pt', 'answers.semitone', 1)).toBe('1 semitom');
    expect(translatePlural('pt', 'answers.semitone', 2)).toBe('2 semitons');
    expect(translatePlural('pt', 'stats.correct.sing', 0)).toBe('0 estrelas');
    expect(translatePlural('pt', 'stats.correct.sing', 5)).toBe('5 estrelas');
    expect(createT('pt').plural('app.dayStreak', 1)).toBe('Sequência de 1 dia');
    expect(createT('pt').plural('app.dayStreak', 3)).toBe('Sequência de 3 dias');
  });

  it('falls back to `.other` for round millions (the `many` category)', () => {
    expect(pluralCategory('pt', 1_000_000)).toBe('many');
    expect(translatePlural('pt', 'stats.correct.choose', 1_000_000)).toBe('1000000 acertos');
  });

  it('formats numbers with a decimal comma and percent without a space', () => {
    expect(formatDecimal('pt', 0.8, 1)).toBe('0,8');
    expect(formatDecimal('pt', 1.5, 1)).toBe('1,5');
    expect(formatPercent('pt', 85)).toBe('85%');
    expect(formatPercent('pt', 69.6)).toBe('70%');
  });
});
