/**
 * Registry of the UI languages: each one lives in its own module in `locales/`, exporting a single
 * `Locale` object (dictionary, endonym, BCP 47 tag, browser tags, note names; see `types.ts`).
 * Everything else (the `Language` type, the picker, browser resolution, `<html lang>`, plurals,
 * number formatting, storage validation) follows from `LOCALES`.
 *
 * To add a language:
 * 1. Create `locales/<id>.ts` (copy `locales/it.ts`): a `Locale<'<id>'>` with every string of the
 *    English dictionary translated (a missing key fails the build), every plural with `.one` and
 *    `.other` plus any extra category the language needs (`.zero`, `.two`, `.few`, `.many`), its
 *    endonym, tag, browser tags and note names.
 * 2. Import it below and add it to `LOCALES` (the order does not matter: the picker sorts by name).
 * 3. Add its entry to `SHARED` in `translations.test.ts`: the keys allowed to equal English.
 */
import de from './locales/de';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import it from './locales/it';
import pt from './locales/pt';
import type { Dictionary, Locale, PluralBase, PluralCategory, TranslationKey } from './types';

export const LOCALES = [en, de, es, fr, it, pt] as const;

export type Language = (typeof LOCALES)[number]['id'];
export type LanguagePreference = 'system' | Language;
export type { Dictionary, Locale, PluralBase, PluralCategory, TranslationKey } from './types';

/** The default language, and the fallback when no browser language is supported. */
export const DEFAULT_LANGUAGE: Language = 'en';

export const LANGUAGES: readonly Language[] = LOCALES.map((l) => l.id);

const BY_ID = Object.fromEntries(LOCALES.map((l) => [l.id, l])) as Record<Language, Locale<Language>>;

export const DICTIONARIES = Object.fromEntries(LOCALES.map((l) => [l.id, l.dictionary])) as Record<
  Language,
  Dictionary
>;

/** Each language's own name (endonym): the same in every UI language. */
export const LANGUAGE_NAMES = Object.fromEntries(LOCALES.map((l) => [l.id, l.name])) as Record<Language, string>;

/** Choices offered to the user: 'system' ("Auto", the default) follows the browser; then the languages by name. */
export const LANGUAGE_CHOICES: readonly LanguagePreference[] = [
  'system',
  ...[...LANGUAGES].sort((a, b) => LANGUAGE_NAMES[a].localeCompare(LANGUAGE_NAMES[b], 'en')),
];

export function localeOf(language: Language): Locale<Language> {
  return BY_ID[language];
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
  return interpolate(DICTIONARIES[language][key], params);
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
  const dictionary = DICTIONARIES[language] as Readonly<Partial<Record<string, string>>>;
  const text = dictionary[`${base}.${pluralCategory(language, n)}`] ?? DICTIONARIES[language][`${base}.other`];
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
