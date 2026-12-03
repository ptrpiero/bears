import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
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

function browserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

export function I18nProvider({ preference, children }: { preference: LanguagePreference; children: ReactNode }) {
  const language = resolveLanguage(preference, browserLanguages());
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
  if (!ctx) throw new Error('useI18n va usato dentro I18nProvider');
  return ctx;
}
