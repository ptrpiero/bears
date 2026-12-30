import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { MIN_NOTE_MS, NOTE_HOLD_MS, QUIET_AFTER_START_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { levelsForExperience, EXPERIENCES } from '../../../core/intervals/logic/levels';
import { HOLD_GAP_MS, HOLD_MS } from '../../../shared/logic/hold';
import { noteName, spokenNoteName } from '../../../core/i18n/format';
import { voicesForRange, VOICE_RANGES, VOICES, type Voice } from '../../../core/music/logic/voices';
import { DEFAULT_SETTINGS, type Settings } from '../../../core/settings/logic/settings';
import { ADAPTIVE_KEY, loadSettings, STATS_KEY } from '../../../core/storage/storage';
import { SETUP_STEPS } from '../app/onboardingFlow';
import { dialog, headerButton, homePage, renderApp } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { FUNCTIONAL_KEY } from '../../../test/functional';
import { question, questions } from '../../../test/questions';
import { PLACEMENT_PAUSE_MS } from '../logic/placement';
import { seedSettings, TEST_NOW } from '../../../test/seed';

const voiceCard = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });
/** The voices whose card is checked, in S-A-T-B order. */
const checkedVoices = () =>
  VOICES.filter((v) => voiceCard(en[`voice.${v}.name`]).getAttribute('aria-checked') === 'true');
/** The range check's hold ring and its value in percent. */
const holdRing = () => screen.getByRole('progressbar', { name: en['sing.noteHeld'] });
const holdPercent = (ms: number) => String(Math.round((Math.min(ms, HOLD_MS) / HOLD_MS) * 100));
const onboardingTitle = (key: 'onboarding.welcome' | 'onboarding.voice' | 'onboarding.level' | 'onboarding.low' | 'onboarding.high') =>
  screen.getByRole('heading', { name: en[key] });

const button = (key: 'onboarding.next' | 'onboarding.back' | 'onboarding.skip' | 'placement.start') => screen.getByRole('button', { name: en[key] });
const step = (n: number) => screen.queryByText(t('onboarding.progress', { n, total: SETUP_STEPS }));

/** The app at the voice step of the setup, past the welcome. */
function renderAtVoice() {
  const view = renderApp();
  fireEvent.click(button('onboarding.next'));
  return view;
}

/**
 * The placement moves on by itself after a pause. From here on no time passes but by the function returned, one pause a
 * call, so only `fireEvent` and `getBy…` work: Testing Library's own waits, and `user`, would hang.
 */
function holdPauses() {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: TEST_NOW });
  return () => act(() => { vi.advanceTimersByTime(PLACEMENT_PAUSE_MS); });
}
/** Taps Record and lets the microphone's answer arrive. */
const tapRecord = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: en['sing.record'] })); });

/** A first run: no onboarding yet (the language is fixed so the strings are known). */
function firstRun() {
  seedSettings({ onboarded: false, voiceSet: false });
  return renderAtVoice();
}

describe('onboarding', () => {
  it('replaces the home pager on a first run, with the header actions hidden', () => {
    seedSettings({ onboarded: false });
    renderApp();
    expect(onboardingTitle('onboarding.welcome')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    // `invisible` keeps the header layout while hiding its actions.
    expect(headerButton(en['stats.open']).parentElement).toHaveClass('invisible');
  });

  it('takes three steps, says which one, and focuses the title of each', async () => {
    seedSettings({ onboarded: false });
    const { user } = renderApp();
    expect(step(1)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['onboarding.back'] })).not.toBeInTheDocument();
    await user.click(button('onboarding.next'));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    expect(onboardingTitle('onboarding.voice')).toHaveAccessibleDescription(`${t('onboarding.progress', { n: 2, total: SETUP_STEPS })} ${en['onboarding.why']}`);
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(onboardingTitle('onboarding.low')).toHaveFocus();
    expect(step(2)).toBeInTheDocument();
    await user.click(button('onboarding.back'));
    await user.click(button('onboarding.next'));
    expect(onboardingTitle('onboarding.level')).toHaveFocus();
    expect(step(3)).toBeInTheDocument();
    await user.click(button('placement.start'));
    expect(step(3)).toBeInTheDocument();
  });

  it('a new player starts in Listen, with both levels and the voice set and no microphone', async () => {
    localStorage.clear();
    const { user } = renderApp();
    await user.click(button('onboarding.next'));
    await user.click(voiceCard(en['voice.T.name']));
    await user.click(button('onboarding.next'));
    await user.click(screen.getByRole('button', { name: en['experience.advanced'] }));
    expect(loadSettings()).toMatchObject({ onboarded: true, practice: 'choose', voices: ['T'], voiceSet: true, ...levelsForExperience('advanced') });
    expect(mic.starts).toBe(0);
  });

  it('run again, it keeps Sing and everything not answered', async () => {
    const before = seedSettings({ practice: 'sing', singLevel: 'custom', level: 3, tolerance: 15, voices: ['T'], measuredRange: { low: 48, high: 65 }, trainingDomain: 'degrees' });
    seedSettings({ ...before, onboarded: false });
    const { user, unmount } = renderAtVoice();
    await user.click(button('onboarding.next'));
    await user.click(button('onboarding.skip'));
    expect(loadSettings()).toEqual(before);
    unmount();

    seedSettings({ ...before, onboarded: false });
    const again = renderAtVoice();
    await again.user.click(button('onboarding.next'));
    await again.user.click(screen.getByRole('button', { name: en['experience.beginner'] }));
    expect(loadSettings()).toEqual({ ...before, ...levelsForExperience('beginner') });
  });

  it.each<[string, () => void, Partial<Settings>]>([
    ['the welcome', () => {}, { voices: ['S'], voiceSet: false }],
    ['an untouched voice step', () => fireEvent.click(button('onboarding.next')), { voices: ['S'], voiceSet: false }],
    ['the welcome, back from a chosen voice', () => {
      fireEvent.click(button('onboarding.next'));
      fireEvent.click(voiceCard(en['voice.A.name']));
      fireEvent.click(button('onboarding.back'));
    }, { voices: ['A'], voiceSet: true }],
    ['the level step', () => {
      fireEvent.click(button('onboarding.next'));
      fireEvent.click(voiceCard(en['voice.S.name']));
      fireEvent.click(button('onboarding.next'));
    }, { voices: ['S'], voiceSet: true }],
  ])('after Skip at %s the first Start in Sing asks for a voice only if none was answered', async (_, answer, saved) => {
    seedSettings({ onboarded: false, voiceSet: false, practice: 'sing', level: 2, singLevel: 3 });
    const { user } = renderApp();
    answer();
    await user.click(button('onboarding.skip'));
    expect(loadSettings()).toMatchObject({ onboarded: true, practice: 'sing', level: 2, singLevel: 3, ...saved });
    await user.click(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] }));
    if (saved.voiceSet) expect(mic.starts).toBe(1);
    else expect(onboardingTitle('onboarding.voice')).toHaveFocus();
  });

  it('proposes no voice: hearing and going on wait for a choice, and a first tap on Bass saves only Bass', async () => {
    const { user } = firstRun();
    const hear = () => screen.getByRole('button', { name: en['onboarding.preview'] });
    expect(checkedVoices()).toEqual([]);
    expect(hear()).toBeDisabled();
    expect(button('onboarding.next')).toBeDisabled();
    expect(screen.getByRole('button', { name: en['onboarding.measure'] })).toBeEnabled();
    await user.click(voiceCard(en['voice.B.name']));
    expect(checkedVoices()).toEqual(['B']);
    expect(hear()).toBeEnabled();
    await user.click(button('onboarding.next'));
    await user.click(screen.getByRole('button', { name: en['experience.beginner'] }));
    expect(loadSettings()).toMatchObject({ voices: ['B'], voiceSet: true });
  });

  it('shows a saved voice chosen when it runs again', () => {
    seedSettings({ onboarded: false, voices: ['S'], voiceSet: true });
    renderAtVoice();
    expect(checkedVoices()).toEqual(['S']);
    expect(button('onboarding.next')).toBeEnabled();
  });

  it('"Measure" silences a range still playing, so the microphone does not hear it', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.preview'] }));
    engine.stopAll.mockClear();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(engine.stopAll).toHaveBeenCalled();
    expect(mic.starts).toBe(1);
  });

  it('"Hear this range" plays the ends of the chosen voices', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.S.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.preview'] }));
    const { low, high } = VOICE_RANGES.S;
    expect(engine.playSequence).toHaveBeenLastCalledWith([low, high], expect.anything());
  });

  it.each(EXPERIENCES)('voice, then experience "%s", set voices and both levels', async (experience) => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    expect(onboardingTitle('onboarding.level')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en[`experience.${experience}`] }));

    const settings = loadSettings();
    expect(settings).toMatchObject({ voices: ['A'], onboarded: true, ...levelsForExperience(experience) });
    expect(screen.getByRole('tab', { name: en['pager.train'] })).toHaveAttribute('aria-selected', 'true');
    expect(headerButton(en['stats.open']).parentElement).not.toHaveClass('invisible');
  });

  it('skipping at the voice step keeps the voices already picked and the default levels', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.B.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    const settings = loadSettings();
    expect(settings).toMatchObject({
      onboarded: true,
      voices: ['B'],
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
    expect(loadSettings()).toMatchObject({ onboarded: true, voices: ['T'], level: DEFAULT_SETTINGS.level });
  });

  it('the voice cards toggle, and the last chosen one cannot be removed', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.B.name']));
    await user.click(voiceCard(en['voice.S.name']));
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

  it('shows an altered capture and exposes its spoken form', async () => {
    seedSettings({ onboarded: false });
    const { user } = renderAtVoice();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(61), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(61, 'en'))).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(spokenNoteName(61, 'en'))).toHaveClass('sr-only');
  });

  it('the range check maps a held low and high note to the voice that contains them', async () => {
    const { user } = firstRun();
    const { low, high } = VOICE_RANGES.T;
    await measure(user, low, high);
    expect(mic.starts).toBe(1);
    expect(voicesForRange(low, high)).toEqual(['T']);
    expect(checkedVoices()).toEqual([]);
    expect(voiceCard(en['voice.mine'])).toBeChecked();
    // The microphone stops when the range step closes.
    expect(mic.listening.size).toBe(0);
  });

  it.each<[string, number, number, Voice[]]>([
    ['where Alto and Tenor overlap (G3–G4)', 55, 67, ['A', 'T']],
    ['across Alto and Tenor (E3–C5)', 52, 72, ['A', 'T']],
  ])('a range %s selects My range and saves the fitting voices as fallback', async (_, low, high, expected) => {
    const { user } = firstRun();
    await measure(user, low, high);
    expect(voicesForRange(low, high)).toEqual(expected);
    expect(checkedVoices()).toEqual([]);
    expect(voiceCard(en['voice.mine'])).toBeChecked();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['experience.beginner'] }));
    expect(loadSettings()).toMatchObject({ voices: expected, measuredRange: { low, high } });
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
    expect(onboardingTitle('onboarding.welcome')).toHaveFocus();
    expect(loadSettings().onboarded).toBe(false);
  });

  it.each([['intervals', 'pager.intervals'], ['degrees', 'pager.degrees']] as const)('ends with the focus on Start (%s)', async (trainingDomain, domain) => {
    seedSettings({ onboarded: false, trainingDomain });
    const { user } = renderApp();
    await user.click(button('onboarding.skip'));
    expect(screen.getByRole('radio', { name: en[domain] })).toBeChecked();
    expect(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] })).toHaveFocus();
  });

  it('"Back" returns to the voice step with the voices still chosen', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    expect(checkedVoices()).toEqual(['A']);
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.welcome')).toHaveFocus();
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
    await user.click(status === 'idle' ? measure() : screen.getByRole('button', { name: en['sing.retry'] }));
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
    await user.click(screen.getByRole('button', { name: en['onboarding.chooseVoice'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings().onboarded).toBe(true);
  });
  it('announces the captured pitch in words from an already mounted status', async () => {
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    mic.hold(midiToFrequency(49), HOLD_MS + FRAME_MS);
    expect(status).toHaveTextContent(t('onboarding.captured.low', { note: spokenNoteName(49, 'en') }));
    await user.click(screen.getByRole('button', { name: en['sing.retry'] }));
    expect(status).toBeEmptyDOMElement();
  });

  it('keeps the low note while rejecting an inverted or narrow high note', async () => {
    const { user } = firstRun();
    const next = () => screen.getByRole('button', { name: en['onboarding.next'] });
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    mic.hold(midiToFrequency(36), HOLD_MS + FRAME_MS);
    expect(screen.getByText(en['onboarding.rangeOutside'])).toBeInTheDocument();
    mic.hold(midiToFrequency(60), HOLD_MS + FRAME_MS);
    await user.click(next());
    for (const [midi, key] of [[58, 'onboarding.rangeInverted'], [62, 'onboarding.rangeNarrow']] as const) {
      mic.hold(midiToFrequency(midi), HOLD_MS + FRAME_MS);
      await user.click(next());
      expect(screen.getByText(en[key])).toBeInTheDocument();
      expect(onboardingTitle('onboarding.high')).toHaveFocus();
      expect(loadSettings().measuredRange).toBeNull();
    }
    mic.hold(midiToFrequency(67), HOLD_MS + FRAME_MS);
    await user.click(next());
    expect(voiceCard(en['voice.mine'])).toBeChecked();
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings().measuredRange).toEqual({ low: 60, high: 67 });
  });

  it('lets the user select a nominal voice again and choose the saved draft range by hand', async () => {
    const { user } = firstRun();
    await measure(user, 52, 70);
    await user.click(voiceCard(en['voice.S.name']));
    expect(voiceCard(en['voice.mine'])).not.toBeChecked();
    expect(checkedVoices()).toEqual(['S']);
    await user.click(voiceCard(en['voice.mine']));
    expect(checkedVoices()).toEqual([]);
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.setRange'] }));
    const sheet = within(dialog(en['voice.mine']));
    const low = within(sheet.getByRole('group', { name: en['onboarding.low'] }));
    await user.click(low.getByRole('button', { name: en['onboarding.low.raise'] }));
    await user.click(sheet.getByRole('button', { name: en['common.done'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings().measuredRange).toEqual({ low: 53, high: 70 });
  });

  it('remeasures from Singing settings and returns directly to the app', async () => {
    seedSettings({ practice: 'sing', measuredRange: { low: 52, high: 59 }, singLevel: 4 });
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.measure'] }));
    expect(onboardingTitle('onboarding.low')).toHaveFocus();
    expect(mic.starts).toBe(0);
    await user.click(screen.getByRole('button', { name: en['onboarding.setRange'] }));
    const sheet = within(dialog(en['voice.mine']));
    const low = within(sheet.getByRole('group', { name: en['onboarding.low'] }));
    const raise = low.getByRole('button', { name: en['onboarding.low.raise'] });
    expect(raise).toHaveAttribute('aria-disabled', 'true');
    await user.click(raise);
    await user.click(low.getByRole('button', { name: en['onboarding.low.lower'] }));
    await user.click(sheet.getByRole('button', { name: en['common.done'] }));
    expect(loadSettings()).toMatchObject({ measuredRange: { low: 51, high: 59 }, singLevel: 4, onboarded: true });
    expect(homePage(en['pager.train'])).toBeInTheDocument();
  });

  it('offers a private placement result, applies listening independently, and focuses Start', async () => {
    mic.unsupported = true;
    seedSettings({ onboarded: false, autoPlay: false, singLevel: 2, tolerance: 15 });
    const { user } = renderAtVoice();
    const asked = [question('M3', 60), question('P4', 59), question('M6', 58), question('m7', 57), question('TT', 56)];
    questions.push(...asked);
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['placement.start'] }));

    const pause = holdPauses();
    for (const [index, item] of asked.entries()) {
      const progress = t('placement.ear.progress', { n: index + 1, total: asked.length });
      expect(screen.getByRole('img', { name: progress })).toBeInTheDocument();
      const play = screen.getByRole('button', { name: en['exercise.play'] });
      expect(play).toHaveFocus();
      const answer = within(screen.getByRole('group', { name: en['answers.group'] }))
        .getByRole('button', { name: new RegExp(en[`interval.${item.intervalId}.name`]) });
      expect(answer).toBeDisabled();
      fireEvent.click(play);
      fireEvent.click(answer);
      expect(answer).toHaveAttribute('aria-current', 'true');
      pause();
    }
    expect(screen.getByRole('heading', { name: en['placement.result'] })).toHaveFocus();
    expect(screen.queryByText(new RegExp(en['practice.sing'] + ' ·'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en['placement.use'] }));
    expect(loadSettings()).toMatchObject({ level: 4, singLevel: 2, tolerance: 15, onboarded: true });
    expect(localStorage.getItem(STATS_KEY)).toBeNull();
    expect(localStorage.getItem(ADAPTIVE_KEY)).toBeNull();
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();
    expect(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] })).toHaveFocus();
  });

  it('Back leaves the test without applying its in-progress choices', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['placement.start'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.level')).toHaveFocus();
    expect(loadSettings()).toMatchObject({ onboarded: false, ...levelsForExperience('beginner') });
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings()).toMatchObject({ voices: ['A'], ...levelsForExperience('beginner') });
  });

  it('scores the placement notes with their individual octave rules', async () => {
    seedSettings({ onboarded: false, measuredRange: { low: 48, high: 76 }, autoPlay: false });
    const { user } = renderAtVoice();
    const ear = [question('M3', 60), question('P4', 59), question('M6', 58), question('m7', 57), question('TT', 56)];
    const vocal = [question('M3', 62), question('P5', 60), question('m6', 58)];
    questions.push(...ear, ...vocal);
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['placement.start'] }));
    const pause = holdPauses();
    for (const [i, item] of ear.entries()) {
      expect(screen.getByRole('img', { name: t('placement.ear.progress', { n: i + 1, total: ear.length }) })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: en['exercise.play'] }));
      fireEvent.click(within(screen.getByRole('group', { name: en['answers.group'] }))
        .getByRole('button', { name: new RegExp(en[`interval.${item.intervalId}.name`]) }));
      pause();
    }
    expect(mic.starts).toBe(0);
    for (const [i, item] of vocal.entries()) {
      expect(screen.getByRole('img', { name: t('placement.voice.progress', { n: i + 1, total: vocal.length }) })).toBeInTheDocument();
      await tapRecord();
      mic.advance(QUIET_AFTER_START_MS);
      // Both octave errors are in tune by pitch class. Only the first item allows the fold.
      const frequency = midiToFrequency(item.endMidi + (i === 1 ? 0 : -12));
      if (i === vocal.length - 1) {
        mic.hold(frequency, NOTE_HOLD_MS);
      } else {
        mic.hold(frequency, MIN_NOTE_MS + 2 * FRAME_MS);
        fireEvent.click(screen.getByRole('button', { name: en['sing.stop'] }));
      }
      expect(screen.getByText(en['placement.noted'])).toBeInTheDocument();
      pause();
    }
    expect(screen.getByRole('heading', { name: en['placement.result'] })).toBeInTheDocument();
    expect(mic.listening.size).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: en['placement.use'] }));
    expect(loadSettings()).toMatchObject({ level: 4, singLevel: 2, tolerance: 'auto' });
    expect(localStorage.getItem(STATS_KEY)).toBeNull();
  });

  /** Answers the listening part with the first choice each time. */
  function answerByEar(pause: () => void): void {
    for (let n = 1; n <= 5; n++) {
      expect(screen.getByRole('img', { name: t('placement.ear.progress', { n, total: 5 }) })).toBeInTheDocument();
      fireEvent.click(within(screen.getByRole('group', { name: en['answers.group'] })).getAllByRole('button')[0]!);
      pause();
    }
  }

  it.each(['onboarding.back', 'onboarding.skip'] as const)('the sung part opens the microphone only on Record, and %s stops it', async (leave) => {
    seedSettings({ onboarded: false, measuredRange: { low: 52, high: 70 } });
    renderAtVoice();
    fireEvent.click(button('onboarding.next'));
    fireEvent.click(button('placement.start'));
    answerByEar(holdPauses());
    expect(mic.starts).toBe(0);
    await tapRecord();
    expect(mic.listening.size).toBe(1);
    fireEvent.click(button(leave));
    expect(mic.listening.size).toBe(0);
  });

  it('skips singing when permission is denied and can discard the result', async () => {
    seedSettings({ onboarded: false, measuredRange: { low: 52, high: 70 }, level: 2, singLevel: 3 });
    mic.deny = true;
    const { user } = renderAtVoice();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['placement.start'] }));
    answerByEar(holdPauses());
    await tapRecord();
    expect(screen.getByRole('heading', { name: en['placement.result'] })).toHaveFocus();
    expect(screen.queryByText(new RegExp(en['practice.sing'] + ' ·'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en['placement.pick'] }));
    expect(onboardingTitle('onboarding.level')).toHaveFocus();
    expect(loadSettings()).toMatchObject({ level: 2, singLevel: 3, onboarded: false });
  });

});
