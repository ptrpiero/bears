import { createT, DICTIONARIES } from '../i18n/translations';

/** English dictionary: tests read the UI strings from here instead of hard-coding them. */
export const en = DICTIONARIES.en;

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');
