import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from './App';
import { LANGUAGES, isLocaleLoaded, loadLocale, resolveLanguage } from './core/i18n/translations';
import { loadSettings } from './core/storage/storage';
// The app's font, self-hosted (CSP `font-src 'self'`) and precached by the service worker: Nunito, latin
// subset, bold for text and extra bold for titles. Another weight needs its CSS here.
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// A landing link can guide Auto for this visit only. Keep the saved preference and unrelated URL state.
const url = new URL(location.href);
const hint = url.searchParams.get('lang');
const preference = loadSettings().language;
const entryLanguage = preference === 'system' ? LANGUAGES.find(id => id === hint) : undefined;
if (hint !== null) {
  url.searchParams.delete('lang');
  history.replaceState(history.state, '', url);
}
const initialLanguage = entryLanguage ?? resolveLanguage(preference, navigator.languages?.length ? navigator.languages : [navigator.language]);
const app = createRoot(root);
const mount = () => app.render(
  <StrictMode>
    <App entryLanguage={entryLanguage} />
    {/* Vercel Web Analytics and Speed Insights: cookieless page-view counts and Core Web Vitals, loaded from the
        same origin (`/_vercel/insights/*`, `/_vercel/speed-insights/*`, within the CSP's 'self'). Outside App so the
        component tests never load them. */}
    <Analytics />
    <SpeedInsights />
  </StrictMode>,
);

if (isLocaleLoaded(initialLanguage)) mount();
else void loadLocale(initialLanguage).then(mount, mount);
