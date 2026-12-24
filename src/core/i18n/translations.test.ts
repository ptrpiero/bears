import { describe, expect, it } from 'vitest';
import { COMPOUND_IDS } from '../intervals/logic/intervals';
import { PIANO_COMPOUND_STEPS } from '../music/logic/piano';
import { createT, DEFAULT_LANGUAGE, isLanguagePreference, LANGUAGE_CHOICES, LANGUAGE_NAMES, LANGUAGES, LOCALES, pluralCategory, resolveLanguage, translate, translatePlural, type Language, type PluralBase, type TranslationKey } from './translations';
import { DICTIONARIES } from '../../test/dictionaries';

const REFERENCE = DICTIONARIES.en;
const KEYS = Object.keys(REFERENCE) as TranslationKey[];
const OPTIONAL_CATEGORIES = ['zero', 'two', 'few', 'many'] as const;
const PLURAL_BASES = KEYS.filter((k) => k.endsWith('.other')).map((k) => k.slice(0, -'.other'.length));

/**
 * Per language, the keys whose text may equal the English one: names, units and words that are
 * the same in both. Every language but English needs an entry (the type enforces it).
 */
const SHARED: Record<Exclude<Language, 'en'>, readonly TranslationKey[]> = {
  it: [
    'app.name', 'functional.levelBadge', 'functional.levelHint', 'pager.piano', 'settings.volume', 'settings.durationValue', 'timbre.piano',
    'language.system', 'theme.system', 'settings.voiceRange', 'settings.guide', 'voice.S', 'voice.A', 'voice.T',
    'voice.B', 'voice.S.name', 'voice.arpeggio.done.one', 'voice.seconds', 'voice.warmUp.minutes', 'palette.lime', 'palette.pink', 'privacy.open', 'privacy.title',
  ],
  es: [
    'settings.toleranceManual',
    'app.name', 'functional.levelBadge', 'functional.levelHint', 'pager.piano', 'piano.plusOctaves', 'settings.durationValue', 'settings.timbre', 'timbre.piano',
    'language.system', 'theme.system', 'settings.voiceRange', 'settings.toleranceValue', 'sing.cents', 'stats.total',
    'voice.S', 'voice.T', 'voice.B', 'voice.S.name', 'voice.T.name', 'voice.seconds', 'voice.warmUp.minutes', 'palette.lime',
  ],
  fr: [
    'app.name', 'functional.levelBadge', 'functional.levelHint', 'start.practice', 'pager.piano', 'piano.plusOctaves', 'stats.answers', 'stats.score', 'stats.total', 'stats.section',
    'settings.volume', 'settings.durationValue', 'settings.timbre', 'timbre.piano', 'timbre.triangle', 'theme.system',
    'language.system', 'settings.voiceRange', 'settings.toleranceValue', 'voice.S', 'voice.A', 'voice.T', 'voice.B',
    'voice.S.name', 'voice.A.name', 'voice.note', 'voice.seconds', 'voice.warmUp.minutes', 'voice.hold.done.one', 'voice.hold.done.other', 'palette.lime', 'sing.aidGuideShort', 'sing.cents', 'interval.P8.name', 'interval.P8.short',
    'piano.compound.24', 'functional.melody.notes.one', 'functional.melody.notes.other',
  ],
  pt: [
    'settings.toleranceManual',
    'app.name', 'functional.levelBadge', 'functional.levelHint', 'pager.piano', 'settings.volume', 'settings.durationValue', 'settings.timbre', 'timbre.piano',
    'language.system', 'theme.system', 'settings.voiceRange', 'settings.toleranceValue', 'settings.guide',
    'voice.S', 'voice.T', 'voice.B', 'voice.S.name', 'voice.T.name', 'voice.seconds', 'voice.warmUp.minutes', 'palette.lime', 'stats.total', 'sing.cents',
  ],
  de: [
    'pager.train', 'keys.start', 'sing.prompt',
    'app.name', 'functional.levelBadge', 'functional.levelHint', 'settings.durationValue', 'language.system', 'theme.system', 'settings.voiceRange',
    'settings.guide', 'voice.S', 'voice.A', 'voice.T', 'voice.B', 'voice.T.name', 'voice.B.name', 'voice.seconds', 'palette.lime',
  ],
};

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('dictionaries', () => {
  it.each(LOCALES)('has distinct visible and spoken note names for both spellings in $id', locale => {
    const tuples = [locale.noteNames, locale.noteNamesFlat, locale.spokenNoteNames, locale.spokenNoteNamesFlat];
    for (const tuple of tuples) expect(new Set(tuple).size).toBe(12);
    for (const pc of [0, 2, 4, 5, 7, 9, 11]) {
      for (const tuple of tuples) expect(tuple[pc]).toBe(locale.noteNames[pc]);
    }
    for (const pc of [1, 3, 6, 8, 10]) {
      expect(locale.spokenNoteNames[pc]).not.toBe(locale.spokenNoteNamesFlat[pc]);
      expect(locale.spokenNoteNames[pc]).not.toMatch(/[♯♭#]/);
      expect(locale.spokenNoteNamesFlat[pc]).not.toMatch(/[♯♭#]/);
    }
    expect(DICTIONARIES[locale.id]['tuner.startLabel'].toLowerCase()).toContain(DICTIONARIES[locale.id]['tuner.start'].toLowerCase());
    const spelling = DICTIONARIES[locale.id]['settings.noteNamesHelp'];
    expect(spelling).toContain(locale.noteNames[1]);
    expect(spelling).toContain(locale.noteNamesFlat[1]);
  });

  it.each(LANGUAGES)('has the Piano-specific compound names in %s', language => {
    for (const semitones of PIANO_COMPOUND_STEPS) {
      expect(DICTIONARIES[language][`piano.compound.${semitones}`]).toBeTruthy();
    }
  });

  it.each(LANGUAGES)('has a name and abbreviation for each compound in %s', language => {
    for (const id of COMPOUND_IDS) {
      expect(DICTIONARIES[language][`interval.${id}.name`]).toBeTruthy();
      expect(DICTIONARIES[language][`interval.${id}.short`]).toBeTruthy();
    }
  });

  it.each(LANGUAGES)('uses complete sentences for listening feedback in %s', (language) => {
    expect(DICTIONARIES[language]['exercise.was']).toMatch(/^[^()]+: \{name\}, \{direction\}\.$/);
    expect(DICTIONARIES[language]['exercise.chosen']).toMatch(/^[^()]+: \{name\}\.$/);
  });

  it('every language has the keys of the reference (English), plus optional plural categories only', () => {
    for (const language of LANGUAGES) {
      const keys = Object.keys(DICTIONARIES[language]);
      const extra = keys.filter((k) => !(k in REFERENCE));
      expect(KEYS.filter((k) => !keys.includes(k)), language).toEqual([]);
      for (const key of extra) {
        const match = /^(.+)\.(\w+)$/.exec(key);
        expect(match && PLURAL_BASES.includes(match[1] as string), `${language} ${key}`).toBe(true);
        expect(OPTIONAL_CATEGORIES, `${language} ${key}`).toContain(match?.[2]);
      }
    }
  });

  it('every plural has both `.one` and `.other`', () => {
    expect(PLURAL_BASES.length).toBeGreaterThan(0);
    for (const base of PLURAL_BASES) expect(KEYS, base).toContain(`${base}.one`);
    for (const key of KEYS.filter((k) => k.endsWith('.one'))) expect(KEYS, key).toContain(`${key.slice(0, -4)}.other`);
  });

  it('the placeholders match across languages', () => {
    for (const language of LANGUAGES) {
      const dictionary = DICTIONARIES[language] as Readonly<Record<string, string>>;
      for (const [key, text] of Object.entries(dictionary)) {
        // An extra plural category has the placeholders of its `.other`.
        const referenceKey = (key in REFERENCE ? key : key.replace(/\.\w+$/, '.other')) as TranslationKey;
        const reference = REFERENCE[referenceKey];
        expect(placeholders(text), `${language} ${key}`).toEqual(placeholders(reference));
      }
    }
  });

  it('strings are translated: the same text as English only where it is meant to be', () => {
    for (const language of LANGUAGES) {
      if (language === 'en') continue;
      const shared = new Set<TranslationKey>(SHARED[language]);
      const same = KEYS.filter((key) => DICTIONARIES[language][key] === REFERENCE[key] && !shared.has(key));
      expect(same, language).toEqual([]);
      // The allowlist holds only keys that are really the same.
      const stale = [...shared].filter((key) => DICTIONARIES[language][key] !== REFERENCE[key]);
      expect(stale, language).toEqual([]);
    }
  });

  it('buttons for different actions start with different words', () => {
    // Start the exercise, start the tuner, go home, the two practices, play the question, record.
    const actions = [
      'start.begin', 'tuner.start', 'app.homeLabel', 'practice.choose', 'practice.sing', 'exercise.play', 'sing.record',
    ] as const;
    for (const language of LANGUAGES) {
      const firstWords = actions.map((key) => DICTIONARIES[language][key].toLowerCase().split(/\s+/)[0]);
      expect(new Set(firstWords).size, language).toBe(actions.length);
    }
  });

  it('every language has a unique id, its own name and a valid BCP 47 tag', () => {
    expect(new Set(LANGUAGES).size).toBe(LOCALES.length);
    expect(LANGUAGES).toContain(DEFAULT_LANGUAGE);
    for (const locale of LOCALES) {
      expect(LANGUAGE_NAMES[locale.id]).toBe(locale.name);
      expect(Intl.getCanonicalLocales(locale.tag), locale.id).toEqual([locale.tag]);
      expect(locale.browserTags.length, locale.id).toBeGreaterThan(0);
      for (const tag of locale.browserTags) expect(tag).toBe(tag.toLowerCase());
    }
  });
});

describe('language choices', () => {
  it('Auto first, then every language by its own name', () => {
    expect(LANGUAGE_CHOICES[0]).toBe('system');
    const languages = LANGUAGE_CHOICES.slice(1) as Language[];
    expect([...languages].sort()).toEqual([...LANGUAGES].sort());
    const names = languages.map((l) => LANGUAGE_NAMES[l]);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('only "system" and the languages are valid preferences', () => {
    for (const choice of LANGUAGE_CHOICES) expect(isLanguagePreference(choice)).toBe(true);
    for (const value of ['xx', 'IT', '', null, undefined, 1]) expect(isLanguagePreference(value)).toBe(false);
  });
});

describe('resolveLanguage', () => {
  it('an explicit preference wins over the browser', () => {
    expect(resolveLanguage('it', ['en-US'])).toBe('it');
    expect(resolveLanguage('en', ['it-IT'])).toBe('en');
  });

  it('maps regional and differently written tags to the supported language', () => {
    expect(resolveLanguage('system', ['it-IT', 'en'])).toBe('it');
    expect(resolveLanguage('system', ['it-CH'])).toBe('it');
    expect(resolveLanguage('system', ['IT'])).toBe('it');
    expect(resolveLanguage('system', ['it_IT'])).toBe('it');
    expect(resolveLanguage('system', ['en-US'])).toBe('en');
    expect(resolveLanguage('system', ['en-GB', 'it'])).toBe('en');
  });

  it('walks the browser list to the first supported language', () => {
    expect(resolveLanguage('system', ['xx-CH', 'it'])).toBe('it');
    expect(resolveLanguage('system', ['xx', 'yy-YY', 'it-IT', 'en'])).toBe('it');
    expect(resolveLanguage('system', ['', 'it'])).toBe('it');
  });

  it('falls back to English when no browser language is supported, or there is none', () => {
    expect(resolveLanguage('system', ['xx-XX'])).toBe('en');
    expect(resolveLanguage('system', ['xx', 'yy'])).toBe('en');
    expect(resolveLanguage('system', [])).toBe('en');
  });
});

describe('translate', () => {
  it('interpolates the parameters', () => {
    expect(translate('en', 'level.n', { n: 3 })).toBe('Level 3');
    expect(translate('it', 'level.n', { n: 3 })).toBe('Livello 3');
    expect(createT('it')('level.n', { n: 3 })).toBe('Livello 3');
  });
});

describe('plurals', () => {
  it('pick the category with Intl.PluralRules (the same as "n === 1" in Italian and English)', () => {
    for (const language of ['it', 'en'] as const) {
      expect(pluralCategory(language, 1)).toBe('one');
      for (const n of [0, 2, 3, 10, 21]) expect(pluralCategory(language, n), `${language} ${n}`).toBe('other');
    }
    expect(translatePlural('it', 'app.dayStreak', 1)).toBe('1 giorno di fila');
    expect(translatePlural('it', 'app.dayStreak', 0)).toBe('0 giorni di fila');
    expect(translatePlural('it', 'app.dayStreak', 2)).toBe('2 giorni di fila');
    expect(translatePlural('en', 'answers.semitone', 1)).toBe('1 semitone');
    expect(translatePlural('en', 'answers.semitone', 12)).toBe('12 semitones');
    expect(createT('it').plural('stats.correct.sing', 1)).toBe('1 stella');
  });

  it('fall back to `.other` when the language has no key for the category', () => {
    // Italian has a `many` category (round millions) but no `.many` keys.
    expect(pluralCategory('it', 1_000_000)).toBe('many');
    expect(translatePlural('it', 'stats.correct.sing', 1_000_000)).toBe('1000000 stelle');
  });

  it('use an extra category when the language has one', () => {
    const base: PluralBase = 'app.dayStreak';
    const dictionary = DICTIONARIES.it as Record<string, string>;
    dictionary[`${base}.many`] = '{n} (many)';
    try {
      expect(translatePlural('it', base, 1_000_000)).toBe('1000000 (many)');
      expect(translatePlural('it', base, 2)).toBe('2 giorni di fila');
    } finally {
      delete dictionary[`${base}.many`];
    }
  });

  it('extra parameters are interpolated too, and can override {n}', () => {
    expect(translatePlural('en', 'answers.semitone', 2, { n: 'two' })).toBe('two semitones');
  });
});
