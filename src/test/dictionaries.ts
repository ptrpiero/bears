/** Test-side dictionaries, available synchronously for selectors and storage fixtures. */
import en from '../i18n/locales/en';
import de from '../i18n/locales/de';
import es from '../i18n/locales/es';
import fr from '../i18n/locales/fr';
import it from '../i18n/locales/it';
import pt from '../i18n/locales/pt';
import { registerLocale } from '../i18n/translations';

const locales = [en, de, es, fr, it, pt];
for (const locale of locales) registerLocale(locale);

export const DICTIONARIES = { en: en.dictionary, de: de.dictionary, es: es.dictionary, fr: fr.dictionary, it: it.dictionary, pt: pt.dictionary };
