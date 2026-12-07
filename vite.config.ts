/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

/**
 * Production security headers (vercel.json, rule `/(.*)`) applied to `vite preview` too, so the
 * end-to-end tests run against the same CSP and policies as the deployed app. The preview is served
 * over plain http://localhost: `upgrade-insecure-requests` and HSTS are dropped, as they would
 * force https. The dev server is left without them.
 */
function productionHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as VercelConfig;
  const rule = config.headers.find((h) => h.source === '/(.*)');
  const headers: Record<string, string> = {};
  for (const { key, value } of rule?.headers ?? []) {
    if (key === 'Strict-Transport-Security') continue;
    headers[key] =
      key === 'Content-Security-Policy'
        ? value
            .split(';')
            .map((d) => d.trim())
            .filter((d) => d !== '' && d !== 'upgrade-insecure-requests')
            .join('; ')
        : value;
  }
  return headers;
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bears – Ear training',
        short_name: 'Bears',
        description: 'Train your ear and voice on musical intervals. No account, works offline.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f2f8fc',
        theme_color: '#00aeff',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
      },
    }),
  ],
  preview: {
    headers: productionHeaders(),
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'component',
          environment: 'happy-dom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['src/test/setup.ts'],
        },
      },
    ],
  },
});
