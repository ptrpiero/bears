import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from './App';
import { isLocaleLoaded, loadLocale, resolveLanguage } from './i18n/translations';
import { loadSettings } from './storage';
// Display font, self-hosted (CSP `font-src 'self'`) and precached by the service worker: Nunito, latin
// subset, the only weight used (bold). Text in `font-display` with another weight needs that weight's CSS here.
import '@fontsource/nunito/latin-700.css';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const initialLanguage = resolveLanguage(loadSettings().language, navigator.languages?.length ? navigator.languages : [navigator.language]);
const app = createRoot(root);
const mount = () => app.render(
  <StrictMode>
    <App />
    {/* Vercel Web Analytics and Speed Insights: cookieless page-view counts and Core Web Vitals, loaded from the
        same origin (`/_vercel/insights/*`, `/_vercel/speed-insights/*`, within the CSP's 'self'). Outside App so the
        component tests never load them. */}
    <Analytics />
    <SpeedInsights />
  </StrictMode>,
);

if (isLocaleLoaded(initialLanguage)) mount();
else void loadLocale(initialLanguage).then(mount, mount);
