import { act, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../core/theme/logic/palettes';
import { loadSettings } from '../../core/storage/storage';
import { dialog, headerButton, renderApp } from '../../test/app';
import { en } from '../../test/i18n';
import { seedSettings } from '../../test/seed';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Replaces the device colour scheme seen through matchMedia; `set` changes it and notifies the listeners. */
function fakeColorScheme(initiallyDark: boolean) {
  let dark = initiallyDark;
  const listeners = new Set<() => void>();
  const media = {
    get matches() {
      return dark;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  } as unknown as MediaQueryList;
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => (query === DARK_QUERY ? media : real(query)));
  return {
    set(next: boolean) {
      dark = next;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

/** "Auto" is also a language: read it in the theme's own group. */
const themeRadio = (sheet: HTMLElement, theme: 'system') =>
  within(within(sheet).getByRole('radiogroup', { name: en['themes.mode'] })).getByRole('radio', { name: en[`theme.${theme}`] });

describe('theme and colour in Settings', () => {
  it('light and dark toggle the `dark` class on <html> and persist', async () => {
    seedSettings({ theme: 'light' });
    const { user } = renderApp();
    expect(document.documentElement).not.toHaveClass('dark');
    await user.click(headerButton(en['app.settings']));
    const sheet = dialog(en['settings.title']);

    await user.click(within(sheet).getByRole('radio', { name: en['theme.dark'] }));
    expect(document.documentElement).toHaveClass('dark');
    expect(loadSettings().theme).toBe('dark');

    await user.click(within(sheet).getByRole('radio', { name: en['theme.light'] }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(loadSettings().theme).toBe('light');
  });

  it('Auto is checked for the default, and choosing it follows the device scheme again, live', async () => {
    const device = fakeColorScheme(true);
    seedSettings({ theme: 'system' });
    const { user } = renderApp();
    expect(document.documentElement).toHaveClass('dark');
    await user.click(headerButton(en['app.settings']));
    const sheet = dialog(en['settings.title']);
    expect(themeRadio(sheet, 'system')).toBeChecked();

    await user.click(within(sheet).getByRole('radio', { name: en['theme.light'] }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(themeRadio(sheet, 'system')).not.toBeChecked();

    await user.click(themeRadio(sheet, 'system'));
    expect(document.documentElement).toHaveClass('dark');
    expect(loadSettings().theme).toBe('system');

    device.set(false);
    expect(document.documentElement).not.toHaveClass('dark');
    device.set(true);
    expect(document.documentElement).toHaveClass('dark');
  });

  it('every palette sets `data-palette` on <html> and persists', async () => {
    seedSettings();
    const { user } = renderApp();
    expect(document.documentElement).toHaveAttribute('data-palette', 'sky');
    await user.click(headerButton(en['app.settings']));
    const sheet = dialog(en['settings.title']);
    for (const palette of [...PALETTES].reverse()) {
      await user.click(within(sheet).getByRole('radio', { name: en[`palette.${palette}`] }));
      expect(document.documentElement).toHaveAttribute('data-palette', palette);
      expect(within(sheet).getByRole('radio', { name: en[`palette.${palette}`] })).toBeChecked();
      expect(loadSettings().palette).toBe(palette);
    }
  });
});
