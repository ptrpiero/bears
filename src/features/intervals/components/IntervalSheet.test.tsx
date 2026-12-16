import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n';
import { CHOOSE_INTERVAL_IDS, type IntervalId } from '../../../core/intervals/logic/intervals';
import { MIN_CUSTOM_INTERVALS } from '../../../core/intervals/logic/levels';
import { en, t } from '../../../test/i18n';
import IntervalSheet from './IntervalSheet';

it('keeps the minimum selections focusable and explains the blocked toggle', async () => {
  const change = vi.fn();
  const ids = CHOOSE_INTERVAL_IDS.slice(0, MIN_CUSTOM_INTERVALS);
  function Sheet() {
    const [selected, setSelected] = useState<readonly IntervalId[]>(ids);
    return <IntervalSheet open singing={false} selected={selected} onClose={() => undefined}
      onChange={value => { change(value); setSelected(value); }} />;
  }
  const user = userEvent.setup();
  render(<I18nProvider preference="en"><Sheet /></I18nProvider>);
  const check = screen.getByRole('checkbox', { name: t(`interval.${ids[0]!}.name`) });
  expect(check).toBeEnabled();
  expect(check).toHaveAttribute('aria-disabled', 'true');
  expect(check.closest('label')).toHaveClass('border-dashed');
  screen.getByRole('button', { name: en['common.close'] }).focus();
  await user.tab();
  expect(check).toHaveFocus();
  await user.keyboard(' ');
  expect(check).toBeChecked();
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent(t('intervals.min', { n: MIN_CUSTOM_INTERVALS }));
  expect(screen.getByRole('dialog', { name: t('intervals.title', { n: MIN_CUSTOM_INTERVALS }) })).toBeVisible();
  await user.click(screen.getByRole('checkbox', { name: t(`interval.${CHOOSE_INTERVAL_IDS[MIN_CUSTOM_INTERVALS]!}.name`) }));
  expect(change).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
