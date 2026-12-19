/** Test-side dictionaries, available synchronously for selectors and storage fixtures. */
import en from '../core/i18n/locales/en';
import de from '../core/i18n/locales/de';
import es from '../core/i18n/locales/es';
import fr from '../core/i18n/locales/fr';
import it from '../core/i18n/locales/it';
import pt from '../core/i18n/locales/pt';
import { registerLocale } from '../core/i18n/translations';

const locales = [en, de, es, fr, it, pt];
for (const locale of locales) registerLocale(locale);

export const DICTIONARIES = { en: en.dictionary, de: de.dictionary, es: es.dictionary, fr: fr.dictionary, it: it.dictionary, pt: pt.dictionary };
