import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { createT, localeOf, resolveLanguage, type Language, type LanguagePreference, type TFunction } from './translations';

export type { TFunction } from './translations';

interface I18nValue {
  language: Language;
  /** BCP 47 tag of the language, for `Intl` formatters and `lang` attributes. */
  locale: string;
  t: TFunction;
}

const I18nContext = createContext<I18nValue | null>(null);

/** The browser's languages in order of preference, joined so the snapshot is stable between changes. */
function browserLanguages(): string {
  if (typeof navigator === 'undefined') return '';
  return navigator.languages?.length ? navigator.languages.join(',') : (navigator.language ?? '');
}

function subscribeLanguage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('languagechange', callback);
  return () => window.removeEventListener('languagechange', callback);
}

export function I18nProvider({ preference, children }: { preference: LanguagePreference; children: ReactNode }) {
  // With 'system' ("Auto") the app follows the browser languages, also when they change while open.
  const browser = useSyncExternalStore(subscribeLanguage, browserLanguages, () => '');
  const language = resolveLanguage(preference, browser ? browser.split(',') : []);
  const value = useMemo<I18nValue>(
    () => ({ language, locale: localeOf(language).tag, t: createT(language) }),
    [language],
  );

  useEffect(() => {
    document.documentElement.lang = value.locale;
    document.title = value.t('app.title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', value.t('app.description'));
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', value.t('app.name'));
  }, [value]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
