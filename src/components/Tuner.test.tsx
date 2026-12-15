import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatSignedCents, noteName, spokenNoteName } from '../i18n/format';
import { midiToFrequency } from '../audio/midi';
import { homePage, renderApp } from '../test/app';
import { en, t } from '../test/i18n';
import { TUNER_HOLD_MS } from '../logic/tuner';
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
  it('disables capture and explains when the microphone is unsupported', async () => {
    mic.unsupported = true;
    seedSettings();
    const { user } = renderApp();
    await openTuner(user);
    expect(tunerPage().getByRole('button', { name: en['tuner.startLabel'] })).toBeDisabled();
    expect(tunerPage().getByRole('alert')).toHaveTextContent(en['sing.micUnsupported']);
    expect(mic.starts).toBe(0);
  });

  it('the stop button turns the microphone off and brings back the start button', async () => {
    seedSettings();
    const { user } = renderApp();
    await openTuner(user);
    tunerPage().getByRole('button', { name: en['tuner.startLabel'] }).focus();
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
    expect(tunerPage().getByRole('button', { name: en['tuner.startLabel'] })).toHaveFocus();
  });

  it('speaks the selected spelling and keeps the stale note visible at full opacity', async () => {
    seedSettings({ accidentals: 'flat' });
    const { user } = renderApp();
    await openTuner(user);
    const start = tunerPage().getByRole('button', { name: en['tuner.startLabel'] });
    expect(start).toHaveTextContent(en['tuner.start']);
    await user.click(start);
    const midi = 70;
    const offset = 12;
    mic.hold(midiToFrequency(midi + offset / 100), 10 * FRAME_MS);
    const visual = tunerPage().getByText(noteName(midi, 'en', 'flat').slice(0, -1), { exact: true });
    const live = tuner().querySelector('[aria-live="polite"]');
    expect(visual.closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
    expect(live).toHaveTextContent(`${spokenNoteName(midi, 'en', 'flat')}, ${en['tuner.in']}`);
    expect(live).not.toHaveTextContent(/[♯♭]/);
    expect(tunerPage().getByText(t('sing.cents', { value: formatSignedCents('en', offset) }))).toBeInTheDocument();
    mic.hold(null, TUNER_HOLD_MS + FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'stale');
    expect(visual.parentElement).not.toHaveClass('group-data-[status=stale]:opacity-60');
  });

  it('shows the denied message when the microphone is refused', async () => {
    seedSettings();
    mic.deny = true;
    const { user } = renderApp();
    await openTuner(user);
    await user.click(tunerPage().getByRole('button', { name: en['tuner.startLabel'] }));
    expect(tunerPage().getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
    expect(tuner()).toHaveAttribute('data-status', 'idle');
    expect(tunerPage().getByRole('button', { name: en['tuner.startLabel'] })).toBeEnabled();
  });
});
