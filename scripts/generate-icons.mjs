// Generates the PWA's PNG icons from the SVG favicon using Playwright/Chromium.
// Usage: node scripts/generate-icons.mjs (requires `playwright` to be available).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = await readFile(join(root, 'favicon.svg'), 'utf8');
const targets = [
  ['pwa-192.png', 192, false],
  ['pwa-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, fullBleed] of targets) {
  await page.setViewportSize({ width: size, height: size });
  // fullBleed: solid background (maskable / iOS rounds the corners itself)
  const body = fullBleed
    ? `<div style="width:${size}px;height:${size}px;background:#F2F8FC;display:grid;place-items:center">
         <div style="width:80%;height:80%">${svg.replace(/<rect width="512" height="512" rx="112"[^>]*\/>/, '')}</div></div>`
    : `<div style="width:${size}px;height:${size}px">${svg}</div>`;
  await page.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`);
  await page.screenshot({ path: join(root, name), omitBackground: true });
}
await browser.close();
console.log('Icons generated in', root);
