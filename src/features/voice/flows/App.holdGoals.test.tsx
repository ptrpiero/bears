import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { spokenNoteName } from '../../../core/i18n/format';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { dialog, homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { emptyVoiceData, type HoldGoal, type VoiceData } from '../logic/data';
import { BREATHE_MS } from '../logic/flow';
import { safeRange } from '../logic/notes';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const TODAY = dayKey(TEST_NOW);
const SAFE = safeRange(VOICE_RANGES.T);
/** The usual note of a tenor. */
const A3 = 57;

const button = (name: string) => screen.getByRole('button', { name });
const title = () => screen.getByRole('heading', { name: en['voice.hold.title'] });
const picture = (goal: number, note = A3) => screen.getByRole('img', { name: t('voice.hold.notes', { note: spokenNoteName(note, 'en'), goal }) });
const chip = (note = A3) => button(t('voice.note', { note: spokenNoteName(note, 'en') }));
const offer = (goal: number) => screen.queryByRole('group', { name: t('voice.hold.offer', { n: goal }) });
const hold = (level: HoldGoal, ...successDays: string[]): Pick<VoiceData, 'hold'> => ({ hold: { level, successDays, stayedOn: null } });

/** Hold a note of a tenor who answered the range question, on Ready. */
async function openHold(data: Partial<VoiceData> = {}, settings: Partial<Settings> = {}): Promise<User> {
  seedSettings({ voices: ['T'], voiceSet: true, ...settings });
  seedVoice({ ...emptyVoiceData(), rangeAnswered: true, ...data });
  const { user } = renderApp();
  swipeTo(1);
  await openTile(user);
  return user;
}
async function openTile(user: User): Promise<void> {
  await user.click(within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${en['voice.hold.title']}`) }));
}
/** Sings the note for `seconds`, from the tap on `name`. */
async function land(user: User, name: string, seconds: number, note = A3): Promise<void> {
  await user.click(button(name));
  await act(async () => undefined);
  mic.hold(null, 2 * FRAME_MS + BREATHE_MS);
  mic.hold(midiToFrequency(note), seconds * 1000 + FRAME_MS);
  expect(screen.getAllByRole('status').at(-1)).toHaveTextContent(en['voice.hold.steady']);
}
/** A run with two turns landed, up to the ending. */
async function successfulRun(user: User, seconds: number): Promise<void> {
  await land(user, en['start.begin'], seconds);
  await land(user, en['exercise.next'], seconds);
  await user.click(button(en['exercise.next']));
  await user.click(button(en['sing.skip']));
  expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
}

describe('the next goal of Hold a note', () => {
  it('is offered on Ready after the second successful day, alone and before any sound', async () => {
    const user = await openHold(hold(4, '2026-06-10'));
    expect(offer(7)).not.toBeInTheDocument();
    await successfulRun(user, 4);
    await user.click(button(en['voice.again']));
    engine.playNote.mockClear();
    expect(offer(7)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['start.begin'] })).not.toBeInTheDocument();
    expect(picture(4)).toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(engine.playNote).not.toHaveBeenCalled();
    expect(mic.listening.size).toBe(0);
  });

  it('is not offered after a single day, whatever the runs, nor after one landed turn', async () => {
    const user = await openHold();
    for (let run = 0; run < 2; run++) {
      await successfulRun(user, 4);
      await user.click(button(en['voice.again']));
      expect(offer(7)).not.toBeInTheDocument();
    }
    expect(loadVoice().hold.successDays).toEqual([TODAY]);
  });

  it('is taken: the goal is raised, remembered and asked', async () => {
    const user = await openHold(hold(4, '2026-06-10', '2026-06-12'));
    await user.click(button(t('voice.hold.tryGoal', { n: 7 })));
    expect(offer(7)).not.toBeInTheDocument();
    expect(picture(7)).toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(loadVoice().hold).toMatchObject({ level: 7, successDays: [] });
    await successfulRun(user, 7);
    expect(loadVoice().hold.successDays).toEqual([TODAY]);
  });

  it('is put off with "Stay here" until two more successful days', async () => {
    const user = await openHold(hold(4, '2026-06-10', TODAY));
    await user.click(button(en['exercise.suggestionDismiss']));
    expect(offer(7)).not.toBeInTheDocument();
    expect(picture(4)).toBeInTheDocument();
    expect(title()).toHaveFocus();
    await successfulRun(user, 4);
    // Today was already counted.
    expect(loadVoice().hold).toMatchObject({ level: 4, successDays: [] });
    await user.click(button(en['common.done']));
    await openTile(user);
    expect(offer(7)).not.toBeInTheDocument();
    expect(button(en['start.begin'])).toBeInTheDocument();
  });

  it('goes from 7 to 10 seconds, which can be held to the end, and nothing comes after', async () => {
    const user = await openHold(hold(7, '2026-06-10', '2026-06-12'));
    await user.click(button(t('voice.hold.tryGoal', { n: 10 })));
    expect(picture(10)).toBeInTheDocument();
    await successfulRun(user, 10);
    expect(loadVoice().hold).toMatchObject({ level: 10, successDays: [] });
    await user.click(button(en['voice.again']));
    expect(button(en['start.begin'])).toBeInTheDocument();
  });
});

describe('the easy note', () => {
  const sheet = () => within(dialog(en['voice.easyNote']));
  const inSheet = (name: string) => sheet().getByRole('button', { name });

  it('moves by semitones, is heard on demand, and is what the turn asks for', async () => {
    const user = await openHold();
    await user.click(chip());
    await user.click(inSheet(en['voice.easyNote.higher']));
    await user.click(inSheet(en['voice.easyNote.higher']));
    await user.click(inSheet(en['voice.easyNote.lower']));
    expect(sheet().getByRole('status')).toHaveTextContent(spokenNoteName(A3 + 1, 'en'));
    expect(engine.playNote).not.toHaveBeenCalled();
    await user.click(inSheet(en['voice.easyNote.listen']));
    expect(engine.playNote).toHaveBeenLastCalledWith(A3 + 1, expect.anything());
    expect(mic.starts).toBe(0);
    await user.click(inSheet(en['common.close']));
    expect(picture(4, A3 + 1)).toBeInTheDocument();
    await land(user, en['start.begin'], 4, A3 + 1);
    expect(engine.playNote).toHaveBeenLastCalledWith(A3 + 1, expect.anything());
  });

  it('is remembered', async () => {
    const user = await openHold({ easyNote: 60 });
    expect(chip(60)).toBeInTheDocument();
    await user.click(chip(60));
    await user.click(inSheet(en['voice.easyNote.lower']));
    expect(loadVoice().easyNote).toBe(59);
  });

  it.each([
    ['lower', SAFE.low, 'voice.easyNote.lower', 'voice.easyNote.higher'],
    ['upper', SAFE.high, 'voice.easyNote.higher', 'voice.easyNote.lower'],
  ] as const)('stops at the %s end of the safe range', async (_, note, on, back) => {
    const user = await openHold({ easyNote: note });
    await user.click(chip(note));
    expect(inSheet(en[on])).toHaveAttribute('aria-disabled', 'true');
    expect(inSheet(en[back])).toHaveAttribute('aria-disabled', 'false');
    await user.click(inSheet(en[on]));
    expect(loadVoice().easyNote).toBe(note);
  });

  it('comes back inside when the range has changed', async () => {
    const user = await openHold({ easyNote: 50 }, { voices: ['S'] });
    const { low } = safeRange(VOICE_RANGES.S);
    expect(chip(low)).toBeInTheDocument();
    await user.click(chip(low));
    await user.click(inSheet(en['voice.easyNote.higher']));
    expect(loadVoice().easyNote).toBe(low + 1);
  });

  it('is silent once the sheet is closed', async () => {
    const user = await openHold();
    await user.click(chip());
    await user.click(inSheet(en['voice.easyNote.listen']));
    engine.stopAll.mockClear();
    await user.click(inSheet(en['common.close']));
    expect(engine.stopAll).toHaveBeenCalled();
  });
});
