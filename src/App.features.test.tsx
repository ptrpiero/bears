import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadFeatures, loadStats } from './storage';
import { dialog, headerButton, renderApp } from './test/app';
import { en } from './test/i18n';
import { seedFeatures, seedSettings, seedStats, TEST_NOW } from './test/seed';

const pagerTabs = () => within(screen.getByRole('tablist')).getAllByRole('tab');
const goTo = (url: string) => window.history.replaceState({ kept: true }, '', url);

describe('feature flags', () => {
  beforeEach(() => {
    seedSettings();
    goTo('/');
  });

  it('are off by default: three tabs, nothing stored, the address untouched', () => {
    goTo('/?ref=a/b&q=a%20b');
    renderApp();
    expect(window.location.search).toBe('?ref=a/b&q=a%20b');
    expect(pagerTabs()).toHaveLength(3);
    expect(loadFeatures()).toEqual({ degrees: null });
  });

  it('?degrees=on is saved and removed from the address, keeping other parameters and the hash', () => {
    goTo('/?a=1&degrees=on&b=2#top');
    renderApp();
    expect(loadFeatures()).toEqual({ degrees: true });
    expect(window.location.search).toBe('?a=1&b=2');
    expect(window.location.hash).toBe('#top');
    expect(window.history.state).toEqual({ kept: true });
  });

  it('a stored choice survives a load without the parameter; ?degrees=off turns it off', () => {
    seedFeatures({ degrees: true });
    const first = renderApp();
    first.unmount();

    goTo('/?degrees=off');
    renderApp();
    expect(loadFeatures()).toEqual({ degrees: false });
    expect(window.location.search).toBe('');
  });

  it('uses the last valid value of a repeated parameter and removes them all', () => {
    goTo('/?degrees=x&degrees=on');
    renderApp();
    expect(loadFeatures()).toEqual({ degrees: true });
    expect(window.location.search).toBe('');
  });

  it('ignores a parameter that is not on or off', () => {
    goTo('/?degrees=maybe');
    renderApp();
    expect(loadFeatures()).toEqual({ degrees: null });
  });

  it('with the flag off the data are kept, and the statistics reset does not clear the flag', async () => {
    seedFeatures({ degrees: false });
    seedStats([{ practice: 'choose', intervalId: 'M3', correct: true, date: TEST_NOW }]);
    const { user } = renderApp();
    expect(Object.keys(loadStats().days)).toHaveLength(1);

    await user.click(headerButton(en['stats.open']));
    await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    expect(loadStats().days).toEqual({});
    expect(loadFeatures()).toEqual({ degrees: false });
  });
});
