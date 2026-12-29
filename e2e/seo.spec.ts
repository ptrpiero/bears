import { test, expect, type Page } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';
import { pages } from '../src/landing/render';
import { LOCALE_METADATA } from '../src/core/i18n/localeMetadata';
import { DICTIONARIES } from '../src/test/dictionaries';

// Independent expected production URLs and locale conventions.
const SITE_URL = 'https://www.getbears.app';
const LANDINGS = {
  en: ['en', 'en_GB'], de: ['de', 'de_DE'], es: ['es', 'es_ES'],
  fr: ['fr', 'fr_FR'], it: ['it', 'it_IT'], pt: ['pt-BR', 'pt_BR'],
} as const;
const ids = Object.keys(LANDINGS) as (keyof typeof LANDINGS)[];
const PAGES = ['/', ...ids.map(id => `/${id}/`)];
const links = Object.fromEntries(ids.map(id => [LANDINGS[id][0], `${SITE_URL}/${id}/`]));

function attr(page: Page, selector: string, name = 'content'): Promise<string | null> {
  return page.locator(selector).getAttribute(name);
}

/** The hreflang alternates of the page, as `hreflang → href`. */
function alternates(page: Page): Promise<Record<string, string>> {
  return page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((links) =>
      Object.fromEntries(links.map((l) => [l.getAttribute('hreflang') ?? '', l.getAttribute('href') ?? ''])),
    );
}

test.describe('search engines and link previews @engines', () => {
  for (const path of PAGES) {
    test(`${path}: canonical URL, preview image and structured data`, async ({ page, seed }) => {
      await seed();
      await page.goto(path);
      const url = `${SITE_URL}${path}`;
      expect(await attr(page, 'link[rel="canonical"]', 'href')).toBe(url);
      expect(await attr(page, 'meta[property="og:url"]')).toBe(url);
      expect(await attr(page, 'meta[name="twitter:card"]')).toBe('summary_large_image');

      const image = await attr(page, 'meta[property="og:image"]');
      expect(image?.startsWith(`${SITE_URL}/`)).toBe(true);
      expect(await attr(page, 'meta[name="twitter:image"]')).toBe(image);
      const served = await page.request.get(image?.slice(SITE_URL.length) ?? '');
      expect(served.ok()).toBe(true);
      expect(served.headers()['content-type']).toBe('image/png');

      // Parsed without errors and not blocked by the CSP (the fixture fails the test on a violation).
      const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '');
      expect(data.url).toBe(url);
      const app = path === '/' ? data : data.mainEntity;
      expect(app).toMatchObject({
        '@type': 'WebApplication', '@id': SITE_URL + '/#app', url: SITE_URL + '/',
        isAccessibleForFree: true, offers: { price: '0', priceCurrency: 'EUR' },
      });
      expect(app.inLanguage.sort()).toEqual(Object.keys(links).sort());
      if (path === '/') expect(await alternates(page)).toEqual({});
      else {
        const id = ids.find(key => path === `/${key}/`)!;
        const [tag, locale] = LANDINGS[id];
        const copy = pages[id];
        expect(data).toMatchObject({
          '@type': 'WebPage', name: copy.title, description: copy.description, inLanguage: tag, image,
        });
        expect(app.description).toBe(copy.description);
        expect(image).toBe(SITE_URL + '/og-image' + (id === 'en' ? '' : '-' + id) + '.png');
        expect(await attr(page, 'meta[property="og:locale"]')).toBe(locale);
        const others = await page.locator('meta[property="og:locale:alternate"]').evaluateAll(
          nodes => nodes.map(n => n.getAttribute('content')).sort(),
        );
        expect(others).toEqual(ids.filter(key => key !== id).map(key => LANDINGS[key][1]).sort());
        for (const [field, value] of Object.entries({ title: copy.title, description: copy.description, 'image:alt': copy.imageAlt })) {
          expect(await attr(page, `meta[property="og:${field}"]`)).toBe(value);
          expect(await attr(page, `meta[name="twitter:${field}"]`)).toBe(value);
        }
      }
    });
  }

  for (const path of PAGES) {
    test(`${path}: favicons in SVG, PNG and ICO are declared and served`, async ({ page, seed }) => {
      await seed();
      await page.goto(path);
      const icons = await page.locator('link[rel="icon"]').evaluateAll((links) =>
        links.map((l) => ({ href: l.getAttribute('href') ?? '', sizes: l.getAttribute('sizes') })),
      );
      const hrefs = icons.map((i) => i.href);
      expect(hrefs).toEqual(
        expect.arrayContaining(['/favicon.ico', '/favicon-small.svg', '/favicon-48.png', '/favicon-192.png']),
      );
      // Google Search needs a square favicon whose side is a multiple of 48 px.
      expect(icons.find((i) => i.href === '/favicon-48.png')?.sizes).toBe('48x48');
      for (const { href } of icons) {
        const served = await page.request.get(href);
        expect(served.ok(), href).toBe(true);
      }
    });
  }

  test('the app page carries the English title and description before any script runs', async ({ page }) => {
    const html = await (await page.request.get('/')).text();
    expect(html).toContain(`<title>${en['app.title']}</title>`);
    expect(html).toContain(`<meta name="description" content="${en['app.description']}" />`);
  });

  test('landing metadata is unique across all supported languages', () => {
    expect(ids.sort()).toEqual(Object.keys(LOCALE_METADATA).sort());
    for (const key of ['title', 'description', 'heading'] as const) {
      expect(new Set(ids.map(id => pages[id][key])).size).toBe(ids.length);
    }
  });

  test('every page presents Voice by the names the app gives it, and says that it uses the microphone', () => {
    for (const id of ids) {
      const words = DICTIONARIES[id];
      const [, about] = pages[id].sections.voice;
      for (const key of ['voice.warmUp', 'voice.hold.title', 'voice.scale.title', 'voice.arpeggio.title', 'voice.leaps.title'] as const) expect(about.toLowerCase(), id).toContain(words[key].toLowerCase());
      expect(pages[id].faq.microphone[1], id).toContain(words['pager.voice']);
    }
  });

  for (const id of ids) {
    const copy = pages[id];
    test(`${id}: both calls to action guide Auto for one visit`, async ({ page, seed }) => {
      await seed({ settings: { language: 'system' } });
      for (const name of [copy.open, copy.start]) {
        await page.goto(`/${id}/`);
        await page.getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL('/');
        await expect(page.getByRole('tablist', { name: DICTIONARIES[id]['pager.label'] })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('lang', LANDINGS[id][0]);
      }
      await page.reload();
      await expect(home(page).startButton).toBeVisible();
    });
  }

  test('a first visit opens onboarding in the landing language', async ({ page, seed }) => {
    await seed({ settings: null });
    await page.goto('/pt/');
    await page.getByRole('link', { name: pages.pt.open }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page).toHaveTitle(DICTIONARIES.pt['app.title']);
  });

  test('an explicit language wins over a landing link', async ({ page, seed }) => {
    await seed();
    await page.goto('/it/');
    await page.getByRole('main').getByRole('link').first().click();
    await expect(page).toHaveURL('/');
    await expect(home(page).startButton).toBeVisible();
  });

  test('invalid hints preserve browser detection, unrelated parameters and fragments', async ({ page, seed }) => {
    await seed({ settings: { language: 'system' } });
    await page.goto('/?lang=invalid&ref=test#section');
    await expect(page).toHaveURL('/?ref=test#section');
    await expect(home(page).startButton).toBeVisible();
  });

  test('sitemap and robots.txt list the indexable pages', async ({ page }) => {
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locations.sort()).toEqual(PAGES.map((path) => `${SITE_URL}${path}`).sort());

    const groups = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return [...doc.querySelectorAll('url')].map(node => ({
        url: node.querySelector('loc')?.textContent,
        alternatives: Object.fromEntries([...node.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')]
          .map(link => [link.getAttribute('hreflang'), link.getAttribute('href')])),
      }));
    }, sitemap);
    expect(groups).toHaveLength(7);
    for (const group of groups) {
      expect(group.alternatives).toEqual(group.url === SITE_URL + '/' ? {} : { ...links, 'x-default': links.en });
    }

    const robots = await (await page.request.get('/robots.txt')).text();
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});

test('the installed app does not answer the presentation pages, the sitemap or robots.txt with itself', async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto('/');
  await expect(home(page).startButton).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // The first load is not controlled yet: after a reload, navigations go through the service worker.
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  for (const id of ids) {
    for (const suffix of ['', '?ref=test', 'index.html']) {
      await page.goto(`/${id}/${suffix}`);
      await expect(page.locator('html')).toHaveAttribute('lang', LANDINGS[id][0]);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(pages[id].heading);
      await expect(page.getByRole('tab', { name: en['pager.train'] })).toHaveCount(0);
    }
  }

  // Opened in the browser (a navigation), files come from the server, not the app's index.html.
  for (const [path, type] of [
    ['/sitemap.xml', 'xml'],
    ['/robots.txt', 'text/plain'],
    ['/robots.txt?ref=/test', 'text/plain'],
    ['/sitemap.xml?ref=/test', 'xml'],
  ] as const) {
    const response = await page.goto(path);
    expect(response?.headers()['content-type'], path).toContain(type);
  }
});

test.describe('static pages without JavaScript @layout @engines', () => {
  test.use({ javaScriptEnabled: false });
  for (const id of ids) {
    test(`${id}: content, accessible navigation and reciprocal links`, async ({ page }) => {
      const copy = pages[id];
      const route = `/${id}/`;
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      expect(response?.request().redirectedFrom()).toBeNull();
      await expect(page.locator('html')).toHaveAttribute('lang', LANDINGS[id][0]);
      await expect(page).toHaveTitle(copy.title);
      expect(await attr(page, 'meta[name="description"]')).toBe(copy.description);
      expect(await alternates(page)).toEqual({ ...links, 'x-default': links.en });
      await expect(page.locator('link[hreflang]')).toHaveCount(7);
      await expect(page.locator('h1')).toHaveText([copy.heading]);
      await expect(page.locator('h2')).toHaveText([...Object.values(copy.sections).map(([name]) => name), copy.questions]);
      await expect(page.locator('main summary')).toHaveText(Object.values(copy.faq).map(([name]) => name));
      await expect(page.locator('main details p')).toHaveText(Object.values(copy.faq).map(([, answer]) => answer));
      await expect(page.locator('main section p').first()).toHaveText(copy.intro);
      await expect(page.locator('main .grid p')).toHaveText(Object.values(copy.sections).map(([, text]) => text));
      expect(await page.content()).not.toMatch(/undefined|\[object Object\]|__SITE_|\{\{|https:\/\/getbears\.app/);
      await page.locator('main summary').first().press('Enter');
      await expect(page.locator('main details p').first()).toBeVisible();
      const nav = page.getByRole('navigation', { name: copy.languages });
      for (const other of ids.filter(key => key !== id)) {
        await nav.locator('summary').press('Enter');
        await expect(nav.getByRole('link')).toHaveCount(5);
        const name = other === 'pt' ? 'Português (Brasil)' : LOCALE_METADATA[other].name;
        const link = nav.getByRole('link', { name, exact: true });
        await expect(link).toHaveAttribute('lang', LANDINGS[other][0]);
        await expect(link).toHaveAttribute('hreflang', LANDINGS[other][0]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await link.press('Enter');
        await expect(page).toHaveURL(`/${other}/`);
        await expect(page.locator('h1')).toHaveText(pages[other].heading);
        await page.goto(route);
      }
    });
  }
});

test.describe('assets shipped in the static build', () => {
  // Analytics injects extra scripts at runtime that only exist on Vercel.
  test.use({ javaScriptEnabled: false });

  test('all landing assets resolve and all languages fit at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const assets = new Set<string>();
    for (const id of ids) {
      await page.goto(`/${id}/`);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('nav summary').click();
      for (const summary of await page.locator('main summary').all()) await summary.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), id).toBeLessThanOrEqual(320);
      await expect(page.locator('header a').first()).toHaveAttribute('href', '/?lang=' + id);
      const paths = await page.locator('[src], link[href^="/"]').evaluateAll(
        nodes => nodes.map(n => n.getAttribute('src') ?? n.getAttribute('href')),
      );
      for (const path of paths) if (path) assets.add(path);
    }
    for (const path of assets) {
      const response = await page.request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(200);
      expect(response.headers()['content-type'], path).not.toContain('text/html');
    }
  });
});
