import { test, expect, type Page } from './fixtures';
import { en } from './helpers';
import { home } from './pages/home';

/**
 * Production origin, written out in index.html, en/index.html, it/index.html, public/sitemap.xml and
 * public/robots.txt: these tests check that they all agree with it.
 */
const SITE_URL = 'https://www.getbears.app';

/** The indexable pages: the app and the presentation pages, one per language. */
const PAGES = ['/', '/en/', '/de/', '/es/', '/fr/', '/it/', '/pt/'] as const;
const LANDINGS = { en: '/en/', it: '/it/' } as const;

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
      const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '') as {
        '@type'?: string;
        url?: string;
      };
      expect(data['@type']).toBe('WebApplication');
      expect(data.url).toBe(`${SITE_URL}/`);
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

  test('the presentation pages point to each other in both languages and lead to the app', async ({ page, seed }) => {
    await seed();
    const outline: Record<string, number[]> = {};
    for (const [language, path] of Object.entries(LANDINGS)) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      expect(await alternates(page)).toEqual({
        en: `${SITE_URL}${LANDINGS.en}`,
        it: `${SITE_URL}${LANDINGS.it}`,
        'x-default': `${SITE_URL}${LANDINGS.en}`,
      });
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      outline[language] = [
        await page.getByRole('heading', { level: 2 }).count(),
        await page.getByRole('heading', { level: 3 }).count(),
      ];
    }
    // Twins: the same sections in both languages.
    expect(outline.it).toEqual(outline.en);

    await page.getByRole('main').getByRole('link').first().click();
    await expect(page).toHaveURL('/');
    await expect(home(page).startButton).toBeVisible();
  });

  test('sitemap and robots.txt list the indexable pages', async ({ page }) => {
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locations).toEqual(PAGES.map((path) => `${SITE_URL}${path}`));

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

  await page.goto(LANDINGS.it);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('tab', { name: en['pager.train'] })).toHaveCount(0);

  // Opened in the browser (a navigation), files come from the server, not the app's index.html.
  for (const [path, type] of [
    ['/sitemap.xml', 'xml'],
    ['/robots.txt', 'text/plain'],
  ] as const) {
    const response = await page.goto(path);
    expect(response?.headers()['content-type'], path).toContain(type);
  }
});
