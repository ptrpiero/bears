import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n';
import { CHOOSE_INTERVAL_IDS } from '../../../core/intervals/logic/intervals';
import { MIN_CUSTOM_INTERVALS } from '../../../core/intervals/logic/levels';
import { emptyHistory } from '../../../core/intervals/logic/stats';
import { sanitizeSettings } from '../../../core/settings/logic/settings';
import { en, t } from '../../../test/i18n';
import IntervalSetup from './IntervalSetup';

it('keeps the minimum selections focusable and explains the blocked toggle', async () => {
  const change = vi.fn();
  const ids = CHOOSE_INTERVAL_IDS.slice(0, MIN_CUSTOM_INTERVALS);
  function Sheet() {
    const [settings, setSettings] = useState(() => sanitizeSettings({ level: 'custom', customIntervals: ids }));
    return <IntervalSetup open settings={settings} history={emptyHistory()} onClose={() => undefined}
      onChange={patch => { change(patch); setSettings(previous => ({ ...previous, ...patch })); }} />;
  }
  const user = userEvent.setup();
  render(<I18nProvider preference="en"><Sheet /></I18nProvider>);
  const check = screen.getByRole('checkbox', { name: t(`interval.${ids[0]!}.name`) });
  expect(check).toBeEnabled();
  expect(check).toHaveAttribute('aria-disabled', 'true');
  within(screen.getByRole('radiogroup', { name: en['start.direction'] })).getByRole('radio', { checked: true }).focus();
  await user.tab();
  expect(check).toHaveFocus();
  await user.keyboard(' ');
  expect(check).toBeChecked();
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent(t('intervals.min', { n: MIN_CUSTOM_INTERVALS }));
  expect(screen.getByRole('group', { name: t('intervals.title', { n: MIN_CUSTOM_INTERVALS }) })).toBeVisible();
  await user.click(screen.getByRole('checkbox', { name: t(`interval.${CHOOSE_INTERVAL_IDS[MIN_CUSTOM_INTERVALS]!}.name`) }));
  expect(change).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
