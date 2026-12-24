import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { spokenNoteName } from '../../../core/i18n/format';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { END_SILENCE_MS, NO_VOICE_HINT_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { rightAnswer } from '../../../test/functional';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedFunctional, seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { HOLD_GOALS } from '../logic/data';
import { BREATHE_MS, TURNS } from '../logic/flow';
import { holdNote } from '../logic/notes';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const GOAL = HOLD_GOALS[0];
const NOTE = holdNote(VOICE_RANGES.T);
const HELD_MS = GOAL * 1000 + FRAME_MS;

const button = (name: string) => screen.getByRole('button', { name });
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: `${en['voice.hold.title']} ${en['voice.hold.tile']}` });
const title = () => screen.getByRole('heading', { name: en['voice.hold.title'] });
/** What the card announces; the first status region is the "?" bubble's. */
const announcement = () => screen.getAllByRole('status').at(-1)!;
const said = (text: string) => expect(announcement()).toHaveTextContent(text);
const turnShown = (n: number) => expect(screen.getByRole('img', { name: t('placement.voice.progress', { n, total: TURNS }) })).toBeInTheDocument();
const streak = (n: number) => screen.queryByText(t.plural('app.dayStreak', n));

/** The answered range question of a tenor, and the app on the Voice page. */
function openVoice(): User {
  seedSettings({ voices: ['T'], voiceSet: true });
  seedVoice({ rangeAnswered: true });
  const { user } = renderApp();
  swipeTo(1);
  return user;
}
async function openHold(): Promise<User> {
  const user = openVoice();
  await user.click(tile());
  return user;
}

/** From the tap that starts a turn to the player's part, on the fake clock. */
async function toMyTurn(): Promise<void> {
  // The schedule of the note is a promise.
  await act(async () => undefined);
  said(en['voice.listen']);
  mic.hold(null, 2 * FRAME_MS);
  said(en['voice.breathe']);
  mic.hold(null, BREATHE_MS);
  said(en['voice.turn']);
}
const sing = (cents: number, ms: number) => mic.hold(midiToFrequency(NOTE + cents / 100), ms);
const silence = () => mic.hold(null, END_SILENCE_MS);
/** Starts with `name` and sings the whole turn on the note. */
async function land(user: User, name: string): Promise<void> {
  await user.click(button(name));
  await toMyTurn();
  sing(0, HELD_MS);
  said(en['voice.hold.steady']);
}

describe('Hold a note', () => {
  it('asks for the range first, then opens on what was tapped', async () => {
    seedSettings();
    const { user } = renderApp();
    swipeTo(1);
    await user.click(tile());
    expect(screen.getByRole('heading', { name: en['onboarding.voice'] })).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: new RegExp(`^${en['voice.B.name']}`) }));
    await user.click(button(en['onboarding.next']));
    expect(title()).toHaveFocus();
    expect(mic.starts).toBe(0);
    await user.click(button(en['start.begin']));
    expect(engine.playNote).toHaveBeenLastCalledWith(holdNote(VOICE_RANGES.B), expect.anything());
  });

  it('runs by itself from one tap: listen, breathe in, your turn, result', async () => {
    const user = await openHold();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(announcement()).toBeEmptyDOMElement();
    const picture = t('voice.hold.notes', { note: spokenNoteName(NOTE, 'en'), goal: GOAL });
    expect(screen.getByRole('img', { name: picture })).toBeInTheDocument();
    expect(mic.starts).toBe(0);

    await user.click(button(en['start.begin']));
    expect(mic.starts).toBe(1);
    expect(engine.playNote).toHaveBeenCalledWith(NOTE, expect.anything());
    expect(title()).toHaveFocus();
    turnShown(1);
    await toMyTurn();
    sing(0, HELD_MS);
    said(en['voice.hold.steady']);
    said(t('voice.hold.seconds', { n: GOAL, goal: GOAL }));
    expect(screen.getByRole('img', { name: `${picture} ${en['voice.hold.drawn']}` })).toBeInTheDocument();
    expect(button(en['exercise.next'])).toHaveFocus();
    expect(button(en['voice.again'])).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['sing.skip'] })).not.toBeInTheDocument();
  });

  it('hears nothing before the turn', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await act(async () => undefined);
    sing(-300, BREATHE_MS + 2 * FRAME_MS);
    said(en['voice.turn']);
    sing(0, HELD_MS);
    said(en['voice.hold.steady']);
  });

  it('ends after three turns with the streak, and Done goes back to the tile', async () => {
    const user = await openHold();
    await land(user, en['start.begin']);
    await land(user, en['exercise.next']);
    turnShown(2);
    await land(user, en['exercise.next']);
    turnShown(3);
    expect(loadVoice().practiceDays).toEqual([]);
    expect(engine.playNote).toHaveBeenCalledTimes(TURNS);

    await user.click(button(en['exercise.next']));
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toHaveFocus();
    expect(screen.getByText(t.plural('voice.hold.done', TURNS))).toBeInTheDocument();
    expect(streak(1)).toBeInTheDocument();
    expect(mic.listening.size).toBe(0);
    expect(loadVoice().practiceDays).toEqual([dayKey(TEST_NOW)]);

    await user.click(button(en['common.done']));
    expect(tile()).toHaveFocus();
    expect(screen.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toBeInTheDocument();
  });

  it('starts over with Again, and the day counts once', async () => {
    const user = await openHold();
    for (let run = 0; run < 2; run++) {
      await land(user, en['start.begin']);
      for (let i = 0; i < TURNS - 1; i++) await user.click(button(i ? en['sing.skip'] : en['exercise.next']));
      await user.click(button(en['sing.skip']));
      expect(streak(1)).toBeInTheDocument();
      await user.click(button(en['voice.again']));
      expect(title()).toHaveFocus();
    }
    expect(loadVoice().practiceDays).toHaveLength(1);
  });

  it('shares the day and the streak with Training', async () => {
    const yesterday = new Date(TEST_NOW);
    yesterday.setDate(yesterday.getDate() - 1);
    seedFunctional({ answers: [rightAnswer('3', yesterday)] });
    const user = await openHold();
    await land(user, en['start.begin']);
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    expect(streak(2)).toBeInTheDocument();
  });

  it.each([
    ['a little low', 'voice.hold.low', () => sing(-80, HELD_MS)],
    ['a little high', 'voice.hold.high', () => sing(80, HELD_MS)],
    ['a slide down', 'voice.hold.down', () => { sing(0, 3000); sing(-120, 1000); silence(); }],
    ['a slide up', 'voice.hold.up', () => { sing(0, 3000); sing(120, 1000); silence(); }],
  ] as const)('after %s: Try again, Compare and a quiet Next', async (_, sentence, voice) => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    voice();
    said(en[sentence]);
    expect(button(en['sing.retry'])).toHaveFocus();
    engine.playSequence.mockClear();
    await user.click(button(en['sing.compareLabel']));
    const [sung, right] = engine.playSequence.mock.lastCall![0] as [number, number];
    expect(right).toBe(NOTE);
    expect(Math.sign(sung - right)).toBe(sentence === 'voice.hold.low' || sentence === 'voice.hold.down' ? -1 : 1);
    await user.click(button(en['exercise.next']));
    turnShown(2);
  });

  it.each([
    [2100, t.plural('voice.hold.short', 2), t('voice.hold.seconds', { n: 2, goal: GOAL })],
    [1100, t.plural('voice.hold.short', 1), t('voice.hold.seconds', { n: 1, goal: GOAL })],
    [500, en['voice.hold.brief'], en['voice.hold.brief']],
  ])('says how long a steady voice lasted (%i ms)', async (ms, sentence, seconds) => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(0, ms);
    silence();
    said(sentence);
    said(seconds);
    expect(screen.queryByRole('button', { name: en['sing.compareLabel'] })).not.toBeInTheDocument();
  });

  it('says kindly that nothing was heard; an exercise without a voice marks no day', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    for (let turn = 1; turn <= TURNS; turn++) {
      await toMyTurn();
      mic.hold(null, NO_VOICE_HINT_MS);
      said(en['sing.noVoice']);
      expect(button(en['sing.retry'])).toHaveAccessibleDescription(en['voice.closer']);
      await user.click(button(en['exercise.next']));
    }
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
    expect(streak(1)).not.toBeInTheDocument();
    expect(streak(0)).not.toBeInTheDocument();
    expect(loadVoice().practiceDays).toEqual([]);
  });

  it('repeats the same turn with Try again and Again', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(-80, HELD_MS);
    await land(user, en['sing.retry']);
    turnShown(1);
    await land(user, en['voice.again']);
    turnShown(1);
  });

  it('leaves with the logo at any moment: sound and microphone off, no day', async () => {
    const user = await openHold();
    await land(user, en['start.begin']);
    await user.click(button(en['exercise.next']));
    await toMyTurn();
    sing(0, 1000);
    engine.stopAll.mockClear();
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveFocus();
    expect(engine.stopAll).toHaveBeenCalled();
    expect(mic.listening.size).toBe(0);
    expect(loadVoice().practiceDays).toEqual([]);
  });

  it('stays on Ready with a message when the microphone or the sound fails', async () => {
    mic.deny = true;
    const user = await openHold();
    await user.click(button(en['start.begin']));
    expect(await screen.findByText(en['sing.micDenied'])).toBeInTheDocument();
    expect(engine.playNote).not.toHaveBeenCalled();
    mic.deny = false;
    engine.playNote.mockRejectedValueOnce(new Error('audio-blocked'));
    await user.click(button(en['start.begin']));
    expect(await screen.findByText(t('exercise.audioError', { label: en['start.begin'] }))).toBeInTheDocument();
    expect(mic.listening.size).toBe(0);
    await user.click(button(en['start.begin']));
    await toMyTurn();
  });

  it('goes back to Ready, on the same turn, when the microphone stops by itself', async () => {
    const user = await openHold();
    await land(user, en['start.begin']);
    await user.click(button(en['exercise.next']));
    await toMyTurn();
    mic.interrupt();
    expect(button(en['start.begin'])).toBeInTheDocument();
    await user.click(button(en['start.begin']));
    turnShown(2);
    await toMyTurn();
  });
});
