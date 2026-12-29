import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { engine } from '../../../test/audio';
import { chipName, swipeTo, selectDegrees, dialog, headerButton, homePage, renderApp, setupList, trainingStart } from '../../../test/app';
import { en, spokenDegree, t } from '../../../test/i18n';
import { degreeSymbol, FUNCTIONAL_KEY, FUNCTIONAL_LEVELS, loadFunctional, MASTERY_MIN_ANSWERS, rightAnswer } from '../../../test/functional';
import { loadSettings, saveSettings } from '../../../core/storage/storage';
import { seedFunctional, seedSettings } from '../../../test/seed';

const pagerTabs = () => within(screen.getByRole('tablist')).getAllByRole('tab');

describe('Degrees page of the home pager', () => {
  beforeEach(() => {
    seedSettings();
  });

  it('opens on Training, first of the tabs', () => {
    renderApp();
    expect(pagerTabs().map((tab) => tab.textContent)).toEqual([
      en['pager.train'],
      en['pager.voice'],
      en['pager.tuner'],
      en['pager.piano'],
    ]);
    expect(screen.getByRole('tab', { name: en['pager.train'] })).toHaveAttribute('aria-selected', 'true');
  });

  it('puts In key first in the switch and opens on it for someone with no saved choice, keeping a saved one', () => {
    localStorage.clear();
    saveSettings({ ...loadSettings(), language: 'en', onboarded: true });
    const { unmount } = renderApp();
    const domains = within(screen.getByRole('radiogroup', { name: en['pager.train'] })).getAllByRole('radio');
    expect(domains.map((radio) => radio.parentElement?.textContent)).toEqual([en['pager.degrees'], en['pager.intervals']]);
    expect(domains[0]).toBeChecked();
    unmount();

    seedSettings({ trainingDomain: 'intervals' });
    renderApp();
    expect(screen.getByRole('radio', { name: en['pager.intervals'] })).toBeChecked();
  });

  it('restores the selected training type after relaunch', () => {
    const view = renderApp();
    selectDegrees();
    view.unmount();
    renderApp();
    expect(screen.getByRole('radio', { name: en['pager.degrees'] })).toBeChecked();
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

  it('only mounts Degrees when selected', () => {
    renderApp();
    expect(screen.queryByRole('heading', { name: en['functional.title'] })).toBeNull();
    selectDegrees();
    const page = homePage(en['pager.train']);
    expect(within(page).getByRole('heading', { name: en['functional.title'] })).toBeInTheDocument();
  });

  describe('Home from an exercise reopens the page it started from', () => {
    const selected = (label: string) => expect(screen.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');

    it('Stats opens on Degrees from the Degrees page and on Intervals from Training', async () => {
      const { user } = renderApp();
      const sectionRadio = (name: string) => within(dialog(en['stats.title'])).getByRole('radio', { name });
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.intervals'])).toBeChecked();
      await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.close'] }));

      selectDegrees();
      selected(en['pager.train']);
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.degrees'])).toBeChecked();
    });

    it('Training, after browsing Piano and coming back', async () => {
      const { user } = renderApp();
      swipeTo(3);
      selected(en['pager.piano']);
      swipeTo(0);
      selected(en['pager.train']);
      await user.click(trainingStart());
      await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
      selected(en['pager.train']);
    });

    it('Training, after browsing Piano and running the first setup again', async () => {
      const { user } = renderApp();
      swipeTo(3);
      selected(en['pager.piano']);
      await user.click(headerButton(en['app.settings']));
      await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.setup'] }));
      await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
      selected(en['pager.train']);
      await user.click(trainingStart());
      await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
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

  function openDegrees() {
    const view = renderApp();
    selectDegrees();
    return { ...view, page: homePage(en['pager.train']) };
  }

  const levelChip = (page: HTMLElement, n: number) => within(page).getByRole('button', { name: chipName(t('level.n', { n })) });

  it('shows the Start circle and the level 1 chip for a new user, the goal behind the "?"', async () => {
    const { user, page } = openDegrees();
    expect(within(page).getByRole('heading', { name: en['functional.title'] })).toBeInTheDocument();
    expect(within(page).getByRole('button', { name: en['start.begin'] })).toBeInTheDocument();
    expect(within(page).getByRole('button', { name: `${en['functional.exercise']}: ${en['functional.kind.single']} · ${en['functional.mode.major']} · ${t('level.n', { n: 1 })}` })).toBeInTheDocument();
    expect(within(page).queryByText(en['functional.goal.choose'])).toBeNull();
    await user.click(within(page).getByRole('button', { name: en['help.open'] }));
    expect(within(page).getByText(en['functional.goal.choose'])).toBeInTheDocument();
  });

  it('draws the progress to the next level for single notes, and none for melodies, chords, a custom set or the last level', () => {
    const answers = ['1', '3', '5', '1', '3'].map((degree) => rightAnswer(degree as '1'));
    const line = (page: HTMLElement) => within(page).queryByRole('progressbar', { name: en['start.nextLevel'] });
    seedFunctional({ level: 1, answers });
    const first = openDegrees();
    expect(line(first.page)).toHaveAttribute('aria-valuenow', '25');
    expect(within(first.page).getByText(t.plural('start.roundsLeft', MASTERY_MIN_ANSWERS - 5))).toBeInTheDocument();
    first.unmount();
    for (const seed of [{ melody: 1 }, { chord: 1 }, { custom: ['1', '3'] as const }, { level: 8 }, { level: 2 }]) {
      seedFunctional({ level: 1, answers: answers.map((a) => ({ ...a, level: seed.level === 8 ? 8 : 1 })), ...seed });
      const view = openDegrees();
      expect(line(view.page), JSON.stringify(seed)).toBeNull();
      view.unmount();
    }
  });

  it('draws the progress of Sing from its own rounds', () => {
    seedFunctional({ level: 1, practice: 'sing', answers: [rightAnswer('1')], sung: [{ degree: '1', points: 3 }, { degree: '3', points: 1 }, { degree: '5', points: 3 }] });
    const { page } = openDegrees();
    expect(within(page).getByText(t.plural('start.roundsLeft', 15))).toBeInTheDocument();
  });

  it('lists the eight levels with their degrees as hints, level 4 telling its wide register apart from level 3, the minor levels saying so, the chromatic ones with ♯ and ♭', async () => {
    const { user, page } = openDegrees();
    await user.click(levelChip(page, 1));
    const sheet = setupList(en['start.level']);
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
      setupList(en['start.level']).getByRole('radio', {
        name: new RegExp(t('level.n', { n: 2 })),
      }),
    );
    expect(levelChip(homePage(en['pager.train']), 2)).toBeInTheDocument();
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
      setupList(en['start.level']).getByRole('radio', {
        name: new RegExp(t('level.n', { n: 3 })),
      }),
    );
    await act(async () => {});
    expect(setItem).toHaveBeenCalled();
    expect((await screen.findByText(en['app.saveFailed'])).closest('[role="status"]')).toBeInTheDocument();
  });
});
