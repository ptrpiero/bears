import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spokenNoteName } from '../../../core/i18n/format';
import { VOICE_RANGES, voicesForRange, type NoteRange, type Voice } from '../../../core/music/logic/voices';
import { loadSettings, STATS_KEY } from '../../../core/storage/storage';
import { midiToFrequency } from '../../../shared/audio/midi';
import { HOLD_MS } from '../../../shared/logic/hold';
import { dialog, headerButton, homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, escapeRegExp, t } from '../../../test/i18n';
import { FUNCTIONAL_KEY, rightAnswer } from '../../../test/functional';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedFunctional, seedSettings, seedVoice } from '../../../test/seed';
import { emptyVoiceData } from '../logic/data';
import { loadVoice, VOICE_KEY, VOICE_VERSION } from '../storage';

const tab = (name: string) => screen.getByRole('tab', { name });
/** Without a layout a tab cannot scroll the pages: a swipe opens them. */
const openVoice = () => swipeTo(1);
const voicePage = () => within(homePage(en['pager.voice']));

describe('the Voice tab', () => {
  beforeEach(() => {
    seedSettings();
  });

  it('comes between Training and Tuner; the app still opens on Training', () => {
    renderApp();
    expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(
      [en['pager.train'], en['pager.voice'], en['pager.tuner'], en['pager.piano']],
    );
    expect(tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
    openVoice();
    expect(tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    expect(voicePage().getByText(en['voice.rest'])).toBeInTheDocument();
    expect(localStorage.getItem(VOICE_KEY)).toBeNull();
  });

  it('shows the streak and Settings in the header, without Stats', () => {
    seedFunctional({ answers: [rightAnswer('3')] });
    renderApp();
    expect(headerButton(en['stats.open'])).toBeInTheDocument();
    openVoice();
    expect(screen.queryByRole('button', { name: en['stats.open'] })).not.toBeInTheDocument();
    expect(headerButton(en['app.settings'])).toBeInTheDocument();
    expect(screen.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toBeInTheDocument();
    swipeTo(2);
    expect(headerButton(en['stats.open'])).toBeInTheDocument();
  });
});

describe('the range question', () => {
  type User = ReturnType<typeof renderApp>['user'];
  const button = (name: string) => screen.getByRole('button', { name });
  const title = () => screen.getByRole('heading', { name: en['onboarding.voice'] });
  const setVoice = () => voicePage().getByRole('button', { name: en['voice.set'] });
  /** The chip once the range is known: "My range: C 3–G 4. Change". */
  const rangeChip = ({ low, high }: NoteRange) => voicePage().getByRole('button', {
    name: t('voice.range', { range: t('settings.voiceRange', { low: spokenNoteName(low, 'en'), high: spokenNoteName(high, 'en') }) }),
  });
  const card = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${escapeRegExp(name)}`) });
  const type = (voice: Voice) => card(en[`voice.${voice}.name`]);
  const chosen = () => screen.queryAllByRole('radio', { checked: true });

  async function openQuestion(user: User) {
    openVoice();
    await user.click(setVoice());
    expect(title()).toHaveFocus();
  }

  it('is still to be answered by the default Soprano, even with the shared flag on', () => {
    seedSettings({ voiceSet: true });
    renderApp();
    openVoice();
    expect(setVoice()).toBeInTheDocument();
  });

  it.each(['T', 'S'] as Voice[])('is not asked after the setup, where %s was chosen', async (voice) => {
    seedSettings({ onboarded: false, voiceSet: false });
    const { user } = renderApp();
    await user.click(await screen.findByRole('button', { name: en['onboarding.next'] }));
    await user.click(screen.getByRole('checkbox', { name: new RegExp(`^${escapeRegExp(en[`voice.${voice}.name`])}`) }));
    await user.click(button(en['onboarding.next']));
    await user.click(button(en['experience.advanced']));
    openVoice();
    expect(rangeChip(VOICE_RANGES[voice])).toBeInTheDocument();
  });

  it('is not asked after a voice was chosen in Training', async () => {
    seedSettings({ practice: 'sing' });
    const { user } = renderApp();
    await user.click(button(`${en['start.voice']}: ${en['voice.S.name']}`));
    await user.click(within(dialog(en['start.voice'])).getByRole('checkbox', { name: new RegExp(`^${escapeRegExp(en['voice.T.name'])}`) }));
    await user.click(within(dialog(en['start.voice'])).getByRole('checkbox', { name: new RegExp(`^${escapeRegExp(en['voice.S.name'])}`) }));
    await user.click(within(dialog(en['start.voice'])).getByRole('button', { name: en['common.close'] }));
    openVoice();
    expect(rangeChip(VOICE_RANGES.T)).toBeInTheDocument();
  });

  it('takes the place of the home, and one voice type answers it for Training too', async () => {
    // A default Soprano saved without the note of a choice is still asked, and proposed.
    seedSettings({ practice: 'sing', voices: ['S'], voiceSet: true });
    const { user } = renderApp();
    await openQuestion(user);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['app.settings'] })).not.toBeInTheDocument();
    expect(chosen()).toEqual([type('S')]);

    await user.click(type('T'));
    expect(chosen()).toEqual([type('T')]);
    await user.click(button(en['onboarding.next']));

    expect(tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    expect(rangeChip(VOICE_RANGES.T)).toHaveFocus();
    expect(loadSettings()).toMatchObject({ voices: ['T'], voiceSet: true, measuredRange: null });
    expect(loadVoice().rangeAnswered).toBe(true);
    swipeTo(0);
    expect(within(homePage(en['pager.train'])).getByRole('button', { name: `${en['start.voice']}: ${en['voice.T.name']}` })).toBeInTheDocument();
  });

  it.each([
    ['several saved voice types', { voices: ['S', 'A'] as Voice[], voiceSet: true }],
    ['the default nobody chose', { voices: ['S'] as Voice[], voiceSet: false }],
  ])('preselects nothing with %s, and waits for a choice', async (_, settings) => {
    seedSettings(settings);
    const { user } = renderApp();
    await openQuestion(user);
    expect(chosen()).toEqual([]);
    expect(button(en['onboarding.next'])).toBeDisabled();
    expect(button(en['onboarding.preview'])).toBeDisabled();
    await user.click(type('B'));
    await user.click(button(en['onboarding.next']));
    expect(rangeChip(VOICE_RANGES.B)).toBeInTheDocument();
  });

  it('is answered already by a measured range, which the chip shows and the question offers', async () => {
    const measuredRange = { low: 50, high: 65 };
    seedSettings({ voices: ['T', 'B'], measuredRange });
    const { user } = renderApp();
    openVoice();
    await user.click(rangeChip(measuredRange));
    expect(chosen()).toEqual([card(en['voice.mine'])]);
    await user.click(button(en['onboarding.preview']));
    expect(engine.playSequence).toHaveBeenLastCalledWith([50, 65], expect.anything());
    await user.click(type('S'));
    await user.click(button(en['onboarding.preview']));
    expect(engine.playSequence).toHaveBeenLastCalledWith([VOICE_RANGES.S.low, VOICE_RANGES.S.high], expect.anything());
    await user.click(button(en['onboarding.next']));
    expect(rangeChip(VOICE_RANGES.S)).toBeInTheDocument();
    expect(loadSettings().measuredRange).toBeNull();
  });

  it('measures the voice and comes back to Voice with the range', async () => {
    seedSettings();
    const { user } = renderApp();
    await openQuestion(user);
    expect(mic.starts).toBe(0);
    await user.click(button(en['onboarding.measure']));
    expect(screen.getByRole('heading', { name: en['onboarding.low'] })).toHaveFocus();
    mic.hold(midiToFrequency(50), HOLD_MS + FRAME_MS);
    await user.click(button(en['onboarding.next']));
    mic.hold(midiToFrequency(64), HOLD_MS + FRAME_MS);
    await user.click(button(en['onboarding.next']));
    expect(title()).toHaveFocus();
    expect(mic.listening.size).toBe(0);
    expect(chosen()).toEqual([card(en['voice.mine'])]);
    await user.click(button(en['onboarding.next']));
    expect(tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    expect(rangeChip({ low: 50, high: 64 })).toBeInTheDocument();
    expect(loadSettings()).toMatchObject({ measuredRange: { low: 50, high: 64 }, voices: voicesForRange(50, 64), voiceSet: true });
  });

  it('measuring again from Settings on the Voice tab comes back to Voice', async () => {
    seedSettings({ practice: 'sing', voices: ['T'], measuredRange: { low: 48, high: 60 } });
    const { user } = renderApp();
    openVoice();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.measure'] }));
    await user.click(button(en['onboarding.measure']));
    mic.hold(midiToFrequency(50), HOLD_MS + FRAME_MS);
    await user.click(button(en['onboarding.next']));
    mic.hold(midiToFrequency(64), HOLD_MS + FRAME_MS);
    await user.click(button(en['onboarding.next']));
    expect(tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    expect(rangeChip({ low: 50, high: 64 })).toBeInTheDocument();
  });

  it('ends any sound still playing when it opens', async () => {
    seedSettings();
    const { user } = renderApp();
    openVoice();
    engine.stopAll.mockClear();
    await user.click(setVoice());
    expect(engine.stopAll).toHaveBeenCalled();
  });

  it('offers the range by hand where there is no microphone', async () => {
    mic.unsupported = true;
    seedSettings();
    const { user } = renderApp();
    await openQuestion(user);
    await user.click(button(en['onboarding.setRange']));
    expect(dialog(en['voice.mine'])).toBeInTheDocument();
    expect(mic.starts).toBe(0);
  });

  it('Close leaves the measuring first, then the question, and changes nothing', async () => {
    const before = seedSettings();
    const { user } = renderApp();
    await openQuestion(user);
    await user.click(type('B'));
    await user.click(button(en['onboarding.measure']));
    expect(mic.listening.size).toBe(1);
    await user.click(button(en['common.close']));
    expect(title()).toHaveFocus();
    expect(mic.listening.size).toBe(0);
    expect(chosen()).toEqual([type('B')]);
    await user.click(button(en['common.close']));
    expect(setVoice()).toHaveFocus();
    expect(loadSettings()).toEqual(before);
    expect(localStorage.getItem(VOICE_KEY)).toBeNull();
  });

  it('the logo goes back to Voice from the measuring too, with the microphone off', async () => {
    seedSettings();
    const { user } = renderApp();
    await openQuestion(user);
    await user.click(button(en['onboarding.measure']));
    await user.click(button(en['app.homeLabel']));
    expect(setVoice()).toBeInTheDocument();
    expect(mic.listening.size).toBe(0);
  });

  it('follows a change in Training, and asks again rather than merge several voice types', async () => {
    seedSettings({ practice: 'sing', voices: ['T'] });
    seedVoice({ rangeAnswered: true });
    const { user } = renderApp();
    openVoice();
    expect(rangeChip(VOICE_RANGES.T)).toBeInTheDocument();
    swipeTo(0);
    await user.click(within(homePage(en['pager.train'])).getByRole('button', { name: new RegExp(`^${en['start.voice']}`) }));
    const toggle = (voice: Voice) => user.click(within(dialog(en['start.voice'])).getByRole('checkbox', { name: new RegExp(`^${en[`voice.${voice}.name`]}`) }));
    await toggle('B');
    openVoice();
    expect(setVoice()).toBeInTheDocument();
    swipeTo(0);
    await toggle('T');
    openVoice();
    expect(rangeChip(VOICE_RANGES.B)).toBeInTheDocument();
  });

  it('writes its own key on the answer, not before, and creates no other', async () => {
    seedSettings();
    const { user } = renderApp();
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await openQuestion(user);
    await user.click(type('T'));
    expect(write).not.toHaveBeenCalled();
    await user.click(button(en['onboarding.next']));
    expect(localStorage.getItem(STATS_KEY)).toBeNull();
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();
    expect(JSON.parse(localStorage.getItem(VOICE_KEY)!)).toEqual({ version: VOICE_VERSION, data: { ...emptyVoiceData(), rangeAnswered: true } });
  });

  it('leaves the data of a newer version alone and says that progress cannot be saved', async () => {
    seedSettings();
    const newer = JSON.stringify({ version: VOICE_VERSION + 1, data: { rangeAnswered: false } });
    localStorage.setItem(VOICE_KEY, newer);
    const { user } = renderApp();
    await openQuestion(user);
    expect(screen.queryByText(en['app.saveFailed'])).not.toBeInTheDocument();
    await user.click(button(en['onboarding.next']));
    expect(await screen.findByText(en['app.saveFailed'])).toBeInTheDocument();
    expect(rangeChip(VOICE_RANGES.S)).toBeInTheDocument();
    expect(localStorage.getItem(VOICE_KEY)).toBe(newer);
  });
});
