/** Synchronous language metadata, with English available at startup and other dictionaries loaded on demand. */
import en from './locales/en';
import { LOCALE_METADATA } from './localeMetadata';
import type { Dictionary, Locale, PluralBase, PluralCategory, TranslationKey } from './types';

export type Language = keyof typeof LOCALE_METADATA;
export type LanguagePreference = 'system' | Language;
export type { Dictionary, Locale, PluralBase, PluralCategory, TranslationKey } from './types';

export const DEFAULT_LANGUAGE: Language = 'en';
export const LANGUAGES = Object.keys(LOCALE_METADATA) as readonly Language[];
export const LOCALES = Object.values(LOCALE_METADATA);

const loadDictionary = {
  de: () => import('./locales/de'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  it: () => import('./locales/it'),
  pt: () => import('./locales/pt'),
};

/** Typed as complete: a view that shows a string outside the startup part imports its module, which adds it here first. */
const english = { ...en.dictionary } as Dictionary;
const dictionaries = new Map<Language, Dictionary>([['en', english]]);
const pending = new Map<Language, Promise<void>>();

/** Adds the English strings of some lazy views (`locales/en.<views>.ts`). */
export function registerEnglish(strings: Partial<Dictionary>): void {
  Object.assign(english, strings);
}

export function registerLocale(locale: Locale<Language>): void {
  dictionaries.set(locale.id, locale.dictionary);
}

export function isLocaleLoaded(language: Language): boolean {
  return dictionaries.has(language);
}

export function loadLocale(language: Language): Promise<void> {
  if (language === 'en' || isLocaleLoaded(language)) return Promise.resolve();
  const existing = pending.get(language);
  if (existing) return existing;
  const request = loadDictionary[language]().then(module => registerLocale(module.default))
    .finally(() => pending.delete(language));
  pending.set(language, request);
  return request;
}

function dictionaryOf(language: Language): Dictionary {
  return dictionaries.get(language) ?? english;
}

/** Each language's own name (endonym): the same in every UI language. */
export const LANGUAGE_NAMES = Object.fromEntries(LOCALES.map((l) => [l.id, l.name])) as Record<Language, string>;

/** Choices offered to the user: 'system' ("Auto", the default) follows the browser; then the languages by name. */
export const LANGUAGE_CHOICES: readonly LanguagePreference[] = [
  'system',
  ...[...LANGUAGES].sort((a, b) => LANGUAGE_NAMES[a].localeCompare(LANGUAGE_NAMES[b], 'en')),
];

export function localeOf(language: Language): Omit<Locale<Language>, 'dictionary'> {
  return LOCALE_METADATA[language];
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || (LANGUAGES as readonly unknown[]).includes(value);
}

/** The supported language for one browser tag (`it-CH` → `it`), if any: a full tag wins over a primary subtag. */
function matchTag(tag: string): Language | undefined {
  const lower = tag.trim().toLowerCase().replace(/_/g, '-');
  if (!lower) return undefined;
  const primary = lower.split('-')[0] as string;
  return (
    LOCALES.find((l) => l.browserTags.includes(lower))?.id ?? LOCALES.find((l) => l.browserTags.includes(primary))?.id
  );
}

/**
 * Effective language: the preference, or the first browser language (in the browser's order) that
 * is supported, regional tags included (`['de-CH', 'it-IT']` → `it`); English when none is.
 */
export function resolveLanguage(preference: LanguagePreference, browserLanguages: readonly string[]): Language {
  if (preference !== 'system') return preference;
  for (const tag of browserLanguages) {
    const match = matchTag(tag);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}

type Params = Record<string, string | number>;

function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function translate(language: Language, key: TranslationKey, params?: Params): string {
  return interpolate(dictionaryOf(language)[key], params);
}

const pluralRules = new Map<Language, Intl.PluralRules>();

/** CLDR plural category of `n` in the language (`Intl.PluralRules`; `other` for 0 with `zeroIsOther`). */
export function pluralCategory(language: Language, n: number): PluralCategory {
  if (n === 0 && localeOf(language).zeroIsOther) return 'other';
  let rules = pluralRules.get(language);
  if (!rules) {
    rules = new Intl.PluralRules(localeOf(language).tag);
    pluralRules.set(language, rules);
  }
  return rules.select(n) as PluralCategory;
}

/**
 * A plural message: `<base>.<category>` for `n` in the language, or `<base>.other` when the
 * language has no key for that category. `{n}` is `n` unless `params` sets it.
 */
export function translatePlural(language: Language, base: PluralBase, n: number, params?: Params): string {
  const dictionary = dictionaryOf(language) as Readonly<Partial<Record<string, string>>>;
  const text = dictionary[`${base}.${pluralCategory(language, n)}`] ?? dictionaryOf(language)[`${base}.other`];
  return interpolate(text, { n, ...params });
}

/** Translation function of one language: `t(key, params)`, and `t.plural(base, n, params)` for plurals. */
export interface TFunction {
  (key: TranslationKey, params?: Params): string;
  plural: (base: PluralBase, n: number, params?: Params) => string;
}

export function createT(language: Language): TFunction {
  return Object.assign((key: TranslationKey, params?: Params) => translate(language, key, params), {
    plural: (base: PluralBase, n: number, params?: Params) => translatePlural(language, base, n, params),
  });
}
