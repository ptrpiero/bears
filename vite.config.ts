/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { files, locales, origin, tags } from './scripts/seo.ts';
import { renderLanding } from './src/landing/render.ts';

function sitePages(): Plugin {
  return {
    name: 'bears-site-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const locale = locales.find(l => ctx.path === `/${l.id}/index.html`);
        if (locale) return renderLanding(locale);
        return html.replaceAll('__SITE_ORIGIN__', origin).replace('__APP_LANGUAGES__', JSON.stringify(tags));
      },
    },
    configureServer(server) {
      for (const [file, body] of Object.entries(files)) {
        server.middlewares.use('/' + file, (_req, res) => {
          res.setHeader('Content-Type', file.endsWith('.xml') ? 'application/xml' : 'text/plain');
          res.end(body);
        });
      }
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}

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
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        ...Object.fromEntries(locales.map(({ id }) => [id, fileURLToPath(new URL(`./${id}/index.html`, import.meta.url))])),
      },
    },
  },
  plugins: [
    sitePages(),
    react(),
    tailwindcss(),
    previewHeaders(),
    VitePWA({
      // A new version waits for the user's tap on the update notice (components/UpdateNotice.tsx),
      // which registers the service worker through `virtual:pwa-register/react`.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon-small.svg', 'favicon.ico', 'favicon-48.png', 'favicon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bears – Ear training for intervals, scale degrees and singing',
        short_name: 'Bears',
        description:
          'Practise intervals and scale degrees by ear or sing with live pitch feedback. Free ear training with a piano and voice tuner. No account, works offline.',
        categories: ['education', 'music'],
        // One static manifest cannot follow the UI language: its strings are English and say so.
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // The light default `--bg` (index.css), also in index.html's theme-color: no colour jump at launch.
        background_color: '#f2f8fc',
        theme_color: '#f2f8fc',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
        // Landing pages and social previews are network-only. Never serve the app for these or crawler files.
        globIgnores: ['**/node_modules/**/*', ...locales.map(l => l.id + '/**'), 'og-image*.png'],
        navigateFallbackDenylist: [
          new RegExp('^/(' + locales.map(l => l.id).join('|') + ')(/|[?]|$)'),
          /\/[^/?]+\.[^/?]+(?:\?.*)?$/,
        ],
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
