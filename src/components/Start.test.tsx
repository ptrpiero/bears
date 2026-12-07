import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MIN_CUSTOM_INTERVALS } from '../logic/levels';
import { loadSettings } from '../storage';
import { dialog, homePage, renderApp } from '../test/app';
import { en, t } from '../test/i18n';
import { seedSettings } from '../test/seed';

const training = () => within(homePage(en['pager.train']));
const intervalsTitle = (n: number) => t('intervals.title', { n });

describe('custom level', () => {
  it('"Custom" opens the interval sheet, which never goes below the minimum', async () => {
    seedSettings({ level: 1, customIntervals: ['M3', 'P5', 'P8'] });
    const { user } = renderApp();
    await user.click(training().getByRole('button', { name: t('level.n', { n: 1 }) }));
    await user.click(within(dialog(en['start.level'])).getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));

    let sheet = dialog(intervalsTitle(3));
    expect(loadSettings().level).toBe('custom');

    await user.click(within(sheet).getByRole('checkbox', { name: t('interval.P8.name') }));
    sheet = dialog(intervalsTitle(MIN_CUSTOM_INTERVALS));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);
    const third = within(sheet).getByRole('checkbox', { name: t('interval.M3.name') });
    expect(third).toBeDisabled();
    await user.click(third);
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5']);

    await user.click(within(sheet).getByRole('checkbox', { name: t('interval.m6.name') }));
    expect(loadSettings().customIntervals).toEqual(['M3', 'P5', 'm6']);
  });

  it('picking "Custom" again while selected reopens the interval sheet', async () => {
    seedSettings({ level: 'custom', customIntervals: ['M3', 'P5', 'P8'] });
    const { user } = renderApp();
    // Closed dialogs are not in the accessibility tree.
    const intervalSheet = () => screen.queryByRole('dialog', { name: intervalsTitle(3) });
    const pickCustom = async () => {
      await user.click(training().getByRole('button', { name: en['level.custom'] }));
      await user.click(within(dialog(en['start.level'])).getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) }));
    };
    expect(intervalSheet()).not.toBeInTheDocument();

    await pickCustom();
    expect(intervalSheet()).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: en['start.level'] })).not.toBeInTheDocument();

    await user.click(within(dialog(intervalsTitle(3))).getByRole('button', { name: en['common.close'] }));
    expect(intervalSheet()).not.toBeInTheDocument();
    await pickCustom();
    expect(intervalSheet()).toBeInTheDocument();
    expect(loadSettings().level).toBe('custom');
  });
});
