import { screen, within } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { midiToFrequency } from '../audio/midi';
import { levelsForExperience, EXPERIENCES } from '../logic/levels';
import { HOLD_GAP_MS, HOLD_MS } from '../logic/tuner';
import { noteName, spokenNoteName } from '../i18n/format';
import { voicesForRange, VOICE_RANGES, VOICES, type Voice } from '../logic/voices';
import { DEFAULT_SETTINGS } from '../logic/settings';
import { loadSettings } from '../storage';
import { dialog, headerButton, homePage, renderApp } from '../test/app';
import { en } from '../test/i18n';
import { FRAME_MS, mic } from '../test/mic';
import { seedSettings } from '../test/seed';

const voiceCard = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });
/** The voices whose card is checked, in S-A-T-B order. */
const checkedVoices = () =>
  VOICES.filter((v) => voiceCard(en[`voice.${v}.name`]).getAttribute('aria-checked') === 'true');
/** The range check's hold ring and its value in percent. */
const holdRing = () => screen.getByRole('progressbar', { name: en['sing.noteHeld'] });
const holdPercent = (ms: number) => String(Math.round((Math.min(ms, HOLD_MS) / HOLD_MS) * 100));
const onboardingTitle = (key: 'onboarding.voice' | 'onboarding.level' | 'onboarding.low' | 'onboarding.high') =>
  screen.getByRole('heading', { name: en[key] });

/** A first run: no onboarding yet (the language is fixed so the strings are known). */
function firstRun() {
  seedSettings({ onboarded: false });
  return renderApp();
}

describe('onboarding', () => {
  it('replaces the home pager on a first run, with the header actions hidden', () => {
    firstRun();
    expect(onboardingTitle('onboarding.voice')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    // `invisible` keeps the header layout while hiding its actions.
    expect(headerButton(en['stats.open']).parentElement).toHaveClass('invisible');
  });

  it.each(EXPERIENCES)('voice, then experience "%s", set voices and both levels', async (experience) => {
    const { user } = firstRun();
    expect(checkedVoices()).toEqual(DEFAULT_SETTINGS.voices);
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(voiceCard(en['voice.S.name']));
    expect(checkedVoices()).toEqual(['A']);
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    expect(onboardingTitle('onboarding.level')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en[`experience.${experience}`] }));

    const settings = loadSettings();
    expect(settings).toMatchObject({ voices: ['A'], onboarded: true, ...levelsForExperience(experience) });
    expect(screen.getByRole('tab', { name: en['pager.train'] })).toHaveAttribute('aria-selected', 'true');
    expect(headerButton(en['stats.open']).parentElement).not.toHaveClass('invisible');
  });

  it('skipping at the first step keeps the defaults', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.B.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    const settings = loadSettings();
    expect(settings).toMatchObject({
      onboarded: true,
      voices: DEFAULT_SETTINGS.voices,
      level: DEFAULT_SETTINGS.level,
      singLevel: DEFAULT_SETTINGS.singLevel,
    });
    expect(homePage(en['pager.train'])).toBeInTheDocument();
  });

  it('skipping at the experience step keeps the chosen voices', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.T.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings()).toMatchObject({ onboarded: true, voices: ['S', 'T'], level: DEFAULT_SETTINGS.level });
  });

  it('the voice cards toggle, and the last chosen one cannot be removed', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.B.name']));
    expect(checkedVoices()).toEqual(['S', 'B']);
    await user.click(voiceCard(en['voice.S.name']));
    await user.click(voiceCard(en['voice.B.name']));
    expect(checkedVoices()).toEqual(['B']);
  });

  /** Measures `low` and `high` with the range check, back to the voice step. */
  async function measure(user: ReturnType<typeof firstRun>['user'], low: number, high: number) {
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(onboardingTitle('onboarding.low')).toBeInTheDocument();

    mic.hold(midiToFrequency(low), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(low, 'en'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    expect(onboardingTitle('onboarding.high')).toBeInTheDocument();

    mic.hold(midiToFrequency(high), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(high, 'en'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    expect(onboardingTitle('onboarding.voice')).toBeInTheDocument();
  }

  it('shows an altered capture with the selected spelling and exposes its spoken form', async () => {
    seedSettings({ onboarded: false, accidentals: 'flat' });
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(61), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(61, 'en', 'flat'))).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(spokenNoteName(61, 'en', 'flat'))).toHaveClass('sr-only');
  });

  it('the range check maps a held low and high note to the voice that contains them', async () => {
    const { user } = firstRun();
    const { low, high } = VOICE_RANGES.T;
    await measure(user, low, high);
    expect(mic.starts).toBe(1);
    expect(voicesForRange(low, high)).toEqual(['T']);
    expect(checkedVoices()).toEqual(['T']);
    // The microphone stops when the range step closes.
    expect(mic.listening.size).toBe(0);
  });

  it.each<[string, number, number, Voice[]]>([
    ['where Alto and Tenor overlap (G3–G4)', 55, 67, ['A', 'T']],
    ['across Alto and Tenor (E3–C5)', 52, 72, ['A', 'T']],
  ])('a range %s chooses every voice that fits, and saves them', async (_, low, high, expected) => {
    const { user } = firstRun();
    await measure(user, low, high);
    expect(voicesForRange(low, high)).toEqual(expected);
    expect(checkedVoices()).toEqual(expected);
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['experience.beginner'] }));
    expect(loadSettings().voices).toEqual(expected);
  });

  it('the hold ring fills while a note is held and starts again after a jump or a gap', async () => {
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');

    // Frames at 0, 50, …, 8 × FRAME_MS: the note has been held for that long.
    mic.hold(midiToFrequency(50), 8 * FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', holdPercent(8 * FRAME_MS));

    // A semitone higher is a new note: the ring starts again.
    mic.emit(midiToFrequency(51));
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');
    mic.advance(FRAME_MS);
    mic.hold(midiToFrequency(51), 4 * FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', holdPercent(5 * FRAME_MS));

    // A short break (breath) is tolerated; a longer one starts again.
    mic.hold(null, HOLD_GAP_MS - FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', holdPercent(5 * FRAME_MS));
    mic.hold(null, HOLD_GAP_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');

    mic.hold(midiToFrequency(51), HOLD_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('button', { name: en['onboarding.next'] })).toBeInTheDocument();
    // Silence afterwards leaves the captured note full.
    mic.hold(null, HOLD_GAP_MS * 2);
    expect(holdRing()).toHaveAttribute('aria-valuenow', '100');

    // "Try again" empties it.
    await user.click(screen.getByRole('button', { name: en['sing.retry'] }));
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');
  });

  it('the range check vibrates briefly when a note is captured', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    onTestFinished(() => void Reflect.deleteProperty(navigator, 'vibrate'));
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(50), HOLD_MS - 2 * FRAME_MS);
    expect(vibrate).not.toHaveBeenCalled();
    mic.hold(midiToFrequency(50), 4 * FRAME_MS);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('can be run again from the settings', async () => {
    seedSettings();
    const { user } = renderApp();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.setup'] }));
    expect(onboardingTitle('onboarding.voice')).toBeInTheDocument();
    expect(loadSettings().onboarded).toBe(false);
  });

  it('"Back" returns to the voice step with the voices still chosen', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    expect(checkedVoices()).toEqual(['S', 'A']);
    expect(screen.queryByRole('button', { name: en['onboarding.back'] })).not.toBeInTheDocument();
    expect(loadSettings().onboarded).toBe(false);
  });

  it('"Back" from the range check stops the microphone', async () => {
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(mic.listening.size).toBe(1);
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    expect(mic.listening.size).toBe(0);
  });

  it('"Try again" in the range check discards the held note and listens again', async () => {
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(50), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(50, 'en'))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en['sing.retry'] }));
    expect(screen.queryByText(noteName(50, 'en'))).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['onboarding.next'] })).not.toBeInTheDocument();
    mic.hold(midiToFrequency(45), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(45, 'en'))).toBeInTheDocument();
    expect(onboardingTitle('onboarding.low')).toBeInTheDocument();
  });

  it('omits measurement when the microphone is unsupported', () => {
    mic.unsupported = true;
    firstRun();
    expect(screen.queryByRole('button', { name: en['onboarding.measure'] })).not.toBeInTheDocument();
  });

  it.each(['idle', 'error'] as const)('restarts measurement from %s and focuses the title', async (status) => {
    mic.fail = status === 'error';
    const { user } = firstRun();
    const measure = () => screen.getByRole('button', { name: en['onboarding.measure'] });
    await user.click(measure());
    if (status === 'idle') mic.interrupt();
    else expect(screen.getByRole('alert')).toHaveTextContent(en['sing.micError']);
    mic.fail = false;
    await user.click(measure());
    expect(mic.starts).toBe(2);
    expect(mic.listening.size).toBe(1);
    expect(screen.queryByRole('button', { name: en['onboarding.measure'] })).not.toBeInTheDocument();
    expect(onboardingTitle('onboarding.low')).toHaveFocus();
  });

  it.each(['sing.retry', 'onboarding.next'] as const)('restarts the stopped microphone on %s', async (key) => {
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(50), HOLD_MS + FRAME_MS);
    mic.interrupt();
    await user.click(screen.getByRole('button', { name: en[key] }));
    expect(mic.starts).toBe(2);
    expect(mic.listening.size).toBe(1);
    expect(onboardingTitle(key === 'sing.retry' ? 'onboarding.low' : 'onboarding.high')).toHaveFocus();
    mic.hold(midiToFrequency(60), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(60, 'en'))).toBeInTheDocument();
  });

  it('the range check offers Back and Skip after permission is refused', async () => {
    mic.deny = true;
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(screen.getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
    expect(screen.queryByRole('button', { name: en['onboarding.measure'] })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: en['onboarding.skip'] })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings().onboarded).toBe(true);
  });
});
