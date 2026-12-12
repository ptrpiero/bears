import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { engine } from './test/audio';
import { dialog, headerButton, homePage, renderApp, trainingStart } from './test/app';
import { en, spokenDegree, t } from './test/i18n';
import { degreeSymbol, FUNCTIONAL_KEY, FUNCTIONAL_LEVELS, loadFunctional } from './test/functional';
import { seedFunctional, seedSettings } from './test/seed';

const pagerTabs = () => within(screen.getByRole('tablist')).getAllByRole('tab');

describe('Degrees page of the home pager', () => {
  beforeEach(() => {
    seedSettings();
  });

  it('puts the Degrees tab second, after Intervals, and still opens on Intervals', () => {
    renderApp();
    expect(pagerTabs().map((tab) => tab.textContent)).toEqual([
      en['pager.train'],
      en['pager.degrees'],
      en['pager.piano'],
      en['pager.tuner'],
    ]);
    expect(screen.getByRole('tab', { name: en['pager.train'] })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: en['pager.degrees'] })).toHaveAttribute('aria-selected', 'false');
  });

  it('ignores a leftover feature-flag value and a ?degrees= address: the tab stays and nothing is rewritten', () => {
    const key = 'ear-training-intervalli:features';
    const stored = JSON.stringify({ version: 1, degrees: false });
    localStorage.setItem(key, stored);
    window.history.replaceState(null, '', '/?degrees=off&x=1');
    try {
      renderApp();
      expect(pagerTabs()).toHaveLength(4);
      expect(localStorage.getItem(key)).toBe(stored);
      expect(window.location.search).toBe('?degrees=off&x=1');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('the Degrees page has its heading and is inert while out of view', () => {
    renderApp();
    const page = homePage(en['pager.degrees']);
    expect(page).toHaveAttribute('inert');
    expect(within(page).getByRole('heading', { name: en['functional.title'] })).toBeInTheDocument();
  });

  describe('Home from an exercise reopens the page it started from', () => {
    // happy-dom has no layout: give the scroller a width and scroll it, as a swipe does.
    const swipeTo = (index: number) => {
      const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
      Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
      act(() => {
        scroller.scrollLeft = index * 100;
        fireEvent.scroll(scroller);
      });
    };
    const selected = (label: string) => expect(screen.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');

    it('Stats opens on Degrees from the Degrees page and on Intervals from Training', async () => {
      const { user } = renderApp();
      const sectionRadio = (name: string) => within(dialog(en['stats.title'])).getByRole('radio', { name });
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.intervals'])).toBeChecked();
      await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.close'] }));

      swipeTo(1);
      selected(en['pager.degrees']);
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.degrees'])).toBeChecked();
    });

    it('Training, after browsing Piano and coming back', async () => {
      const { user } = renderApp();
      swipeTo(2);
      selected(en['pager.piano']);
      swipeTo(0);
      selected(en['pager.train']);
      await user.click(trainingStart());
      await user.click(screen.getByRole('button', { name: en['exercise.home'] }));
      selected(en['pager.train']);
    });

    it('Training, after browsing Piano and running the first setup again', async () => {
      const { user } = renderApp();
      swipeTo(2);
      selected(en['pager.piano']);
      await user.click(headerButton(en['app.settings']));
      await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.setup'] }));
      await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
      selected(en['pager.train']);
      await user.click(trainingStart());
      await user.click(screen.getByRole('button', { name: en['exercise.home'] }));
      selected(en['pager.train']);
    });
  });
});

describe('Degrees start page', () => {
  beforeEach(() => {
    seedSettings();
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

  it('lists the eight levels with their degrees as hints, level 4 telling its wide register apart from level 3, the minor levels saying so, the chromatic ones with ♯ and ♭', async () => {
    const { user, page } = openDegrees();
    await user.click(levelChip(page, 1));
    const sheet = within(dialog(en['start.level']));
    // The eight levels, then Custom.
    expect(sheet.getAllByRole('radio')).toHaveLength(Object.keys(FUNCTIONAL_LEVELS).length + 1);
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
        name: new RegExp(`${t('level.n', { n: 3 })}.*1–7$`),
      }),
    ).toBeInTheDocument();
    expect(
      sheet.getByRole('radio', {
        name: new RegExp(`${t('level.n', { n: 4 })}.*${t('functional.levelHint', { degrees: '1–7', word: en['functional.level.wide'] })}$`),
      }),
    ).toBeInTheDocument();
    // The minor levels: flat degrees as symbols, and the mode word, so they never read like a major level.
    // The accessible name has the flat degrees in words; the glyph is visible text only.
    const spoken = (degrees: readonly string[]) => degrees.map(spokenDegree).join(', ');
    const symbols = (degrees: readonly string[]) => degrees.map(degreeSymbol).join(' ');
    for (const level of [5, 6] as const) {
      const { degrees } = FUNCTIONAL_LEVELS[level];
      const radio = sheet.getByRole('radio', { name: new RegExp(`^${t('level.n', { n: level })} ?, ${t('functional.levelHint', { degrees: spoken(degrees), word: en['functional.mode.minor'] })}$`) });
      expect(radio).toBeInTheDocument();
      expect(radio.parentElement).toHaveTextContent(t('functional.levelHint', { degrees: symbols(degrees), word: en['functional.mode.minor'] }));
    }
    // The chromatic levels: major (no mode word) and wide, every degree in pitch order, the accidentals in words for screen readers.
    for (const level of [7, 8] as const) {
      const { degrees } = FUNCTIONAL_LEVELS[level];
      const radio = sheet.getByRole('radio', { name: new RegExp(`^${t('level.n', { n: level })} ?, ${t('functional.levelHint', { degrees: spoken(degrees), word: en['functional.level.wide'] })}$`) });
      expect(radio.parentElement).toHaveTextContent(t('functional.levelHint', { degrees: symbols(degrees), word: en['functional.level.wide'] }));
    }
  });

  it('saves the pick in the functional key and restores it after a reload', async () => {
    const { user, page, unmount } = openDegrees();
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();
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
