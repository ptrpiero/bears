import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatSignedCents, noteName, spokenNoteName } from '../../../core/i18n/format';
import { noteRelease } from '../../../core/audio/envelope';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dialog, headerButton, homePage, renderApp, swipeTo } from '../../../test/app';
import { LANGUAGE_NAMES } from '../../../core/i18n/translations';
import { DICTIONARIES } from '../../../test/dictionaries';
import type { Settings } from '../../../core/settings/logic/settings';
import { TOLERANCE_MAX, TOLERANCE_MIN } from '../../../core/singing/logic/singing';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { ANNOUNCE_MS } from '../../../shared/logic/announce';
import { HOLD_MS, TUNER_HOLD_MS } from '../../../shared/logic/hold';
import { TUNER_IN_TUNE_CENTS, TUNER_LEAVE_IN_TUNE_CENTS, TUNER_REFERENCE_QUIET_MS, TUNER_REFERENCE_S } from '../../../core/singing/logic/tuner';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings } from '../../../test/seed';

const tunerPage = () => within(homePage(en['pager.tuner']));
const tuner = () => screen.getByRole('region', { name: en['pager.tuner'] });
const live = () => tuner().querySelector('[aria-live="polite"]');
const reference = () => tunerPage().getByRole('button', { name: en['tuner.reference'] });
const reading = (midi: number, cents = 0) => midiToFrequency(midi + cents / 100);

async function startTuner(settings: Partial<Settings> = {}) {
  seedSettings(settings);
  const { user } = renderApp();
  await openTuner(user);
  await user.click(tunerPage().getByRole('button', { name: en['tuner.startLabel'] }));
  return user;
}

async function openTuner(user: ReturnType<typeof renderApp>['user']) {
  const tab = screen.getByRole('tab', { name: en['pager.tuner'] });
  const scroller = homePage(en['pager.train']).parentElement!;
  // happy-dom has no layout and scrollTo does not emit a scroll event.
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  await user.click(tab);
  await waitFor(() => expect(scroller.scrollLeft).toBe(100));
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

  it('says what the pitch is measured from, and that it listens only while it does', async () => {
    const user = await startTuner();
    const pitch = `${noteName(69, 'en')} = ${midiToFrequency(69)} Hz`;
    expect(tunerPage().getByText(pitch)).toBeInTheDocument();
    expect(tunerPage().getByText(en['sing.listening'])).toBeInTheDocument();
    await user.click(tunerPage().getByRole('button', { name: en['tuner.stop'] }));
    expect(tunerPage().queryByText(en['sing.listening'])).not.toBeInTheDocument();
    expect(tunerPage().getByText(pitch)).toBeInTheDocument();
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
    const offset = TUNER_IN_TUNE_CENTS - 2;
    mic.hold(midiToFrequency(midi + offset / 100), 10 * FRAME_MS);
    const visual = tunerPage().getByText(noteName(midi, 'en', 'flat').slice(0, -1), { exact: true });

    expect(visual.closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
    expect(live()).toHaveTextContent(`${spokenNoteName(midi, 'en', 'flat')}, ${en['tuner.in']}`);
    expect(live()).not.toHaveTextContent(/[♯♭]/);
    expect(tunerPage().getByText(t('sing.cents', { value: formatSignedCents('en', offset) }))).toBeInTheDocument();
    mic.hold(null, TUNER_HOLD_MS - FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'in');
    expect(reference()).toHaveAttribute('aria-disabled', 'false');
    mic.hold(null, 2 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'stale');
    expect(reference()).toHaveAttribute('aria-disabled', 'true');
    expect(visual.parentElement).not.toHaveClass('group-data-[status=stale]:opacity-60');
  });

  it.each([TOLERANCE_MIN, TOLERANCE_MAX])('uses its own status band with singing tolerance %s', async (tolerance) => {
    await startTuner({ tolerance });
    mic.hold(reading(69, TUNER_LEAVE_IN_TUNE_CENTS - 1), 10 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'sharp');
    mic.hold(reading(69, -TUNER_LEAVE_IN_TUNE_CENTS - 4), 15 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'flat');
    mic.hold(reading(69), 15 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'in');
    mic.hold(reading(69, TUNER_IN_TUNE_CENTS + 1), 15 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'in');
    mic.hold(reading(69, TUNER_LEAVE_IN_TUNE_CENTS + 1), 15 * FRAME_MS);
    expect(tuner()).toHaveAttribute('data-status', 'sharp');
  });

  it('announces note changes at most once per announcement period', async () => {
    await startTuner();
    const first = `${spokenNoteName(69, 'en')}, ${en['tuner.in']}`;
    const second = `${spokenNoteName(71, 'en')}, ${en['tuner.in']}`;
    mic.emit(reading(69));
    expect(live()).toHaveTextContent(first);
    mic.advance(ANNOUNCE_MS - FRAME_MS);
    mic.emit(reading(71));
    expect(live()).toHaveTextContent(first);
    mic.advance(FRAME_MS);
    mic.emit(reading(71));
    expect(live()).toHaveTextContent(second);
  });

  it('repaints the live note and announcement in the new language', async () => {
    const user = await startTuner();
    const midi = 70;
    mic.emit(reading(midi));
    const status = tuner().getAttribute('data-status');
    await user.click(headerButton(en['app.settings']));
    await user.selectOptions(within(dialog(en['settings.title'])).getByRole('combobox', { name: en['settings.language'] }), LANGUAGE_NAMES.it);
    await user.keyboard('{Escape}');

    const it = DICTIONARIES.it;
    const translated = screen.getByRole('region', { name: it['pager.tuner'] });
    expect(translated).toHaveAttribute('data-status', status);
    expect(within(translated).getByText(noteName(midi, 'it').slice(0, -1), { exact: true })).toBeInTheDocument();
    expect(translated.querySelector('[aria-live="polite"]')).toHaveTextContent(`${spokenNoteName(midi, 'it')}, ${it['tuner.in']}`);
  });

  it('keeps the reference in the tab order and plays it only with a reading', async () => {
    const volume = 0.42;
    const user = await startTuner({ volume });
    await user.tab();
    expect(reference()).toHaveFocus();
    expect(reference()).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(engine.startHeldNote).not.toHaveBeenCalled();

    mic.emit(reading(60));
    await user.keyboard('{Enter}');
    expect(reference()).toHaveFocus();
    expect(engine.startHeldNote).toHaveBeenCalledWith(60, { timbre: 'triangle', volume }, {
      duration: TUNER_REFERENCE_S,
      onScheduled: expect.any(Function),
    });
    expect(tuner()).toHaveAttribute('data-reference', 'true');
    expect(tuner()).toHaveAttribute('data-status', 'reference');
  });

  it('masks all frames through the reference and quiet period, then reads octave-folded cents', async () => {
    const user = await startTuner();
    mic.emit(reading(60));
    await user.click(reference());
    const releaseMs = noteRelease('triangle', 60) * 1000;
    mic.advance(TUNER_REFERENCE_S * 1000 + releaseMs - FRAME_MS);
    mic.emit(reading(60));
    expect(tuner()).toHaveAttribute('data-status', 'reference');
    expect(tuner()).toHaveAttribute('data-sounding', 'true');
    mic.advance(TUNER_REFERENCE_QUIET_MS);
    mic.emit(reading(65));
    expect(tuner()).toHaveAttribute('data-status', 'reference');
    expect(tuner()).toHaveAttribute('data-sounding', 'false');

    const cents = TUNER_IN_TUNE_CENTS + 2;
    mic.advance(FRAME_MS);
    mic.emit(reading(48, cents));
    expect(tuner()).toHaveAttribute('data-status', 'sharp');
    expect(tunerPage().getByText(t('sing.cents', { value: formatSignedCents('en', cents) }))).toBeInTheDocument();
    expect(tuner()).toHaveAttribute('data-reference', 'true');
  });

  it('frees the reference only after a distant note is held', async () => {
    const user = await startTuner();
    mic.emit(reading(60));
    await user.click(reference());
    mic.advance((TUNER_REFERENCE_S + noteRelease('triangle', 60)) * 1000 + TUNER_REFERENCE_QUIET_MS);
    mic.hold(reading(63), HOLD_MS - FRAME_MS);
    expect(tuner()).toHaveAttribute('data-reference', 'true');
    expect(tuner()).toHaveAttribute('data-status', 'sharp');
    mic.emit(reading(63));
    expect(tuner()).toHaveAttribute('data-reference', 'false');
    expect(tuner()).toHaveAttribute('data-status', 'in');
  });

  it('replaces the reference on a second click and stops it on Stop', async () => {
    const user = await startTuner();
    mic.emit(reading(60));
    await user.click(reference());
    const first = engine.startHeldNote.mock.results[0]?.value;
    await user.click(reference());
    expect(first?.release).toHaveBeenCalledOnce();
    expect(engine.startHeldNote).toHaveBeenCalledTimes(2);
    const second = engine.startHeldNote.mock.results[1]?.value;

    await user.click(tunerPage().getByRole('button', { name: en['tuner.stop'] }));
    expect(second?.release).toHaveBeenCalledOnce();
    expect(tunerPage().queryByRole('button', { name: en['tuner.reference'] })).not.toBeInTheDocument();
    expect(tuner()).toHaveAttribute('data-reference', 'false');
    expect(tunerPage().getByRole('button', { name: en['tuner.startLabel'] })).toHaveFocus();
  });

  it('turns off capture and clears the reference when leaving the page', async () => {
    const user = await startTuner();
    mic.emit(reading(60));
    await user.click(reference());
    const handle = engine.startHeldNote.mock.results[0]?.value;
    const region = tuner();
    swipeTo(0);
    expect(mic.listening.size).toBe(0);
    expect(handle?.release).toHaveBeenCalledOnce();
    expect(region).toHaveAttribute('data-reference', 'false');
    expect(region).toHaveAttribute('data-status', 'idle');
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
