/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

/**
 * The header rules of vercel.json applied to `vite preview` too, so the end-to-end tests run against
 * the same CSP, policies and caching as the deployed app. As on Vercel, every rule whose `source`
 * matches the path applies, a later rule overriding an earlier one for the same header. The preview is
 * served over plain http://localhost: `upgrade-insecure-requests` and HSTS are dropped, as they would
 * force https. The dev server is left without them.
 */
function productionHeaderRules(): { pattern: RegExp; headers: [string, string][] }[] {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as VercelConfig;
  return config.headers.map(({ source, headers }) => ({
    pattern: sourcePattern(source),
    headers: headers
      .filter(({ key }) => key !== 'Strict-Transport-Security')
      .map(({ key, value }): [string, string] => [
        key,
        key === 'Content-Security-Policy'
          ? value
              .split(';')
              .map((d) => d.trim())
              .filter((d) => d !== '' && d !== 'upgrade-insecure-requests')
              .join('; ')
          : value,
      ]),
  }));
}

/** A vercel.json `source` as a RegExp: literal paths plus `(.*)` groups, the only syntax used here. */
function sourcePattern(source: string): RegExp {
  if (/[:*?+[\]{}|^$]/.test(source.replaceAll('(.*)', ''))) {
    throw new Error(`vercel.json source not supported by the preview headers: ${source}`);
  }
  const literal = (part: string) => part.replace(/[.()]/g, '\\$&');
  return new RegExp(`^${source.split('(.*)').map(literal).join('(.*)')}$`);
}

function previewHeaders(): Plugin {
  const rules = productionHeaderRules();
  return {
    name: 'preview-production-headers',
    configurePreviewServer(server) {
      // Registered before the static file middleware, which keeps headers that are already set.
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url ?? '/', 'http://localhost').pathname;
        for (const { pattern, headers } of rules) {
          if (pattern.test(path)) for (const [key, value] of headers) res.setHeader(key, value);
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    previewHeaders(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bears – Ear training',
        short_name: 'Bears',
        description: 'Train your ear: recognise and sing musical intervals.',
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
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
    }),
  ],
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
