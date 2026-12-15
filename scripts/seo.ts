import { LOCALE_METADATA } from '../src/i18n/localeMetadata';

export const origin = 'https://www.getbears.app';
export const locales = Object.values(LOCALE_METADATA);
export const tags = locales.map(({ tag }) => tag);
export const routes = locales.map(({ id }) => `/${id}/`);

export const files = {
  'robots.txt': `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...routes].map(route => `  <url><loc>${origin}${route}</loc></url>`).join('\n')}
</urlset>
`,
};
