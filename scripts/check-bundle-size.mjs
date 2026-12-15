/** Measure the production entry and all JavaScript modulepreloads declared by Vite. */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const measureOnly = process.argv.includes('--measure');
const index = readFileSync('dist/index.html', 'utf8');
const assets = new Map();
for (const [tag] of index.matchAll(/<(?:script|link)\b[^>]*>/g)) {
  const entry = tag.startsWith('<script') && /\btype="module"/.test(tag);
  const preload = tag.startsWith('<link') && /\brel="modulepreload"/.test(tag);
  if (!entry && !preload) continue;
  const path = tag.match(/\b(?:src|href)="(\/assets\/[\w.-]+\.js)"/)?.[1];
  if (!path) throw new Error(`Expected a local Vite JavaScript asset: ${tag}`);
  const body = readFileSync(`dist${path}`);
  assets.set(path, { raw: body.length, gzip: gzipSync(body).length, entry });
}
const entry = [...assets.values()].find(asset => asset.entry);
if (!entry) throw new Error('No application entry script in dist/index.html');
const initial = [...assets.values()].reduce((sum, asset) => sum + asset.gzip, 0);
console.log(JSON.stringify({ entryBytes: entry.raw, entryGzipBytes: entry.gzip, initialGzipBytes: initial, assets: Object.fromEntries(assets) }, null, 2));
if (!measureOnly) {
  const { initialGzipBytes } = JSON.parse(readFileSync('bundle-budget.json', 'utf8'));
  if (!Number.isSafeInteger(initialGzipBytes) || initialGzipBytes <= 0) throw new Error('Invalid bundle budget');
  const limit = Math.floor(initialGzipBytes * 1.03);
  if (initial > limit) {
    console.error(`Initial JavaScript is ${initial} bytes gzip; limit is ${limit} bytes (budget plus 3%). Review the entry graph before raising the budget.`);
    process.exitCode = 1;
  }
}
