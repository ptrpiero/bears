import { describe, expect, it } from 'vitest';
import { formatDecimal, formatPercent, noteName } from '../format';
import { pluralCategory, resolveLanguage, translate, translatePlural } from '../translations';
import { DICTIONARIES } from '../../../test/dictionaries';

describe('French (fr)', () => {
  it('serves every French browser tag', () => {
    for (const tag of ['fr', 'fr-FR', 'fr-BE', 'fr-CA', 'fr-CH', 'fr-LU', 'FR', 'fr_FR']) {
      expect(resolveLanguage('system', [tag]), tag).toBe('fr');
    }
    expect(resolveLanguage('system', ['xx-XX', 'fr-CA', 'en'])).toBe('fr');
    expect(resolveLanguage('system', ['ja-JP', 'fr'])).toBe('fr');
    expect(resolveLanguage('system', ['en-GB', 'fr-FR'])).toBe('en');
    expect(resolveLanguage('fr', ['it-IT'])).toBe('fr');
  });

  it('names notes in solfège, with scientific octave numbers (middle C = Do4)', () => {
    expect(noteName(60, 'fr')).toBe('Do4');
    expect(noteName(61, 'fr')).toBe('Do♯4');
    expect(noteName(62, 'fr')).toBe('Ré4');
    expect(noteName(69, 'fr')).toBe('La4');
    expect(noteName(71, 'fr')).toBe('Si4');
    expect(noteName(40, 'fr')).toBe('Mi2');
  });

  it('treats 0 and 1 as singular', () => {
    expect(pluralCategory('fr', 0)).toBe('one');
    expect(pluralCategory('fr', 1)).toBe('one');
    expect(pluralCategory('fr', 2)).toBe('other');
    expect(translatePlural('fr', 'sing.stars', 0)).toBe('0 étoile sur 3 disponible');
    expect(translatePlural('fr', 'sing.stars', 1)).toBe('1 étoile sur 3 disponible');
    expect(translatePlural('fr', 'sing.stars', 2)).toBe('2 étoiles sur 3 disponibles');
    expect(translatePlural('fr', 'answers.semitone', 1)).toBe('1 demi-ton');
    expect(translatePlural('fr', 'answers.semitone', 12)).toBe('12 demi-tons');
    expect(translatePlural('fr', 'app.dayStreak', 5)).toBe('5 jours d’affilée');
  });

  it('formats numbers with a decimal comma and a space before %', () => {
    expect(formatDecimal('fr', 1.5, 1)).toBe('1,5');
    expect(formatDecimal('fr', 2, 1)).toBe('2,0');
    expect(formatPercent('fr', 85)).toMatch(/^85[\u00a0\u202f]%$/);
    expect(formatPercent('fr', 69.6)).toMatch(/^70[\u00a0\u202f]%$/);
  });

  it('keeps a narrow no-break space before high punctuation', () => {
    expect(translate('fr', 'exercise.correct')).toBe('Bonne réponse\u202f!');
    expect(translate('fr', 'exercise.question')).toBe('Quel est cet intervalle\u202f?');
    expect(translate('fr', 'level.n', { n: 3 })).toBe('Niveau 3');
  });

  it('uses French typography in every string', () => {
    for (const [key, text] of Object.entries(DICTIONARIES.fr)) {
      // A narrow no-break space before ! ? ; : and inside « », never a plain or missing one.
      expect(text, key).not.toMatch(/(^|[^\u202f])[!?;:]/);
      expect(text, key).not.toMatch(/«(?!\u202f)|(?<!\u202f)»/);
      // Typographic apostrophe and quotes.
      expect(text, key).not.toMatch(/['"“”]/);
    }
  });
});
