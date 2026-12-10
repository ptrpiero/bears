import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { dialog, headerButton, renderApp, trainingStart } from './test/app';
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
      seedFeatures({ degrees: true });
      const { user } = renderApp();
      const sectionRadio = (name: string) => within(dialog(en['stats.title'])).getByRole('radio', { name });
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.intervals'])).toBeChecked();
      await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.close'] }));

      swipeTo(3);
      selected(en['pager.degrees']);
      await user.click(headerButton(en['stats.open']));
      expect(sectionRadio(en['stats.section.degrees'])).toBeChecked();
    });

    it('Training, after browsing Piano and coming back', async () => {
      seedFeatures({ degrees: true });
      const { user } = renderApp();
      swipeTo(2);
      selected(en['pager.piano']);
      swipeTo(1);
      selected(en['pager.train']);
      await user.click(trainingStart());
      await user.click(screen.getByRole('button', { name: en['exercise.home'] }));
      selected(en['pager.train']);
    });

    it('Training, after browsing Piano and running the first setup again', async () => {
      seedFeatures({ degrees: true });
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
