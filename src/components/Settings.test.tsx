import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DICTIONARIES } from '../i18n/translations';
import { loadSettings } from '../storage';
import { dialog, headerButton, renderApp } from '../test/app';
import { en } from '../test/i18n';
import { seedSettings } from '../test/seed';

const it_ = DICTIONARIES.it;

describe('settings', () => {
  it('switching the language re-renders the app in Italian and persists it', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('radio', { name: en['language.it'] }));

    expect(dialog(it_['settings.title'])).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: it_['pager.train'] })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('it');
    expect(loadSettings().language).toBe('it');
  });
});
