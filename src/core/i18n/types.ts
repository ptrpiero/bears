/**
 * Types shared by the language modules (`locales/*.ts`) and the registry (`translations.ts`).
 * English (`locales/en.ts` and its lazy parts `locales/en.<views>.ts`) is the reference: its keys define
 * `TranslationKey`, and every other language is typed against it, so a missing or misspelt key fails the build.
 */
import type { NoteNames } from '../singing/logic/singing';
import type { dictionary as startup } from './locales/en';
import type { dictionary as onboardingViews } from './locales/en.onboarding';
import type { dictionary as settingsViews } from './locales/en.settings';
import type { dictionary as statsViews } from './locales/en.stats';
import type { dictionary as voiceViews } from './locales/en.voice';

type StartupKey = keyof typeof startup;
export type TranslationKey = StartupKey | keyof typeof onboardingViews | keyof typeof settingsViews | keyof typeof statsViews | keyof typeof voiceViews;

/** CLDR plural categories, as returned by `Intl.PluralRules.select()`. */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
/** Categories a language may add to a plural; `one` and `other` are required for every plural. */
export type OptionalPluralCategory = Exclude<PluralCategory, 'one' | 'other'>;

type BaseOf<K> = K extends `${infer B}.other` ? B : never;
/**
 * A plural message: a key `<base>.other` (with its `<base>.one`) in the reference dictionary.
 * Plurals are read with `t.plural(base, n)`, never with `t()` on one of their keys.
 */
export type PluralBase = BaseOf<TranslationKey>;

/**
 * A language's strings: every key of the reference dictionary, plus the plural categories the
 * language needs beyond `one` and `other` (e.g. `few` and `many`), all optional.
 */
export type Dictionary = Readonly<Record<TranslationKey, string>> &
  Readonly<Partial<Record<`${PluralBase}.${OptionalPluralCategory}`, string>>>;

/** Everything language-specific about one UI language: one object per module in `locales/`. */
export interface Locale<Id extends string = string> {
  /** Stored in the settings (`language`) and used in code. */
  id: Id;
  /** The language's own name (endonym): the picker shows it the same in every UI language. */
  name: string;
  /** BCP 47 tag for `<html lang>`, `lang` attributes and `Intl` formatting (e.g. `'pt-BR'`). */
  tag: string;
  /**
   * Browser language tags this language serves, lowercase: a primary subtag (`'it'`) matches every
   * regional variant (`it-CH`), a full tag (`'pt-br'`) only itself and wins over a primary subtag.
   */
  browserTags: readonly string[];
  /** The 12 pitch-class names from C, in their usual spelling: C♯, E♭, F♯, A♭, B♭ (octave numbers are added by `noteName`). */
  noteNames: NoteNames;
  /** The same names in words, for assistive technology. */
  spokenNoteNames: NoteNames;
  /** The two tonics that `keyNote` spells the other way, written and in words: D♭ (major) and G♯ (minor). */
  dFlat: readonly [name: string, spoken: string];
  gSharp: readonly [name: string, spoken: string];
  /**
   * What each scale degree does in its key, with its article ("la dominante"), by mode and degree id. Only where players
   * learn degrees by these names (Italian): elsewhere a degree is just its number.
   */
  degreeFunctions?: Readonly<Record<'major' | 'minor', Readonly<Record<string, string>>>>;
  /**
   * Plurals of 0 use `.other` even where `Intl.PluralRules` says `one` (Brazilian Portuguese:
   * "0 estrelas", where CLDR gives the singular).
   */
  zeroIsOther?: boolean;
  dictionary: Dictionary;
}

/** English as the startup bundle has it: without the strings that lazy views register (`registerEnglish`). */
export type StartupLocale = Omit<Locale<'en'>, 'dictionary'> & { dictionary: Readonly<Record<StartupKey, string>> };
