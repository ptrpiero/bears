import { useEffect, useSyncExternalStore } from 'react';
import type { ThemePreference } from './storage';

export type EffectiveTheme = 'light' | 'dark';

/** Scelte mostrate all'utente: "sistema" è il default e non è un'opzione. */
export const THEME_CHOICES: readonly EffectiveTheme[] = ['light', 'dark'];

export function resolveTheme(preference: ThemePreference, systemDark: boolean): EffectiveTheme {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}

const QUERY = '(prefers-color-scheme: dark)';
const THEME_COLORS: Record<EffectiveTheme, string> = { light: '#f2f8fc', dark: '#0a1118' };

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches;
}

export function useTheme(preference: ThemePreference): EffectiveTheme {
  const systemDark = useSyncExternalStore(subscribe, getSystemDark, () => false);
  const effective = resolveTheme(preference, systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', effective === 'dark');
    root.style.colorScheme = effective;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[effective]);
  }, [effective]);

  return effective;
}
