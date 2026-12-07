import { describe, expect, it } from 'vitest';
import { DICTIONARIES, LANGUAGES, resolveLanguage, translate } from './translations';

describe('translations', () => {
  it('both languages have the same keys', () => {
    expect(Object.keys(DICTIONARIES.en).sort()).toEqual(Object.keys(DICTIONARIES.it).sort());
  });

  it('the placeholders match across languages', () => {
    const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(DICTIONARIES.it) as (keyof typeof DICTIONARIES.it)[]) {
      expect(placeholders(DICTIONARIES.en[key]), key).toEqual(placeholders(DICTIONARIES.it[key]));
    }
  });

  it('English strings are translated: the same text in both languages only where it is meant to be', () => {
    // Names, units and words that are the same in both languages.
    const shared = new Set([
      'app.title', 'app.name', 'exercise.home', 'pager.piano', 'settings.volume', 'settings.durationValue', 'timbre.piano',
      'language.it', 'language.en', 'language.system', 'theme.system', 'settings.voiceRange', 'settings.guide',
      'voice.S', 'voice.A', 'voice.T', 'voice.B', 'voice.S.name', 'palette.lime', 'palette.pink', 'privacy.open',
      'privacy.title',
    ]);
    const same = (Object.keys(DICTIONARIES.it) as (keyof typeof DICTIONARIES.it)[]).filter(
      (key) => DICTIONARIES.en[key] === DICTIONARIES.it[key] && !shared.has(key),
    );
    expect(same).toEqual([]);
  });

  it('buttons for different actions start with different words', () => {
    // Start the exercise, start the tuner, go home, the two practices, play the question, record.
    const actions = [
      'start.begin', 'tuner.start', 'exercise.home', 'practice.choose', 'practice.sing', 'exercise.play', 'sing.record',
    ] as const;
    for (const language of LANGUAGES) {
      const firstWords = actions.map((key) => DICTIONARIES[language][key].toLowerCase().split(/\s+/)[0]);
      expect(new Set(firstWords).size, language).toBe(actions.length);
    }
  });

  it('resolves the language from the browser', () => {
    expect(resolveLanguage('system', ['it-IT', 'en'])).toBe('it');
    expect(resolveLanguage('system', ['en-US'])).toBe('en');
    expect(resolveLanguage('system', ['fr-FR'])).toBe('en');
    expect(resolveLanguage('system', [])).toBe('en');
    expect(resolveLanguage('it', ['en-US'])).toBe('it');
    expect(resolveLanguage('en', ['it-IT'])).toBe('en');
  });

  it('interpolates the parameters', () => {
    expect(translate('en', 'level.n', { n: 3 })).toBe('Level 3');
    expect(translate('it', 'level.n', { n: 3 })).toBe('Livello 3');
  });
});
