/**
 * Entry of the static presentation pages (en/index.html, it/index.html): their styles (the app's tokens and
 * Tailwind, the self-hosted Nunito) and the same Vercel Web Analytics and Speed Insights as the app
 * (src/main.tsx). The pages' content is plain HTML, readable without JavaScript.
 */
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import '@fontsource/nunito/latin-700.css';
import '../index.css';

inject();
injectSpeedInsights();
