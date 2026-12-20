// Pairs the app's main screens before and after the working tree's changes, to judge a visual change side by side.
// Usage: node scripts/compare-screens.mjs [base]   (base: a git ref; default: where the branch left origin/develop)
// Builds both versions outside the repository, seeds each one through its own storage functions, and prints the sheets
// (PNG, BEFORE / NOW) to look at. The base is built with the installed node_modules. Requires Playwright's Chromium.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer, preview } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 30 }).trim();
const base = process.argv[2] ? git('rev-parse', '--verify', `${process.argv[2]}^{commit}`) : git('merge-base', 'HEAD', 'origin/develop');

const PHONE = [390, 844];
const DEGREES = { trainingDomain: 'degrees' };
const training = (page, en) => page.getByRole('tabpanel', { name: en['pager.train'] });
const start = (page, en) => training(page, en).getByRole('button', { name: en['start.begin'], exact: true }).click();
const openHeader = (label) => (page, en) => page.getByRole('banner').getByRole('button', { name: en[label] }).click();
const answerFirst = (group) => async (page, en) => {
  await start(page, en);
  await page.getByRole('group', { name: en[group] }).getByRole('button').first().click();
};
const homes = (size) => [
  { name: 'Listen', size },
  { name: 'Sing', size, settings: { practice: 'sing' } },
  { name: 'Degrees', size, settings: DEGREES },
];

/** Each sheet is an image; `open` goes from the home to the screen. Add a screen here when the app gains one. */
const SHEETS = {
  home: [...homes(PHONE), { name: 'Dark', size: PHONE, settings: { theme: 'dark' } }],
  'home-320x568': homes([320, 568]),
  'home-844x390': homes([844, 390]),
  'home-1280x800': homes([1280, 800]),
  exercise: [
    { name: 'Listen', size: PHONE, open: start },
    { name: 'Listen, answered', size: PHONE, open: answerFirst('answers.group') },
    { name: 'Sing', size: PHONE, settings: { practice: 'sing' }, open: start },
    { name: 'Degrees, answered', size: PHONE, settings: DEGREES, open: answerFirst('functional.answers.group') },
  ],
  sheets: [
    { name: 'Statistics', size: PHONE, open: openHeader('stats.open') },
    { name: 'Settings', size: PHONE, open: openHeader('app.settings') },
    { name: 'Level', size: PHONE, open: (page, en) => training(page, en).getByRole('button', { name: en['level.n'].replace('{n}', '2') }).click() },
    { name: 'First run', size: PHONE, settings: null },
  ],
};

async function build(source, outDir) {
  const child = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', outDir, '--logLevel', 'error'], { cwd: source, stdio: 'inherit' });
  const [code] = await once(child, 'exit');
  if (code !== 0) throw new Error(`The build of ${source} failed`);
}

/** The version's English dictionary, and its stored data for some settings (`null`: a first run), from its own modules. */
async function loadVersion(source) {
  const server = await createServer({ root: source, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
  try {
    const load = (path) => server.ssrLoadModule(path);
    const { default: en } = await load('/src/core/i18n/locales/en.ts');
    const { saveSettings, saveStats } = await load('/src/core/storage/storage.ts');
    const { sanitizeSettings } = await load('/src/core/settings/logic/settings.ts');
    const { emptyHistory, recordAttempt } = await load('/src/core/intervals/logic/stats.ts');
    const { saveFunctional } = await load('/src/features/functional/storage.ts');
    const { functionalData } = await load('/src/test/functional.ts');
    const days = Array.from({ length: 6 }, (_, i) => new Date(Date.now() - (5 - i) * 86_400_000));
    const asked = ['m3', 'M3', 'P5', 'P8', 'P4'];
    const attempts = days.flatMap((date, day) => asked.flatMap((intervalId, i) => [0, 1].map((round) => {
      const correct = (day + i + round) % 4 !== 0;
      const chosen = correct ? intervalId : intervalId === 'P5' ? 'P4' : 'P5';
      return { practice: 'choose', intervalId, chosen, correct, direction: 'ascending', level: 2, date };
    })));
    const answers = days.flatMap((date, day) => ['1', '3', '5'].map((degree, i) => ({ asked: degree, answered: (day + i) % 4 ? degree : '5', date })));
    const seed = (settings) => {
      if (settings === null) return [];
      const map = new Map();
      const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) };
      saveSettings(sanitizeSettings({ onboarded: true, language: 'en', voices: ['S'], level: 2, singLevel: 2, autoPlay: false, ...settings }), storage);
      saveStats(attempts.reduce(recordAttempt, emptyHistory()), storage);
      saveFunctional(functionalData({ level: 2, answers }), storage);
      return [...map];
    };
    return { en: en.dictionary, seed };
  } finally {
    await server.close();
  }
}

async function capture(browser, url, { en, seed }, { size: [width, height], settings = {}, open }) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce', permissions: ['microphone'], serviceWorkers: 'block' });
  context.setDefaultTimeout(10_000);
  try {
    const page = await context.newPage();
    await page.addInitScript((entries) => {
      for (const [key, value] of entries) localStorage.setItem(key, value);
      // The same questions in both versions.
      let state = 7;
      Math.random = () => (state = (state * 48271) % 2147483647) / 2147483647;
    }, seed(settings));
    await page.goto(url, { waitUntil: 'networkidle' });
    await open?.(page, en);
    await page.evaluate(() => document.fonts.ready);
    // Two frames: what the last click changed is laid out and painted.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return { png: await page.screenshot({ animations: 'disabled' }) };
  } catch (error) {
    return { missing: String(error.message).split('\n')[0] };
  } finally {
    await context.close();
  }
}

async function drawSheet(browser, pairs, path) {
  const wide = pairs[0].screen.size[0] > pairs[0].screen.size[1];
  const escape = (text) => text.replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'));
  const figure = (label, { png, missing }) =>
    `<figure><figcaption>${escape(label)}</figcaption>${png ? `<img src="data:image/png;base64,${png.toString('base64')}">` : `<p>Not reached: ${escape(missing)}</p>`}</figure>`;
  const page = await browser.newPage();
  await page.setContent(`<style>
    body { margin: 0; padding: 12px; width: max-content; background: #777; color: #fff; font: 15px sans-serif; }
    main { display: grid; grid-template-columns: repeat(${wide ? 2 : Math.min(pairs.length, 3) * 2}, max-content); gap: 12px; }
    figure { margin: 0; } img { display: block; ${wide ? 'width: 760px' : 'height: 720px'}; } p { width: 300px; }
  </style><main>${pairs.map(({ screen, before, now }) => figure(`BEFORE · ${screen.name}`, before) + figure(`NOW · ${screen.name}`, now)).join('')}</main>`);
  await page.locator('body').screenshot({ path });
  await page.close();
}

const work = await mkdtemp(join(tmpdir(), 'bears-screens-'));
const baseSource = join(work, 'base');
const servers = [];
let browser;
try {
  await mkdir(baseSource);
  git('archive', '--output', join(work, 'base.tar'), base);
  execFileSync('tar', ['-xf', join(work, 'base.tar'), '-C', baseSource]);
  await symlink(join(root, 'node_modules'), join(baseSource, 'node_modules'));
  const sources = [baseSource, root];
  const outDirs = [join(work, 'dist-before'), join(work, 'dist-now')];
  await Promise.all(sources.map((source, i) => build(source, outDirs[i])));
  const versions = [];
  for (const [i, source] of sources.entries()) {
    const server = await preview({ root: source, configFile: join(source, 'vite.config.ts'), logLevel: 'error', build: { outDir: outDirs[i] }, preview: { port: 4300 + i, open: false } });
    servers.push(server);
    versions.push({ url: server.resolvedUrls.local[0], ...(await loadVersion(source)) });
  }
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  console.log(`BEFORE: ${git('log', '-1', '--format=%h %s', base)}\nNOW: the working tree\n`);
  for (const [name, screens] of Object.entries(SHEETS)) {
    const pairs = await Promise.all(screens.map(async (screen) => {
      const [before, now] = await Promise.all(versions.map((version) => capture(browser, version.url, version, screen)));
      return { screen, before, now };
    }));
    const path = join(work, `${name}.png`);
    await drawSheet(browser, pairs, path);
    console.log(path);
    for (const { screen, before, now } of pairs) {
      if (before.missing) console.log(`  ${screen.name}: not reached before (${before.missing})`);
      if (now.missing) {
        console.log(`  ${screen.name}: not reached now (${now.missing})`);
        process.exitCode = 1;
      }
    }
  }
} finally {
  await browser?.close();
  await Promise.all(servers.map((server) => server.close()));
  await Promise.all(['base', 'base.tar', 'dist-before', 'dist-now'].map((name) => rm(join(work, name), { recursive: true, force: true })));
}
