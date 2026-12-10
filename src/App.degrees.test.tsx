import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from './test/app';
import { en } from './test/i18n';
import { seedFeatures, seedSettings } from './test/seed';

const pagerTabs = () => within(screen.getByRole('tablist')).getAllByRole('tab');

describe('Degrees page of the home pager', () => {
  beforeEach(() => {
    seedSettings();
  });

  it('with the flag on adds a Degrees tab after Piano and still opens on Training', () => {
    seedFeatures({ degrees: true });
    renderApp();
    expect(pagerTabs().map((tab) => tab.textContent)).toEqual([
      en['pager.tuner'],
      en['pager.train'],
      en['pager.piano'],
      en['pager.degrees'],
    ]);
    expect(screen.getByRole('tab', { name: en['pager.train'] })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: en['pager.degrees'] })).toHaveAttribute('aria-selected', 'false');
  });

  it('the Degrees page has its heading and is inert while out of view', () => {
    seedFeatures({ degrees: true });
    renderApp();
    const page = screen.getByRole('tabpanel', { name: en['pager.degrees'], hidden: true });
    expect(page).toHaveAttribute('inert');
    expect(within(page).getByRole('heading', { name: en['pager.degrees'], hidden: true })).toBeInTheDocument();
  });

  it('with the flag off keeps three tabs and no Degrees page', () => {
    renderApp();
    expect(pagerTabs()).toHaveLength(3);
    expect(screen.queryByRole('tab', { name: en['pager.degrees'] })).toBeNull();
  });
});
