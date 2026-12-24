import { act, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { micMessage } from '../../../core/singing/logic/mic';
import { midiToFrequency } from '../../../shared/audio/midi';
import { homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings, seedVoice } from '../../../test/seed';
import { HOLD_GOALS } from '../logic/data';
import { BREATHE_MS, TURNS } from '../logic/flow';
import { holdNote } from '../logic/notes';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const NOTE = holdNote(VOICE_RANGES.T);
const HELD_MS = HOLD_GOALS[0] * 1000 + FRAME_MS;

const button = (name: string) => screen.getByRole('button', { name });
const noButton = (name: string) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: `${en['voice.hold.title']} ${en['voice.hold.tile']}` });
const title = () => screen.getByRole('heading', { name: en['voice.hold.title'] });
/** The band of the card, the last status region. */
const said = (text: string) => expect(screen.getAllByRole('status').at(-1)!).toHaveTextContent(text);
const turnShown = (n: number) => expect(screen.getByRole('img', { name: t('placement.voice.progress', { n, total: TURNS }) })).toBeInTheDocument();

async function openHold(): Promise<User> {
  seedSettings({ voices: ['T'], voiceSet: true });
  seedVoice({ rangeAnswered: true });
  const { user } = renderApp();
  swipeTo(1);
  await user.click(tile());
  return user;
}

/** The note of a turn is scheduled by a promise. */
const settle = () => act(async () => undefined);
async function toBreathe(): Promise<void> {
  await settle();
  mic.hold(null, 2 * FRAME_MS);
  said(en['voice.breathe']);
}
async function toMyTurn(): Promise<void> {
  await toBreathe();
  mic.hold(null, BREATHE_MS);
  said(en['voice.turn']);
}
const sing = (ms: number) => mic.hold(midiToFrequency(NOTE), ms);
async function land(): Promise<void> {
  await toMyTurn();
  sing(HELD_MS);
  said(en['voice.hold.steady']);
}

const PHASES = [
  ['Listen', async () => { await settle(); said(en['voice.listen']); }],
  ['Breathe in', toBreathe],
  ['Your turn', async () => { await toMyTurn(); sing(1000); }],
] as const;

describe('a Voice exercise, interrupted', () => {
  it.each(PHASES)('pauses in %s: sound and microphone off; Resume repeats the turn from Listen', async (_, reach) => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await land();
    await user.click(button(en['exercise.next']));
    await reach();
    engine.stopAll.mockClear();
    engine.playNote.mockClear();

    await user.click(button(en['voice.pause']));
    said(en['voice.paused']);
    expect(button(en['voice.resume'])).toHaveFocus();
    expect(engine.stopAll).toHaveBeenCalled();
    expect(mic.listening.size).toBe(0);
    turnShown(2);
    noButton(en['voice.pause']);
    noButton(en['sing.skip']);
    mic.advance(60_000);
    await settle();
    said(en['voice.paused']);
    expect(engine.playNote).not.toHaveBeenCalled();

    const starts = mic.starts;
    await user.click(button(en['voice.resume']));
    expect(mic.starts).toBe(starts + 1);
    said(en['voice.listen']);
    turnShown(2);
    expect(title()).toHaveFocus();
    expect(engine.playNote).toHaveBeenCalledTimes(1);
    await land();
  });

  it.each(PHASES)('pauses by itself in %s when the app goes to the background, and waits for Resume', async (_, reach) => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await reach();
    const { starts } = mic;
    mic.interrupt();
    said(en['voice.paused']);
    mic.advance(60_000);
    await settle();
    said(en['voice.paused']);
    expect(mic.starts).toBe(starts);
    await user.click(button(en['voice.resume']));
    await land();
  });

  it('keeps a result through the background; the way on opens the microphone again', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await land();
    mic.interrupt('error');
    said(en['voice.hold.steady']);
    expect(screen.queryByText(en['sing.micError'])).not.toBeInTheDocument();
    await user.click(button(en['exercise.next']));
    turnShown(2);
    await land();
  });

  it('stops for good with Stop here: the Voice home, and no day', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(1000);
    await user.click(button(en['voice.pause']));
    await user.click(button(en['voice.stop']));
    expect(tile()).toHaveFocus();
    expect(mic.listening.size).toBe(0);
    expect(loadVoice().practiceDays).toEqual([]);
  });

  it('pauses when the sound cannot play, and says how to go on', async () => {
    const user = await openHold();
    engine.playNote.mockRejectedValueOnce(new Error('audio-blocked'));
    await user.click(button(en['start.begin']));
    expect(await screen.findByText(t('exercise.audioError', { label: en['voice.resume'] }))).toBeInTheDocument();
    said(en['voice.paused']);
    expect(mic.listening.size).toBe(0);
    await user.click(button(en['voice.resume']));
    await land();
  });
});

describe('the microphone of a Voice exercise', () => {
  it.each([
    ['denied', () => { mic.deny = true; }],
    ['missing', () => { mic.fail = 'missing'; }],
    ['busy', () => { mic.fail = 'busy'; }],
    ['error', () => { mic.fail = true; }],
  ] as const)('%s: says so, with Try again and Back to Voice', async (status, fail) => {
    fail();
    const user = await openHold();
    await user.click(button(en['start.begin']));
    const message = en[micMessage(status)!.key];
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(engine.playNote).not.toHaveBeenCalled();
    expect(button(en['sing.retry'])).toHaveFocus();
    expect(button(en['sing.retry'])).toHaveAccessibleDescription(message);
    noButton(en['start.begin']);
    expect(button(en['voice.back'])).toBeInTheDocument();

    mic.deny = false;
    mic.fail = false;
    await user.click(button(en['sing.retry']));
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    turnShown(1);
    await land();
  });

  it('refused after a pause or a result: Try again does what was asked', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    await user.click(button(en['voice.pause']));
    mic.fail = 'busy';
    await user.click(button(en['voice.resume']));
    expect(screen.getByText(en['sing.micBusy'])).toBeInTheDocument();
    said(en['voice.paused']);
    mic.fail = false;
    await user.click(button(en['sing.retry']));
    turnShown(1);
    await land();

    mic.interrupt();
    mic.fail = 'busy';
    await user.click(button(en['exercise.next']));
    expect(screen.getByText(en['sing.micBusy'])).toBeInTheDocument();
    noButton(en['voice.again']);
    mic.fail = false;
    await user.click(button(en['sing.retry']));
    turnShown(2);
    await land();
  });

  it('lost during a turn: paused, with the message and Try again', async () => {
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    mic.interrupt('error');
    said(en['voice.paused']);
    expect(screen.getByText(en['sing.micError'])).toBeInTheDocument();
    await user.click(button(en['sing.retry']));
    turnShown(1);
    await land();
  });

  it('not supported: said at once, with Back to Voice as the only way', async () => {
    mic.unsupported = true;
    const user = await openHold();
    expect(screen.getByText(en['sing.micUnsupported'])).toBeInTheDocument();
    noButton(en['start.begin']);
    noButton(en['sing.retry']);
    await user.click(button(en['voice.back']));
    expect(tile()).toHaveFocus();
  });

  it('waits for the permission, and a yes that comes after leaving opens nothing', async () => {
    mic.defer = true;
    const user = await openHold();
    await user.click(button(en['start.begin']));
    expect(screen.getByText(en['sing.micRequesting'])).toBeInTheDocument();
    expect(title()).toHaveFocus();
    noButton(en['start.begin']);
    expect(button(t('voice.note', { note: spokenNoteName(NOTE) })).closest('[inert]'), 'no sheet can open over a turn').not.toBeNull();
    await user.click(button(en['voice.back']));
    expect(tile()).toHaveFocus();
    await mic.grant();
    expect(mic.listening.size).toBe(0);
    expect(engine.playNote).not.toHaveBeenCalled();

    await user.click(tile());
    await user.click(button(en['start.begin']));
    await mic.grant();
    await land();
  });
});

describe('the screen during a Voice exercise', () => {
  /** The locks held now. */
  const held = new Set<object>();
  const request = vi.fn(async () => {
    const lock = { release: async () => { held.delete(lock); } };
    held.add(lock);
    return lock;
  });
  beforeEach(() => {
    held.clear();
    vi.stubGlobal('navigator', Object.create(navigator, { wakeLock: { value: { request } } }));
    return () => { vi.unstubAllGlobals(); };
  });

  it('stays awake while the exercise runs, not when paused, left or at the end', async () => {
    const user = await openHold();
    expect(request).not.toHaveBeenCalled();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    expect(held.size).toBe(1);
    await user.click(button(en['voice.pause']));
    await settle();
    expect(held.size).toBe(0);
    await user.click(button(en['voice.resume']));
    await settle();
    expect(held.size).toBe(1);
    for (let i = 0; i < TURNS; i++) await user.click(button(en['sing.skip']));
    await settle();
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
    expect(held.size).toBe(0);
    await user.click(button(en['voice.again']));
    await user.click(button(en['start.begin']));
    await settle();
    expect(held.size).toBe(1);
    await user.click(button(en['app.homeLabel']));
    await settle();
    expect(held.size).toBe(0);
  });

  it('a lock that comes after a pause is let go, and a refused one changes nothing', async () => {
    let answer = (): void => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => {
      const lock = { release: async () => { held.delete(lock); } };
      answer = () => { held.add(lock); resolve(lock); };
    }));
    const user = await openHold();
    await user.click(button(en['start.begin']));
    await user.click(button(en['voice.pause']));
    answer();
    await settle();
    expect(held.size).toBe(0);
    request.mockRejectedValueOnce(new DOMException('low battery', 'NotAllowedError'));
    await user.click(button(en['voice.resume']));
    await land();
  });
});
