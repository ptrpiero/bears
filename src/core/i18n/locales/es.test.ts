import '../../../test/dictionaries';
import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, noteName } from '../format';
import { pluralCategory, resolveLanguage, translatePlural } from '../translations';

describe('Spanish (es)', () => {
  it('serves every Spanish-speaking browser, from Spain and Latin America', () => {
    for (const tag of ['es', 'es-ES', 'es-MX', 'es-AR', 'es-419', 'es-US', 'ES', 'es_CO']) {
      expect(resolveLanguage('system', [tag]), tag).toBe('es');
    }
    expect(resolveLanguage('system', ['xx-XX', 'es-CL', 'en'])).toBe('es');
    expect(resolveLanguage('system', ['en-US', 'es'])).toBe('en');
    expect(resolveLanguage('es', ['it-IT'])).toBe('es');
  });

  it('names the notes in solfège, with scientific octave numbers', () => {
    expect(noteName(60, 'es')).toBe('Do4');
    expect(noteName(61, 'es')).toBe('Do♯4');
    expect(noteName(67, 'es')).toBe('Sol4');
    expect(noteName(69, 'es')).toBe('La4');
    expect(noteName(71, 'es')).toBe('Si4');
    expect(noteName(40, 'es')).toBe('Mi2');
  });

  it('picks singular only for one', () => {
    expect(pluralCategory('es', 1)).toBe('one');
    for (const n of [0, 2, 5, 21]) expect(pluralCategory('es', n), String(n)).toBe('other');
    expect(translatePlural('es', 'app.dayStreak', 1)).toBe('Racha de 1 día');
    expect(translatePlural('es', 'app.dayStreak', 2)).toBe('Racha de 2 días');
    expect(translatePlural('es', 'stats.correct.sing', 0)).toBe('0 estrellas');
    expect(translatePlural('es', 'answers.semitone', 1)).toBe('1 semitono');
  });

  it('formats numbers with a decimal comma and a spaced percent sign', () => {
    expect(formatDecimal('es', 1.5, 1)).toBe('1,5');
    expect(formatDecimal('es', 0.8, 1)).toBe('0,8');
    expect(formatPercent('es', 85)).toBe('85 %');
    expect(formatPercent('es', 69.6)).toBe('70 %');
  });
});
