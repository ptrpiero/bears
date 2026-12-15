import { locales, origin, tags } from '../../scripts/seo.ts';
import type { Landing } from './content';
import en from './locales/en.ts';
import it from './locales/it.ts';
import es from './locales/es.ts';
import pt from './locales/pt.ts';
import fr from './locales/fr.ts';
import de from './locales/de.ts';

type Id = (typeof locales)[number]['id'];
export const pages: Record<Id, Landing> = { en, it, es, pt, fr, de };
const og = { en: 'en_GB', it: 'it_IT', es: 'es_ES', pt: 'pt_BR', fr: 'fr_FR', de: 'de_DE' };

function escape(text: string) {
  if (!text.trim()) throw new Error('Empty landing page translation');
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function renderLanding({ id, tag }: (typeof locales)[number]) {
  const page = pages[id];
  const url = origin + '/' + id + '/';
  const image = origin + '/og-image' + (id === 'en' ? '' : '-' + id) + '.png';
  const title = escape(page.title);
  const description = escape(page.description);
  const others = locales.filter(locale => locale.id !== id);
  const app = '/?lang=' + id;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url, name: page.title, description: page.description, inLanguage: tag, image,
    mainEntity: {
      '@type': 'WebApplication', '@id': origin + '/#app', url: origin + '/',
      name: 'Bears', description: page.description, image,
      applicationCategory: 'EducationalApplication', inLanguage: tags,
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    },
  };
  const button = (text: string) => `<a href="${app}" class="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-8 font-display text-lg font-bold text-accent-ink shadow-lg shadow-accent/30 transition hover:brightness-110">${escape(text)}</a>`;
  return `<!doctype html>
<html lang="${tag}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="theme-color" content="#f2f8fc" />
    <link rel="canonical" href="${url}" />
    ${locales.map(l => `<link rel="alternate" hreflang="${l.tag}" href="${origin}/${l.id}/" />`).join('\n    ')}
    <link rel="alternate" hreflang="x-default" href="${origin}/en/" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" type="image/svg+xml" href="/favicon-small.svg" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Bears" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escape(page.imageAlt)}" />
    <meta property="og:locale" content="${og[id]}" />
    ${others.map(l => `<meta property="og:locale:alternate" content="${og[l.id]}" />`).join('\n    ')}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${escape(page.imageAlt)}" />
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>
    <script src="/theme-init.js"></script>
    <script type="module" src="/src/landing/main.ts"></script>
  </head>
  <body class="font-sans wrap-anywhere">
    <header class="mx-auto flex max-w-3xl flex-wrap items-start justify-between gap-3 px-5 py-4">
      <a href="${app}" class="flex items-center gap-2 rounded-xl">
        <img src="/favicon.svg" alt="" width="36" height="36" class="size-9 rounded-xl" />
        <span class="font-display text-2xl leading-none font-bold tracking-tight">B<span class="text-accent-text">ears</span></span>
      </a>
      <nav aria-label="${escape(page.languages)}">
        <details>
          <summary class="cursor-pointer rounded-xl px-2 py-2 font-semibold text-accent-text">${escape(page.languages)}</summary>
          ${others.map(l => `<a href="/${l.id}/" hreflang="${l.tag}" lang="${l.tag}" class="block rounded-xl px-2 py-3 hover:bg-surface-2">${escape(l.id === 'pt' ? 'Português (Brasil)' : l.name)}</a>`).join('\n          ')}
        </details>
      </nav>
    </header>
    <main class="mx-auto max-w-3xl px-5 pb-16">
      <section class="py-10 text-center sm:py-14">
        <h1 class="font-display text-4xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">${escape(page.heading)}</h1>
        <p class="mx-auto mt-4 mb-8 max-w-xl text-lg text-muted">${escape(page.intro)}</p>
        ${button(page.open)}
      </section>
      <div class="grid gap-4 sm:grid-cols-2">
        ${Object.values(page.sections).map(([heading, text]) => `<section class="rounded-3xl border border-line bg-surface p-6">
          <h2 class="font-display text-xl font-bold">${escape(heading)}</h2>
          <p class="mt-2 text-muted">${escape(text)}</p>
        </section>`).join('\n        ')}
      </div>
      <section class="mt-12">
        <h2 class="mb-4 font-display text-2xl font-bold">${escape(page.questions)}</h2>
        ${Object.values(page.faq).map(([question, answer]) => `<details class="border-b border-line">
          <summary class="cursor-pointer py-4 font-bold">${escape(question)}</summary>
          <p class="pb-4 text-muted">${escape(answer)}</p>
        </details>`).join('\n        ')}
      </section>
      <div class="mt-12 text-center">${button(page.start)}</div>
    </main>
    <footer class="border-t border-line">
      <p class="mx-auto max-w-3xl px-5 py-6 text-sm text-muted">
        <a href="https://github.com/ptrpiero/bears" class="font-semibold text-accent-text underline">${escape(page.source)}</a>
      </p>
    </footer>
  </body>
</html>`;
}
