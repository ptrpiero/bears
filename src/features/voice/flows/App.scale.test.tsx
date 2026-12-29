import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { noteName } from '../../../core/i18n/format';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { homePage } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { TEST_NOW } from '../../../test/seed';
import { button, land, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { TURNS } from '../logic/flow';
import { startNote } from '../logic/notes';
import { patternNotes } from '../logic/pattern';
import { SCALE } from '../logic/scale';
import { loadVoice } from '../storage';

const START = startNote(VOICE_RANGES.T, 0);
const NOTE_MS = 400;

const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${en['voice.scale.title']}`) });
const title = () => screen.getByRole('heading', { name: en['voice.scale.title'] });
const pictureOf = (root: number) => t('voice.scale.notes', { degrees: SCALE.degrees.join(', '), note: spokenNoteName(root) });
const picture = () => screen.getByRole('img', { name: /1, 2, 3, 4, 5, 4, 3, 2, 1/ });
const turnShown = (n: number) => expect(screen.getByRole('img', { name: t('voice.scale.progress', { n, total: TURNS }) })).toBeInTheDocument();
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const lineDrawn = () => [...picture().querySelectorAll('path')].some((path) => path.getAttribute('d')?.startsWith('M0 '));
/** The places of the notes outlined because the voice is on them. */
const outlined = () => [...picture().querySelectorAll('[data-current]')].length;

async function openScale(): Promise<User> {
  const user = openVoicePage();
  await user.click(tile());
  return user;
}
/** Sings the scale on `root`, each note `cents` away, up to its result. */
function sing(root: number, cents: readonly number[] = []): void {
  patternNotes(root, SCALE).forEach((midi, i) => mic.hold(midiToFrequency(midi + (cents[i] ?? 0) / 100), NOTE_MS));
  mic.hold(null, END_SILENCE_MS);
}
const landOn = (user: User, name: string, root: number) => land(user, name, () => sing(root), en['voice.pattern.landed']);

describe('Scale', () => {
  it('opens from its tile, with nothing to choose, and is heard before it is sung', async () => {
    const user = await openScale();
    expect(title()).toHaveFocus();
    expect(screen.getByText(en['voice.pattern.task'])).toBeInTheDocument();
    expect(picture()).toHaveAccessibleName(pictureOf(START));
    expect(within(picture()).getByText(noteName(START, 'en'))).toBeInTheDocument();
    expect(mic.starts).toBe(0);
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(patternNotes(START, SCALE));
    turnShown(1);
    await toMyTurn();
    sing(START);
    said(en['voice.pattern.landed']);
    expect(lineDrawn()).toBe(true);
    await user.click(button(en['exercise.next']));
    expect(played()).toEqual(patternNotes(START + 1, SCALE));
    turnShown(2);
  });

  it('goes home with its button in focus when it is left', async () => {
    const user = await openScale();
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveFocus();
    expect(loadVoice().done).toEqual({});
  });

  it('outlines the note the voice is on, also in the third turn, sung without the line', async () => {
    const user = await openScale();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    expect(outlined()).toBe(0);
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(outlined()).toBe(1);
    expect(lineDrawn()).toBe(true);
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    turnShown(3);
    await toMyTurn();
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(outlined()).toBe(1);
    expect(lineDrawn()).toBe(false);
    mic.hold(null, END_SILENCE_MS);
    said(en['voice.pattern.most']);
    expect(outlined()).toBe(0);
  });

  it('keeps the outline on its note while the voice only touches the next, and clears it with the turn', async () => {
    const user = await openScale();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    const [first, second] = patternNotes(START, SCALE).map(midiToFrequency);
    const at = () => [...picture().querySelectorAll('span')].filter((el) => el.style.height !== '').findIndex((el) => el.hasAttribute('data-current'));
    mic.hold(first!, NOTE_MS);
    expect(at()).toBe(0);
    mic.hold(second!, 50);
    expect(at()).toBe(0);
    mic.hold(first!, 100);
    mic.hold(second!, NOTE_MS);
    expect(at()).toBe(1);
    await user.click(button(en['sing.skip']));
    expect(outlined()).toBe(0);
    await toMyTurn();
    expect(outlined()).toBe(0);
    mic.hold(first!, 50);
    expect(at()).toBe(0);
  });

  it('names a low 3, plays it between its neighbours and then the right one, and lets the turn be tried again', async () => {
    const user = await openScale();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(START, [0, 0, -60]);
    said(t('voice.pattern.lowAt', { n: 3, total: SCALE.degrees.length }));
    await user.click(button(en['sing.compareLabel']));
    const notes = patternNotes(START, SCALE);
    expect(played().slice(3)).toEqual(notes.slice(1, 4));
    expect(played().slice(0, 3).map((midi, i) => Math.round((midi - notes[i + 1]!) * 100))).toEqual([0, -60, 0]);
    await landOn(user, en['sing.retry'], START);
    turnShown(1);
  });

  it('asks to hear it again when a note was left out', async () => {
    const user = await openScale();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    for (const midi of patternNotes(START, SCALE).filter((_, i) => i !== 3)) mic.hold(midiToFrequency(midi), NOTE_MS);
    mic.hold(null, END_SILENCE_MS);
    said(en['voice.pattern.most']);
    expect(button(en['voice.pattern.listenAgain'])).toHaveFocus();
  });

  it('goes higher or stops after three landed turns, and is then done for today', async () => {
    const user = await openScale();
    await landOn(user, en['start.begin'], START);
    await landOn(user, en['exercise.next'], START + 1);
    await landOn(user, en['exercise.next'], START + 2);
    expect(screen.getByText(en['voice.pattern.ask'])).toHaveFocus();
    await user.click(button(en['voice.pattern.higher']));
    expect(played()).toEqual(patternNotes(START + 3, SCALE));
    for (let turn = 0; turn < TURNS; turn++) await user.click(button(en['sing.skip']));
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toHaveFocus();
    expect(screen.getByText(t.plural('voice.scale.done', TURNS))).toBeInTheDocument();
    expect(screen.getByText(t.plural('app.dayStreak', 1))).toBeInTheDocument();
    const day = dayKey(TEST_NOW);
    expect(loadVoice()).toMatchObject({ practiceDays: [day], done: { scale: day } });
    await user.click(button(en['common.done']));
    expect(tile()).toHaveFocus();
    expect(tile()).toHaveAccessibleName(`${en['voice.scale.title']} ${en['voice.today.done']}`);
  });
});
