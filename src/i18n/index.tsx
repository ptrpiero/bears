import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import {
  resolveLanguage,
  translate,
  type Language,
  type LanguagePreference,
  type TranslationKey,
} from './translations';

export type TFunction = (key: TranslationKey, params?: Record<string, string | number>) => string;

interface I18nValue {
  language: Language;
  t: TFunction;
}

const I18nContext = createContext<I18nValue | null>(null);

/** The browser's first language, as a string so the snapshot is stable between changes. */
function browserLanguage(): string {
  if (typeof navigator === 'undefined') return '';
  return navigator.languages?.[0] ?? navigator.language ?? '';
}

function subscribeLanguage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('languagechange', callback);
  return () => window.removeEventListener('languagechange', callback);
}

export function I18nProvider({ preference, children }: { preference: LanguagePreference; children: ReactNode }) {
  // With 'system' ("Auto") the app follows the browser language, also when it changes while open.
  const browser = useSyncExternalStore(subscribeLanguage, browserLanguage, () => '');
  const language = resolveLanguage(preference, [browser]);
  const value = useMemo<I18nValue>(
    () => ({ language, t: (key, params) => translate(language, key, params) }),
    [language],
  );

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = value.t('app.title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', value.t('app.description'));
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', value.t('app.name'));
  }, [language, value]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
