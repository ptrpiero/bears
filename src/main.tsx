import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Display font, self-hosted (CSP `font-src 'self'`): Nunito, latin subset, the only weight used (bold).
import '@fontsource/nunito/latin-700.css';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root mancante');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
