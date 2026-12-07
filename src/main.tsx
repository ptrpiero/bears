import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App';
// Display font, self-hosted (CSP `font-src 'self'`) and precached by the service worker: Nunito, latin
// subset, the only weight used (bold). Text in `font-display` with another weight needs that weight's CSS here.
import '@fontsource/nunito/latin-700.css';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
    {/* Vercel Web Analytics: cookieless page-view counts, loaded from the same origin
        (`/_vercel/insights/*`, within the CSP's 'self'). Outside App so the component tests never load it. */}
    <Analytics />
  </StrictMode>,
);
