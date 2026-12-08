// Generates the PWA's PNG icons from the SVG favicon using Playwright/Chromium.
// Usage: node scripts/generate-icons.mjs (requires `playwright` to be available).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = await readFile(join(root, 'favicon.svg'), 'utf8');
const smallSvg = await readFile(join(root, 'favicon-small.svg'), 'utf8');
// [file, size, fullBleed, source]. The favicon-* files are the small mark Google Search and browser tabs use.
const targets = [
  ['pwa-192.png', 192, false, svg],
  ['pwa-512.png', 512, true, svg],
  ['apple-touch-icon.png', 180, true, svg],
  ['favicon-48.png', 48, false, smallSvg],
  ['favicon-192.png', 192, false, smallSvg],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, fullBleed, source] of targets) {
  await page.setViewportSize({ width: size, height: size });
  // fullBleed: solid background (maskable / iOS rounds the corners itself)
  const body = fullBleed
    ? `<div style="width:${size}px;height:${size}px;background:#F2F8FC;display:grid;place-items:center">
         <div style="width:80%;height:80%">${source.replace(/<rect width="512" height="512" rx="112"[^>]*\/>/, '')}</div></div>`
    : `<div style="width:${size}px;height:${size}px">${source}</div>`;
  await page.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`);
  await page.screenshot({ path: join(root, name), omitBackground: true });
}
await browser.close();

// favicon.ico: a single 48x48 PNG image inside an ICO container (supported by every current browser and crawler).
const png = await readFile(join(root, 'favicon-48.png'));
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header[6] = 48; // width
header[7] = 48; // height
header.writeUInt16LE(1, 12); // colour planes
header.writeUInt16LE(32, 14); // bits per pixel
header.writeUInt32LE(png.length, 14 + 4); // image size
header.writeUInt32LE(22, 18); // image offset
await writeFile(join(root, 'favicon.ico'), Buffer.concat([header, png]));
console.log('Icons generated in', root);
