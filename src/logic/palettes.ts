/**
 * Colour palettes ("themes" in the UI). Each one recolours every semantic token in `src/index.css`
 * (`[data-palette='…']` blocks, light and dark) and has its own logo, whose headphones take the palette's
 * main colour. `sky` is the original look and the default.
 */
export type Palette = 'sky' | 'lime' | 'lemon' | 'pink';

export const PALETTES: readonly Palette[] = ['sky', 'lime', 'lemon', 'pink'];

export const DEFAULT_PALETTE: Palette = 'sky';

export function isPalette(v: unknown): v is Palette {
  return typeof v === 'string' && (PALETTES as readonly string[]).includes(v);
}

/** Logo colours: headphone body and band, inner cup, shine, tile background. */
export interface LogoColours {
  main: string;
  deep: string;
  shine: string;
  tile: string;
}

export const LOGO_COLOURS: Readonly<Record<Palette, LogoColours>> = {
  sky: { main: '#00AEFF', deep: '#0086D1', shine: '#9BE3FF', tile: '#F2F8FC' },
  lime: { main: '#8CD600', deep: '#5E9900', shine: '#DDFF8A', tile: '#F5FAEC' },
  lemon: { main: '#FFCC00', deep: '#D9A200', shine: '#FFF3A0', tile: '#FDFAEA' },
  pink: { main: '#FF4FA3', deep: '#D62F80', shine: '#FFC2E0', tile: '#FDF3F8' },
};

/** Served path of the palette's logo (the default one is also the PWA icon source). */
export function logoSrc(palette: Palette): string {
  return palette === 'sky' ? '/favicon.svg' : `/logo-${palette}.svg`;
}

/**
 * Served path of the palette's favicon: a simplified drawing of the logo (head and headphones, bigger
 * and bolder) that stays legible at 16–32 px.
 */
export function faviconSrc(palette: Palette): string {
  return palette === 'sky' ? '/favicon-small.svg' : `/favicon-small-${palette}.svg`;
}
