import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { midiToFrequency } from '../audio/midi';
import { homePage, renderApp } from '../test/app';
import { en } from '../test/i18n';
import { FRAME_MS, mic } from '../test/mic';
import { seedSettings } from '../test/seed';

const tunerPage = () => within(homePage(en['pager.tuner']));
const tuner = () => screen.getByRole('region', { name: en['pager.tuner'] });

async function openTuner(user: ReturnType<typeof renderApp>['user']) {
  const tab = screen.getByRole('tab', { name: en['pager.tuner'] });
  const scroller = homePage(en['pager.train']).parentElement!;
  // happy-dom has no layout and scrollTo does not emit a scroll event.
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  await user.click(tab);
  await waitFor(() => expect(scroller.scrollLeft).toBeGreaterThan(0));
  fireEvent.scroll(scroller);
  expect(tab).toHaveAttribute('aria-selected', 'true');
}

describe('tuner', () => {
  it('the stop button turns the microphone off and brings back the start button', async () => {
    seedSettings();
    const { user } = renderApp();
    await openTuner(user);
    tunerPage().getByRole('button', { name: en['tuner.start'] }).focus();
    await user.keyboard('{Enter}');
    expect(tunerPage().getByRole('button', { name: en['tuner.stop'] })).toHaveFocus();
    expect(mic.listening.size).toBe(1);

    mic.hold(midiToFrequency(69), 10 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'in');

    await user.keyboard('{Enter}');
    expect(mic.listening.size).toBe(0);
    // Regression: the chart used to keep the last status (band highlighted, voice dot shown) after Stop.
    expect(tuner()).toHaveAttribute('data-status', 'idle');
    expect(tunerPage().queryByRole('button', { name: en['tuner.stop'] })).not.toBeInTheDocument();
    expect(tunerPage().getByRole('button', { name: en['tuner.start'] })).toHaveFocus();
  });

  it('shows the denied message when the microphone is refused', async () => {
    seedSettings();
    mic.deny = true;
    const { user } = renderApp();
    await openTuner(user);
    await user.click(tunerPage().getByRole('button', { name: en['tuner.start'] }));
    expect(tunerPage().getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
    expect(tuner()).toHaveAttribute('data-status', 'idle');
    expect(tunerPage().getByRole('button', { name: en['tuner.start'] })).toBeEnabled();
  });
});
