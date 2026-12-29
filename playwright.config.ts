import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;
// `PW_PORT` lets several checkouts run the suite side by side.
const PORT = Number(process.env.PW_PORT) || 4173;
const baseURL = `http://localhost:${PORT}`;
const preview = `npm run preview -- --port ${PORT} --strictPort`;
// In CI the `typecheck-build` job uploads dist/: serve it as it is instead of building again.
const prebuilt = CI && existsSync('dist/index.html');

/** Same phone as `phone`, turned sideways: short enough for the app's `short-landscape:` variant. */
const phoneLandscape = { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } };

/**
 * Other engines, each opt-in (CI runs each in its own job), as the browsers are separate downloads:
 * WebKit (Safari's engine) on an iPhone profile with `PW_WEBKIT=1`, Firefox with `PW_FIREFOX=1`. Only
 * tests tagged `@engines` (smoke and listening): the fake microphone is not verified there, so no mic
 * test is tagged. The Chromium launch options are dropped.
 */
const engines = [
  ...(process.env.PW_WEBKIT
    ? [{ name: 'webkit', use: { ...devices['iPhone 15'], launchOptions: {} }, grep: /@engines/ }]
    : []),
  ...(process.env.PW_FIREFOX
    ? [
        {
          name: 'firefox',
          use: {
            // Firefox has no mobile emulation (`isMobile`): a desktop Firefox with the phone's viewport.
            ...devices['Desktop Firefox'],
            viewport: devices['Pixel 7'].viewport,
            launchOptions: {
              // Audio plays without a user gesture, like Chromium's `--autoplay-policy` flag.
              firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 },
            },
          },
          grep: /@engines/,
        },
      ]
    : []),
];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'en-US',
    trace: 'retain-on-failure',
    launchOptions: {
      // Audio plays (and the fake microphone's AudioContext runs) without a user gesture.
      args: ['--autoplay-policy=no-user-gesture-required'],
      // Optional: a Chromium that matches this Playwright version when the bundled one is missing.
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    },
  },
  // Tags: `@layout` runs on every Chromium project, `@landscape` only sideways, `@engines` also on
  // `webkit` and `firefox` (when enabled); everything else only on `phone`.
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] }, grepInvert: /@landscape/ },
    { name: 'phone-landscape', use: phoneLandscape, grep: /@layout|@landscape/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, grep: /@layout/, grepInvert: /@landscape/ },
    ...[{ width: 844, height: 390 }, { width: 667, height: 375 }].map((viewport) => ({
      name: `interval-landscape-${viewport.width}`,
      use: { ...phoneLandscape, viewport },
      testMatch: /(?:interval-landscape|level-offer)\.spec\.ts$/,
      grep: /@landscape/,
    })),
    ...engines,
  ],
  webServer: {
    command: prebuilt ? preview : `npm run build && ${preview}`,
    // The default build, whatever a local `.env` file says.
    env: { VITE_VOICE_GLIDES: '' },
    url: baseURL,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
});
