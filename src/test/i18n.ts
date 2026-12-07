import { DICTIONARIES, translate, type TranslationKey } from '../i18n/translations';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  return translate('en', key, params);
}
