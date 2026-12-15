// Generates the link preview images (Open Graph / Twitter card, 1200×630) from the logo, one per language,
// using Playwright/Chromium. Usage: node scripts/generate-og-image.mjs (requires `playwright` to be available).
// Run it again after changing public/favicon.svg or the taglines below.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(join(root, 'public', 'favicon.svg'), 'utf8');
// The display font of the app (Nunito, bold), embedded so the image does not depend on the system fonts.
const font = await readFile(require.resolve('@fontsource/nunito/files/nunito-latin-700-normal.woff2'));

// Colours of the default (sky) palette, light theme: --bg, --ink, --accent-text, --muted (src/index.css).
const BG = '#f2f8fc';
const INK = '#0b1620';
const ACCENT_TEXT = '#006ba8';
const MUTED = '#52677a';

const targets = [
  ['og-image.png', 'Ear training and relative pitch', 'Intervals · Scale degrees · Singing'],
  ['og-image-it.png', 'Ear training e orecchio relativo', 'Intervalli · Gradi della scala · Canto'],
  ['og-image-es.png', 'Entrenamiento auditivo', 'Intervalos · Grados de la escala · Canto'],
  ['og-image-pt.png', 'Treino auditivo', 'Intervalos · Graus da escala · Canto'],
  ['og-image-fr.png', 'Formation de l’oreille', 'Intervalles · Degrés de la gamme · Chant'],
  ['og-image-de.png', 'Gehörbildung', 'Intervalle · Tonleiterstufen · Gesang'],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, tagline, features] of targets) {
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: Nunito; font-weight: 700; src: url(data:font/woff2;base64,${font.toString('base64')}) format('woff2'); }
    body { margin: 0; width: 1200px; height: 630px; background: ${BG}; font-family: Nunito, sans-serif; font-weight: 700;
      display: flex; align-items: center; gap: 56px; padding: 0 88px; box-sizing: border-box; }
    .logo { width: 340px; height: 340px; flex: none; }
    .logo svg { width: 100%; height: 100%; }
    h1 { margin: 0; font-size: 132px; line-height: 1; letter-spacing: -2px; color: ${INK}; }
    h1 span { color: ${ACCENT_TEXT}; }
    p { margin: 24px 0 0; font-size: 50px; line-height: 1.15; color: ${INK}; }
    p.small { margin-top: 28px; font-size: 32px; color: ${MUTED}; }
  </style></head><body>
    <div class="logo">${svg}</div>
    <div><h1>B<span>ears</span></h1><p>${tagline}</p><p class="small">${features}</p></div>
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, 'public', name) });
}
await browser.close();
console.log('Preview images generated in', join(root, 'public'));
