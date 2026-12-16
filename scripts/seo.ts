import { LOCALE_METADATA } from '../src/core/i18n/localeMetadata.ts';

export const origin = 'https://www.getbears.app';
export const locales = Object.values(LOCALE_METADATA);
export const tags = locales.map(({ tag }) => tag);
export const alternates = [
  ...locales.map(({ id, tag }) => ({ tag, url: `${origin}/${id}/` })),
  { tag: 'x-default', url: origin + '/en/' },
];
const sitemapLinks = alternates.map(({ tag, url }) =>
  `    <xhtml:link rel="alternate" hreflang="${tag}" href="${url}" />`,
).join('\n');

export const files = {
  'robots.txt': `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>${origin}/</loc></url>
${locales.map(({ id }) => `  <url>
    <loc>${origin}/${id}/</loc>
${sitemapLinks}
  </url>`).join('\n')}
</urlset>
`,
};
