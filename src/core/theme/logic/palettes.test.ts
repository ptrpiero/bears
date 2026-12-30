/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../settings/logic/settings';
import { loadSettings, saveSettings } from '../../storage/storage';
import { DEFAULT_PALETTE, faviconSrc, isPalette, LOGO_COLOURS, logoSrc, PALETTES, type Palette } from './palettes';

// Read from disk: Vitest turns CSS imports (even `?raw`) into empty modules.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../../../index.css');
const favicon = read('../../../../public/favicon.svg');
const smallFavicon = read('../../../../public/favicon-small.svg');
const indexHtml = read('../../../../index.html');
const themeInit = read('../../../../public/theme-init.js');

type Tokens = Record<string, string>;

/** Custom properties of the first CSS rule whose selector list contains `selector`. */
function tokens(selector: string): Tokens {
  for (const [, head = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const prelude = head.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = prelude.slice(prelude.lastIndexOf(';') + 1).split(',').map((s) => s.trim());
    if (!selectors.includes(selector)) continue;
    const out: Tokens = {};
    for (const [, name = '', value = ''] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[name] = value.trim();
    return out;
  }
  throw new Error(`No rule for ${selector}`);
}

function luminance(hex: string | undefined): number {
  if (hex === undefined || !/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a 6-digit hex colour: ${hex}`);
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string | undefined, b: string | undefined): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const LIGHT: Record<Palette, string> = {
  sky: ':root',
  lime: "[data-palette='lime']",
  lemon: "[data-palette='lemon']",
  pink: "[data-palette='pink']",
};
const DARK: Record<Palette, string> = {
  sky: '.dark',
  lime: ".dark[data-palette='lime']",
  lemon: ".dark[data-palette='lemon']",
  pink: ".dark[data-palette='pink']",
};

/** Text token, background token, minimum contrast (4.5 = WCAG AA for normal text). */
const TEXT_PAIRS: readonly [string, string, number][] = [
  ['ink', 'bg', 7],
  ['ink', 'surface', 7],
  ['muted', 'bg', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'surface-2', 4.5],
  ['muted', 'accent-soft', 4.5],
  ['accent-ink', 'accent', 4.5],
  ['accent-ink', 'accent-2', 4.5],
  ['accent-text', 'bg', 4.5],
  ['accent-text', 'surface', 4.5],
  ['accent-text', 'accent-soft', 4.5],
  // Focus outline and selection ring too.
  ['accent-text', 'surface-2', 4.5],
  ['secondary-text', 'bg', 4.5],
  ['secondary-text', 'secondary-soft', 4.5],
  // "Stay here" in the level suggestion banner.
  ['muted', 'secondary-soft', 4.5],
  ['success-ink', 'success', 4.5],
  ['success-text', 'success-soft', 4.5],
  ['danger-text', 'danger-soft', 4.5],
  // Outcome text and small mic errors.
  ['success', 'bg', 4.5],
  ['success', 'surface', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'surface', 4.5],
];

/**
 * Piano keys stay white and black in every theme (`bg-white`, `bg-zinc-900` in `Piano.tsx` and the
 * result strip in `SingFeedback.tsx`): copied here as pseudo-tokens.
 */
const KEY_COLOURS: Tokens = { 'white-key': '#ffffff', 'black-key': '#18181b' };

/** Graphics and their neighbouring colour, at 3:1 (WCAG 1.4.11 non-text contrast). */
const GRAPHIC_PAIRS: readonly [string, string][] = [
  // Guide band, tolerance zone, chart, set marks, sliders.
  ['accent-strong', 'bg'],
  ['accent-strong', 'surface'],
  ['accent-strong', 'surface-2'],
  ['accent-strong', 'accent-soft'],
  // Target key (filled) and start key (outlined) on the keyboards; the start key on the piano is accent-soft.
  // The mark of the free Piano's reference C, inside its own white edge.
  ['accent-key', 'white-key'],
  ['accent-key', 'black-key'],
  ['accent-key', 'accent-soft'],
  // Sing stars, progress line, voice dot, gauge dot, tuner dot and trail, sung-note marker on a black key.
  ['secondary', 'bg'],
  ['secondary', 'surface'],
  ['secondary', 'black-key'],
];

describe('palettes', () => {
  const reference = Object.keys(tokens(':root')).sort();

  it('sky is the default and every id is valid', () => {
    expect(DEFAULT_PALETTE).toBe('sky');
    expect(DEFAULT_SETTINGS.palette).toBe('sky');
    expect(PALETTES.every(isPalette)).toBe(true);
    expect(isPalette('blue')).toBe(false);
    expect(isPalette(undefined)).toBe(false);
  });

  it('every palette defines the whole token set, light and dark', () => {
    for (const p of PALETTES) {
      expect(Object.keys(tokens(LIGHT[p])).sort(), `${p} light`).toEqual(reference);
      expect(Object.keys(tokens(DARK[p])).sort(), `${p} dark`).toEqual(reference);
    }
  });

  it('palette rules also match a nested [data-palette] element (theme picker previews)', () => {
    expect(tokens("[data-palette='sky']")).toEqual(tokens(':root'));
    expect(tokens(".dark [data-palette='sky']")).toEqual(tokens('.dark'));
    for (const p of PALETTES.filter((x) => x !== 'sky')) {
      expect(tokens(`.dark [data-palette='${p}']`)).toEqual(tokens(DARK[p]));
    }
  });

  it('the shadows are shared by the palettes, each with a dark variant', () => {
    const light = tokens('html');
    const dark = tokens('html.dark');
    expect(Object.keys(light)).toEqual(['elevation-card', 'elevation-bubble', 'elevation-main-strength']);
    expect(Object.keys(dark)).toEqual(Object.keys(light));
    for (const name of Object.keys(light)) expect(dark[name], name).not.toBe(light[name]);
  });

  for (const p of PALETTES) {
    for (const [mode, selector] of [
      ['light', LIGHT[p]],
      ['dark', DARK[p]],
    ] as const) {
      it(`${p} ${mode}: text tokens are readable on their backgrounds`, () => {
        const t = tokens(selector);
        for (const [fg, bg, min] of TEXT_PAIRS) {
          expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
        }
      });

      it(`${p} ${mode}: graphics stand out from their neighbours (3:1)`, () => {
        const t = { ...tokens(selector), ...KEY_COLOURS };
        for (const [fg, bg] of GRAPHIC_PAIRS) {
          expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
        }
      });
    }
  }

  it('the logo headphones take the palette main colour, light accent included', () => {
    for (const p of PALETTES) expect(LOGO_COLOURS[p].main.toLowerCase()).toBe(tokens(LIGHT[p]).accent);
  });

  /** The sky drawing with the palette's logo colours. */
  function recoloured(svg: string, p: Palette): string {
    const sky = LOGO_COLOURS.sky;
    const c = LOGO_COLOURS[p];
    return svg
      .replaceAll(sky.main, c.main)
      .replaceAll(sky.deep, c.deep)
      .replaceAll(sky.shine, c.shine)
      .replaceAll(sky.tile, c.tile);
  }

  it('each logo file is the default logo recoloured with its palette', () => {
    for (const p of PALETTES) expect(read(`../../../../public${logoSrc(p)}`), p).toBe(recoloured(favicon, p));
    expect(logoSrc('sky')).toBe('/favicon.svg');
    expect(logoSrc('pink')).toBe('/logo-pink.svg');
  });

  it('each small favicon is the default one recoloured, in the palette colours', () => {
    expect(smallFavicon).toContain(LOGO_COLOURS.sky.main);
    expect(smallFavicon).toContain(LOGO_COLOURS.sky.tile);
    for (const p of PALETTES) expect(read(`../../../../public${faviconSrc(p)}`), p).toBe(recoloured(smallFavicon, p));
    expect(faviconSrc('sky')).toBe('/favicon-small.svg');
    expect(faviconSrc('pink')).toBe('/favicon-small-pink.svg');
  });

  it('the page and the pre-render script point to the small favicons', () => {
    expect(indexHtml).toContain(`rel="icon" type="image/svg+xml" href="${faviconSrc('sky')}"`);
    // theme-init.js builds the path for every palette but sky (which keeps the one in index.html).
    expect(themeInit).toContain("'/favicon-small-' + palette + '.svg'");
    for (const p of PALETTES.filter((x) => x !== 'sky')) expect(faviconSrc(p)).toBe(`/favicon-small-${p}.svg`);
  });

  it('the pre-render script knows every palette', () => {
    for (const p of PALETTES) expect(themeInit).toContain(`'${p}'`);
  });

  it('the palette is saved and read back; unknown values fall back to the default', () => {
    for (const palette of PALETTES) {
      const data = new Map<string, string>();
      const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
      saveSettings({ ...DEFAULT_SETTINGS, palette }, store);
      expect(loadSettings(store).palette).toBe(palette);
    }
    expect(sanitizeSettings({ palette: 'violet' }).palette).toBe('sky');
    expect(sanitizeSettings({}).palette).toBe('sky');
  });
});
