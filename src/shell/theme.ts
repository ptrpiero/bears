import { useEffect, useSyncExternalStore } from 'react';
import type { ThemePreference } from '../core/settings/logic/settings';
import { faviconSrc, type Palette } from '../core/theme/logic/palettes';

export type EffectiveTheme = 'light' | 'dark';

/** Choices offered to the user: 'system' (the default, shown as "Auto") follows the device. */
export const THEME_CHOICES: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function resolveTheme(preference: ThemePreference, systemDark: boolean): EffectiveTheme {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}

const QUERY = '(prefers-color-scheme: dark)';

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches;
}

/** Applies light/dark and the palette to <html>, the browser chrome colour and the favicon. */
export function useTheme(preference: ThemePreference, palette: Palette): EffectiveTheme {
  const systemDark = useSyncExternalStore(subscribe, getSystemDark, () => false);
  const effective = resolveTheme(preference, systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', effective === 'dark');
    root.dataset.palette = palette;
    root.style.colorScheme = effective;
    // The browser chrome takes the page background of the active palette and theme.
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
    document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.setAttribute('href', faviconSrc(palette));
  }, [effective, palette]);

  return effective;
}
