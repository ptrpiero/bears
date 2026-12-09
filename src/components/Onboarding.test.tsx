import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { midiToFrequency } from '../audio/midi';
import { levelsForExperience, EXPERIENCES } from '../logic/levels';
import { HOLD_MS } from '../logic/tuner';
import { noteName } from '../i18n/format';
import { voiceForRange } from '../logic/voices';
import { DEFAULT_SETTINGS } from '../logic/settings';
import { loadSettings } from '../storage';
import { dialog, headerButton, homePage, renderApp } from '../test/app';
import { en } from '../test/i18n';
import { FRAME_MS, mic } from '../test/mic';
import { seedSettings } from '../test/seed';

const voiceCard = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) });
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
    await user.click(voiceCard(en['voice.A.name']));
    expect(voiceCard(en['voice.A.name'])).toHaveAttribute('aria-checked', 'true');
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

  it('skipping at the experience step keeps the chosen voice', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.T.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings()).toMatchObject({ onboarded: true, voices: ['T'], level: DEFAULT_SETTINGS.level });
  });

  it('the range check maps a held low and high note to a voice', async () => {
    const { user } = firstRun();
    const [low, high] = [48, 67];
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(mic.starts).toBe(1);
    expect(onboardingTitle('onboarding.low')).toBeInTheDocument();

    mic.hold(midiToFrequency(low), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(low, 'en'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    expect(onboardingTitle('onboarding.high')).toBeInTheDocument();

    mic.hold(midiToFrequency(high), HOLD_MS + FRAME_MS);
    expect(screen.getByText(noteName(high, 'en'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));

    const voice = voiceForRange(low, high);
    expect(voice).not.toBe(DEFAULT_SETTINGS.voices[0]);
    expect(onboardingTitle('onboarding.voice')).toBeInTheDocument();
    expect(voiceCard(en[`voice.${voice}.name`])).toHaveAttribute('aria-checked', 'true');
    // The microphone stops when the range step closes.
    expect(mic.listening.size).toBe(0);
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

  it('"Back" returns to the voice step with the voice still chosen', async () => {
    const { user } = firstRun();
    await user.click(voiceCard(en['voice.A.name']));
    await user.click(screen.getByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('button', { name: en['onboarding.back'] }));
    expect(onboardingTitle('onboarding.voice')).toHaveFocus();
    expect(voiceCard(en['voice.A.name'])).toHaveAttribute('aria-checked', 'true');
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

  it('the range check says when the microphone is refused', async () => {
    mic.deny = true;
    const { user } = firstRun();
    await user.click(screen.getByRole('button', { name: en['onboarding.measure'] }));
    expect(screen.getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
    await user.click(screen.getByRole('button', { name: en['onboarding.skip'] }));
    expect(loadSettings().onboarded).toBe(true);
  });
});
