/** Test-side dictionaries, available synchronously for selectors and storage fixtures. */
import { dictionary as startup } from '../core/i18n/locales/en';
import { dictionary as onboardingViews } from '../core/i18n/locales/en.onboarding';
import { dictionary as settingsViews } from '../core/i18n/locales/en.settings';
import { dictionary as statsViews } from '../core/i18n/locales/en.stats';
import { dictionary as voiceViews } from '../core/i18n/locales/en.voice';
import de from '../core/i18n/locales/de';
import es from '../core/i18n/locales/es';
import fr from '../core/i18n/locales/fr';
import it from '../core/i18n/locales/it';
import pt from '../core/i18n/locales/pt';
import { registerLocale } from '../core/i18n/translations';

/** The whole of English: the startup part and the parts that lazy views bring. */
const en = { ...startup, ...onboardingViews, ...settingsViews, ...statsViews, ...voiceViews };
const locales = [de, es, fr, it, pt];
for (const locale of locales) registerLocale(locale);

export const DICTIONARIES = { en, de: de.dictionary, es: es.dictionary, fr: fr.dictionary, it: it.dictionary, pt: pt.dictionary };
