import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { DEFAULT_ACCIDENTALS, keyNote, noteName, spokenNoteName, type AccidentalPreference } from './format';
import { createT, DEFAULT_LANGUAGE, isLocaleLoaded, loadLocale, localeOf, resolveLanguage, type Language, type LanguagePreference, type TFunction } from './translations';

export type { TFunction } from './translations';

interface I18nValue {
  language: Language;
  /** BCP 47 tag of the language, for `Intl` formatters and `lang` attributes. */
  locale: string;
  t: TFunction;
  noteName: (midi: number) => string;
  spokenNoteName: (midi: number) => string;
  /** The note that names a key, without its octave. */
  keyNote: (midi: number, mode: 'major' | 'minor') => { name: string; spoken: string };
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

export function I18nProvider({ preference, accidentals = DEFAULT_ACCIDENTALS, children }: {
  preference: LanguagePreference;
  accidentals?: AccidentalPreference;
  children: ReactNode;
}) {
  // With 'system' ("Auto") the app follows the browser languages, also when they change while open.
  const browser = useSyncExternalStore(subscribeLanguage, browserLanguages, () => '');
  const preferred = resolveLanguage(preference, browser ? browser.split(',') : []);
  const [settled, setSettled] = useState(() => isLocaleLoaded(preferred) ? preferred : DEFAULT_LANGUAGE);
  const language = isLocaleLoaded(preferred) ? preferred : settled;
  useEffect(() => {
    let current = true;
    void loadLocale(preferred).then(() => { if (current) setSettled(preferred); }, () => undefined);
    return () => { current = false; };
  }, [preferred]);
  const t = useMemo(() => createT(language), [language]);
  const locale = localeOf(language).tag;
  const value = useMemo<I18nValue>(() => ({
    language, locale, t,
    noteName: (midi) => noteName(midi, language, accidentals),
    spokenNoteName: (midi) => spokenNoteName(midi, language, accidentals),
    keyNote: (midi, mode) => keyNote(midi, mode, language, accidentals),
  }), [language, locale, t, accidentals]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('app.title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', t('app.name'));
  }, [locale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
