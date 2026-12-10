import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFunctional } from './functional/storage';
import { engine } from './test/audio';
import { dialog, homePage, renderApp } from './test/app';
import { en, t } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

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
    const page = homePage(en['pager.degrees']);
    expect(page).toHaveAttribute('inert');
    expect(within(page).getByRole('heading', { name: en['functional.title'] })).toBeInTheDocument();
  });

  it('with the flag off keeps three tabs and no Degrees page', () => {
    renderApp();
    expect(pagerTabs()).toHaveLength(3);
    expect(screen.queryByRole('tab', { name: en['pager.degrees'] })).toBeNull();
  });
});

describe('Degrees start page', () => {
  beforeEach(() => {
    seedSettings();
    seedFeatures({ degrees: true });
  });

  afterEach(() => {
    engine.isAudioSupported.mockReturnValue(true);
  });

  // happy-dom has no layout, so the pager cannot scroll to Degrees: its page stays `inert` (still queryable).
  // Reaching the page by its tab is covered in E2E.
  function openDegrees() {
    const view = renderApp();
    return { ...view, page: homePage(en['pager.degrees']) };
  }

  const levelChip = (page: HTMLElement, n: number) => within(page).getByRole('button', { name: t('level.n', { n }) });

  it('shows the Start circle and the level 1 chip for a new user, with no helper text', async () => {
    const { page } = openDegrees();
    expect(within(page).getByRole('heading', { name: en['functional.title'] })).toBeInTheDocument();
    expect(within(page).getByRole('button', { name: en['start.begin'] })).toBeInTheDocument();
    expect(levelChip(page, 1)).toBeInTheDocument();
    expect(page.querySelector('p')).toBeNull();
  });

  it('lists the three levels with their degrees as hints', async () => {
    const { user, page } = openDegrees();
    await user.click(levelChip(page, 1));
    const sheet = within(dialog(en['start.level']));
    expect(sheet.getAllByRole('radio')).toHaveLength(3);
    expect(
      sheet.getByRole('radio', {
        name: new RegExp(`${t('level.n', { n: 1 })}.*1 3 5`),
      }),
    ).toBeChecked();
    expect(
      sheet.getByRole('radio', {
        name: new RegExp(`${t('level.n', { n: 2 })}.*1 2 3 4 5$`),
      }),
    ).toBeInTheDocument();
    expect(
      sheet.getByRole('radio', {
        name: new RegExp(`${t('level.n', { n: 3 })}.*1–7`),
      }),
    ).toBeInTheDocument();
  });

  it('saves the pick in the functional key and restores it after a reload', async () => {
    const { user, page, unmount } = openDegrees();
    expect(localStorage.getItem('ear-training-intervalli:functional')).toBeNull();
    await user.click(levelChip(page, 1));
    await user.click(
      within(dialog(en['start.level'])).getByRole('radio', {
        name: new RegExp(t('level.n', { n: 2 })),
      }),
    );
    expect(levelChip(homePage(en['pager.degrees']), 2)).toBeInTheDocument();
    expect(loadFunctional().level).toBe(2);
    unmount();

    seedSettings();
    const second = openDegrees();
    expect(levelChip(second.page, 2)).toBeInTheDocument();
  });

  it('shows the saved level of a returning user', async () => {
    seedFunctional({ level: 3 });
    const { page } = openDegrees();
    expect(levelChip(page, 3)).toBeInTheDocument();
  });

  it('replaces Start with the unsupported message when there is no audio', async () => {
    engine.isAudioSupported.mockReturnValue(false);
    const { page } = openDegrees();
    expect(within(page).getByRole('alert', { hidden: true })).toHaveTextContent(en['start.unsupported']);
    expect(within(page).queryByRole('button', { name: en['start.begin'] })).toBeNull();
  });

  it('shows the save notice when saving the level fails', async () => {
    const { user, page } = openDegrees();
    const setItem = vi.fn(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const real = window.localStorage;
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue({
      getItem: (key: string) => real.getItem(key),
      setItem,
    } as unknown as Storage);
    await user.click(levelChip(page, 1));
    await user.click(
      within(dialog(en['start.level'])).getByRole('radio', {
        name: new RegExp(t('level.n', { n: 3 })),
      }),
    );
    await act(async () => {});
    expect(setItem).toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent(en['app.saveFailed']);
  });
});
