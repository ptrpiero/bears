import { within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../logic/palettes';
import { loadSettings } from '../storage';
import { dialog, headerButton, renderApp } from '../test/app';
import { en } from '../test/i18n';
import { seedSettings } from '../test/seed';

describe('themes sheet', () => {
  it('light and dark toggle the `dark` class on <html> and persist', async () => {
    seedSettings({ theme: 'light' });
    const { user } = renderApp();
    expect(document.documentElement).not.toHaveClass('dark');
    await user.click(headerButton(en['themes.open']));
    const sheet = dialog(en['themes.title']);

    await user.click(within(sheet).getByRole('radio', { name: en['theme.dark'] }));
    expect(document.documentElement).toHaveClass('dark');
    expect(loadSettings().theme).toBe('dark');

    await user.click(within(sheet).getByRole('radio', { name: en['theme.light'] }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(loadSettings().theme).toBe('light');
  });

  it('every palette sets `data-palette` on <html> and persists', async () => {
    seedSettings();
    const { user } = renderApp();
    expect(document.documentElement).toHaveAttribute('data-palette', 'sky');
    await user.click(headerButton(en['themes.open']));
    const sheet = dialog(en['themes.title']);
    for (const palette of [...PALETTES].reverse()) {
      await user.click(within(sheet).getByRole('radio', { name: en[`palette.${palette}`] }));
      expect(document.documentElement).toHaveAttribute('data-palette', palette);
      expect(within(sheet).getByRole('radio', { name: en[`palette.${palette}`] })).toBeChecked();
      expect(loadSettings().palette).toBe(palette);
    }
  });
});
