import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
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
  </StrictMode>,
);
