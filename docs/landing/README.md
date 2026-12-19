# Presentation pages and search engines

The interactive app lives at `/`. Six static presentation pages, `/en/`, `/it/`, `/es/`, `/pt/`, `/fr/` and `/de/`,
describe it for search engines and link previews. They work without JavaScript; their entry module
(`src/landing/main.ts`) loads the shared styles, fonts and analytics. Examples: [desktop](en-1440.webp),
[mobile](pt-390.webp). Code rules for this area are in [`src/landing/CLAUDE.md`](../../src/landing/CLAUDE.md).

## How the pages are built

The pages have no HTML file in the repository. For each locale of `scripts/seo.ts`, `vite.config.ts` resolves a
virtual `<id>/index.html` entry and renders it with `src/landing/render.ts`: the build writes `dist/<id>/index.html`,
the dev server serves `/<id>/`. Run `npm run build` to see the complete HTML.

| File | Role |
|---|---|
| `src/landing/content.ts` | `Landing`, the fields of a page |
| `src/landing/locales/<id>.ts` | one typed page per language: copy and FAQs |
| `src/landing/render.ts` | the full HTML of a locale (`pages`, `og`) |
| `src/landing/main.ts` | entry module: styles, fonts, analytics |
| `scripts/seo.ts` | production origin, locales, sitemap, robots file, reciprocal alternates |
| `scripts/generate-og-image.mjs` | the link preview images `public/og-image*.png` |

## Editing copy

Edit `src/landing/locales/<id>.ts` using the fields in `content.ts`. Check the musical terminology against the app
dictionary (`src/core/i18n/locales/<id>.ts`). After changing a tagline, regenerate the preview images with
`node scripts/generate-og-image.mjs` (needs Playwright).

## Adding a language

1. Register the app dictionary and its metadata (`src/core/i18n/`, see its `CLAUDE.md`). The pages follow the locales
   of `scripts/seo.ts`, so no entry file or folder is needed.
2. Add the landing translation `src/landing/locales/<id>.ts` and register it in `pages` and `og` in `render.ts`.
3. Add a social image target in `scripts/generate-og-image.mjs` and run it.
4. Extend the expected locale list in `e2e/seo.spec.ts`.

Routes use app IDs. For Brazilian Portuguese the ID is `pt`, the HTML and hreflang tag is `pt-BR` and the Open Graph
locale is `pt_BR`.

## Language hint, alternates and structured data

- App links use `/?lang=<id>` to guide *Auto* for that visit. The app removes the hint from the URL, honours explicit
  preferences and leaves saved settings unchanged. A direct visit follows the usual browser or saved language.
- The six equivalent pages form one hreflang group with English as the fallback (`x-default`) for unmatched
  languages. The app has its own canonical URL outside that group.
- Each page describes a `WebPage` whose main entity is the same free `WebApplication`. JSON-LD is a data block:
  executable inline scripts stay forbidden by the CSP.
- The service worker keeps the presentation pages, social previews and crawler files separate from the offline app.

## Checks

Run `npx playwright test e2e/seo.spec.ts e2e/languages.spec.ts e2e/pwa.spec.ts` with Chromium installed. After a
deployment, check the redirects and submit the sitemap in Search Console.
