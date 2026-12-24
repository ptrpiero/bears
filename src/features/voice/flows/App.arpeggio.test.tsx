import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VOICE_RANGES, type NoteRange } from '../../../core/music/logic/voices';
import { noteName } from '../../../core/i18n/format';
import { writeDegree } from '../../../core/music/logic/notation';
import { END_SILENCE_MS, NO_VOICE_HINT_MS } from '../../../core/singing/logic/attempt';
import type { Settings } from '../../../core/settings/logic/settings';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { DICTIONARIES } from '../../../test/dictionaries';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { arpeggioNotes, ARPEGGIOS } from '../logic/arpeggio';
import { BREATHE_MS, TURNS } from '../logic/flow';
import { arpeggioRoot } from '../logic/notes';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const MAJOR = ARPEGGIOS.major;
const START = arpeggioRoot(VOICE_RANGES.T, 0);
const NOTE_MS = 400;

const button = (name: string) => screen.getByRole('button', { name });
const tile = (name = en['voice.arpeggio.title']) => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${name}`) });
const title = () => screen.getByRole('heading', { name: en['voice.arpeggio.title'] });
/** What the card announces; the first status region is the "?" bubble's. */
const said = (text: string) => expect(screen.getAllByRole('status').at(-1)!).toHaveTextContent(text);
const turnShown = (n: number) => expect(screen.getByRole('img', { name: t('voice.arpeggio.progress', { n, total: TURNS }) })).toBeInTheDocument();
const pictureOf = (root: number) => t('voice.arpeggio.notes', { degrees: MAJOR.degrees.join(', '), note: spokenNoteName(root) });
const picture = () => screen.getByRole('img', { name: new RegExp(`^${en['voice.arpeggio.notes'].split(' ')[0]} 1,`) });
const rootShown = (root: number) => expect(picture()).toHaveAccessibleName(expect.stringContaining(pictureOf(root)));
/** The notes the app played last. */
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
/** Whether the voice line is drawn. */
const lineDrawn = () => [...picture().querySelectorAll('path')].some((path) => path.getAttribute('d')?.startsWith('M0 '));

async function openArpeggios(settings: Partial<Settings> = {}): Promise<User> {
  seedSettings({ voices: ['T'], voiceSet: true, ...settings });
  seedVoice({ rangeAnswered: true });
  const { user } = renderApp();
  swipeTo(1);
  await user.click(tile());
  return user;
}

/** From the tap that starts a turn to the player's part, on the fake clock. */
async function toMyTurn(): Promise<void> {
  // The schedule of the notes is a promise.
  await act(async () => undefined);
  said(en['voice.listen']);
  mic.hold(null, 2 * FRAME_MS);
  said(en['voice.breathe']);
  mic.hold(null, BREATHE_MS);
  said(en['voice.turn']);
}
/** Sings the arpeggio on `root`, each note `cents` away, up to its result. */
function sing(root: number, cents: readonly number[] = []): void {
  arpeggioNotes(root, MAJOR.degrees).forEach((midi, i) => mic.hold(midiToFrequency(midi + (cents[i] ?? 0) / 100), NOTE_MS));
  mic.hold(null, END_SILENCE_MS);
}
/** Starts a turn with `name` and lands it on `root`. */
async function land(user: User, name: string, root: number): Promise<void> {
  await user.click(button(name));
  await toMyTurn();
  sing(root);
  said(en['voice.arpeggio.landed']);
}
/** Three landed turns, up to the offer. */
async function landThree(user: User, root = START, first = en['start.begin']): Promise<void> {
  await land(user, first, root);
  await land(user, en['exercise.next'], root + 1);
  await land(user, en['exercise.next'], root + 2);
}

describe('Arpeggios', () => {
  it('opens from its tile, which names the level', async () => {
    const user = await openArpeggios();
    expect(title()).toHaveFocus();
    expect(button(t('voice.arpeggio.level', { n: 1, mode: en['functional.mode.major'] }))).toBeInTheDocument();
    expect(screen.getByText(en['voice.arpeggio.task'])).toBeInTheDocument();
    rootShown(START);
    expect(within(picture()).getByText(noteName(START, 'en'))).toBeInTheDocument();
    expect(mic.starts).toBe(0);
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveFocus();
    expect(tile()).toHaveAccessibleName(`${en['voice.arpeggio.title']} ${t('voice.arpeggio.tile', { mode: en['functional.mode.major'], n: 1 })}`);
  });

  it('plays the arpeggio and hears it back; the next is a semitone higher', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(arpeggioNotes(START, MAJOR.degrees));
    turnShown(1);
    await toMyTurn();
    expect(lineDrawn()).toBe(false);
    sing(START);
    said(en['voice.arpeggio.landed']);
    expect(lineDrawn()).toBe(true);
    expect(picture()).toHaveAccessibleName(`${pictureOf(START)} ${en['voice.hold.drawn']}`);
    expect(button(en['exercise.next'])).toHaveFocus();
    // Again keeps the notes, and does not climb twice.
    await land(user, en['voice.again'], START);
    turnShown(1);
    await user.click(button(en['exercise.next']));
    expect(played()).toEqual(arpeggioNotes(START + 1, MAJOR.degrees));
    turnShown(2);
    rootShown(START + 1);
  });

  it('keeps the same notes with Next after a miss, and with Skip', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(START, [0, -60]);
    await user.click(button(en['exercise.next']));
    turnShown(2);
    expect(played()).toEqual(arpeggioNotes(START, MAJOR.degrees));
    await user.click(button(en['sing.skip']));
    turnShown(3);
    expect(played()).toEqual(arpeggioNotes(START, MAJOR.degrees));
  });

  it.each([
    ['low', [0, -60], 2],
    ['high', [0, 40, 0, 0, 70], 5],
  ] as const)('names the note furthest off, a little %s, with Compare and Try again', async (kind, cents, n) => {
    // The tolerance setting does not count.
    const user = await openArpeggios({ tolerance: 50 });
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(START, cents);
    const which = t(kind === 'low' ? 'voice.arpeggio.lowAt' : 'voice.arpeggio.highAt', { n, total: 5 });
    said(which);
    expect(screen.getByText(en[`voice.arpeggio.${kind}`])).toBeInTheDocument();
    expect(picture()).toHaveAccessibleName(expect.stringContaining(which));
    expect(button(en['sing.retry'])).toHaveFocus();
    await user.click(button(en['sing.compareLabel']));
    const notes = arpeggioNotes(START, MAJOR.degrees);
    expect(played().slice(5)).toEqual(notes);
    expect(played().slice(0, 5).map((midi, i) => Math.round((midi - notes[i]!) * 100))).toEqual(notes.map((_, i) => cents[i] ?? 0));
  });

  it('lets a player hear it once more after three notes off', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(START, [-60, 60, -60]);
    said(en['voice.arpeggio.most']);
    expect(screen.queryByRole('button', { name: en['sing.compareLabel'] })).not.toBeInTheDocument();
    expect(button(en['exercise.next'])).toBeInTheDocument();
    const again = button(en['voice.arpeggio.listenAgain']);
    expect(again).toHaveFocus();
    await user.click(again);
    turnShown(1);
    await toMyTurn();
  });

  it.each([
    [-12, 'voice.arpeggio.octaveBelow'],
    [12, 'voice.arpeggio.octaveAbove'],
    [-24, 'voice.arpeggio.octaves'],
  ] as const)('says that another octave is fine (%i semitones)', async (shift, sentence) => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(START + shift);
    said(`${en['voice.arpeggio.landed']} ${en[sentence]}`);
  });

  it('says kindly that nothing was heard; without a voice there is no streak', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    for (let turn = 1; turn <= TURNS; turn++) {
      await toMyTurn();
      mic.hold(null, NO_VOICE_HINT_MS);
      said(en['sing.noVoice']);
      expect(button(en['sing.retry'])).toHaveAccessibleDescription(en['voice.closer']);
      await user.click(button(en['exercise.next']));
    }
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
    expect(screen.queryByText(t.plural('app.dayStreak', 1))).not.toBeInTheDocument();
    expect(loadVoice().practiceDays).toEqual([]);
  });

  it('hides the voice on the first try of the third turn, and shows it in the result and on Try again', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(lineDrawn()).toBe(true);
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    turnShown(3);
    await toMyTurn();
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(lineDrawn()).toBe(false);
    mic.hold(null, END_SILENCE_MS);
    said(en['voice.arpeggio.most']);
    expect(lineDrawn()).toBe(true);
    await user.click(button(en['voice.arpeggio.listenAgain']));
    await toMyTurn();
    expect(lineDrawn()).toBe(false);
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(lineDrawn()).toBe(true);
  });

  it('asks before going higher, and Stay here ends with the streak', async () => {
    const user = await openArpeggios();
    await landThree(user);
    expect(screen.getByText(en['voice.arpeggio.ask'])).toHaveFocus();
    expect(screen.getByText(en['voice.arpeggio.easy'])).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['voice.again'] })).not.toBeInTheDocument();
    expect(button(en['voice.arpeggio.higher'])).toBeInTheDocument();
    await user.click(button(en['exercise.suggestionDismiss']));
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toHaveFocus();
    expect(screen.getByText(t.plural('voice.arpeggio.done', TURNS))).toBeInTheDocument();
    expect(screen.getByText(t.plural('app.dayStreak', 1))).toBeInTheDocument();
    expect(mic.listening.size).toBe(0);
    expect(loadVoice().practiceDays).toEqual([dayKey(TEST_NOW)]);
    // A new start is low again.
    await user.click(button(en['voice.again']));
    rootShown(START);
  });

  it('goes on for three more turns with Higher, a semitone above the last', async () => {
    const user = await openArpeggios();
    await landThree(user);
    await user.click(button(en['voice.arpeggio.higher']));
    expect(played()).toEqual(arpeggioNotes(START + 3, MAJOR.degrees));
    turnShown(1);
    await toMyTurn();
    sing(START + 3);
    said(en['voice.arpeggio.landed']);
    await user.click(button(en['exercise.next']));
    turnShown(2);
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    expect(screen.getByText(t.plural('voice.arpeggio.done', 4))).toBeInTheDocument();
  });

  it('does not offer to go higher when the third turn did not land, or when a retry has not landed it yet', async () => {
    const user = await openArpeggios();
    await land(user, en['start.begin'], START);
    await land(user, en['exercise.next'], START + 1);
    await user.click(button(en['exercise.next']));
    await toMyTurn();
    sing(START + 2, [0, 0, 60]);
    expect(screen.queryByText(en['voice.arpeggio.ask'])).not.toBeInTheDocument();
    await land(user, en['sing.retry'], START + 2);
    expect(screen.getByText(en['voice.arpeggio.ask'])).toBeInTheDocument();
  });

  it('stays at one height on the narrowest range, and never offers more', async () => {
    const measuredRange: NoteRange = { low: 48, high: 55 };
    const user = await openArpeggios({ measuredRange });
    await land(user, en['start.begin'], 48);
    await land(user, en['exercise.next'], 48);
    await land(user, en['exercise.next'], 48);
    expect(screen.queryByText(en['voice.arpeggio.ask'])).not.toBeInTheDocument();
    await user.click(button(en['exercise.next']));
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
  });

  it('pauses, by hand or in the background: Resume plays the same notes, and the third turn is still by ear', async () => {
    const user = await openArpeggios();
    await land(user, en['start.begin'], START);
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    await toMyTurn();
    mic.hold(midiToFrequency(START + 1), NOTE_MS);
    await user.click(button(en['voice.pause']));
    said(en['voice.paused']);
    expect(mic.listening.size).toBe(0);
    engine.playSchedule.mockClear();
    await user.click(button(en['voice.resume']));
    expect(played()).toEqual(arpeggioNotes(START + 1, MAJOR.degrees));
    turnShown(3);
    await toMyTurn();
    mic.interrupt();
    said(en['voice.paused']);
    await user.click(button(en['voice.resume']));
    await toMyTurn();
    mic.hold(midiToFrequency(START + 1), NOTE_MS);
    expect(lineDrawn()).toBe(false);
  });

  it('says why the microphone does not open, and Try again starts the turn', async () => {
    mic.deny = true;
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    expect(screen.getByText(en['sing.micDenied'])).toBeInTheDocument();
    expect(engine.playSchedule).not.toHaveBeenCalled();
    mic.deny = false;
    await user.click(button(en['sing.retry']));
    await toMyTurn();
  });

  it('goes higher once the microphone is back, when it was lost on the offer', async () => {
    const user = await openArpeggios();
    await landThree(user);
    mic.interrupt();
    mic.fail = 'busy';
    await user.click(button(en['voice.arpeggio.higher']));
    expect(screen.getByText(en['sing.micBusy'])).toBeInTheDocument();
    mic.fail = false;
    await user.click(button(en['sing.retry']));
    expect(played()).toEqual(arpeggioNotes(START + 3, MAJOR.degrees));
    turnShown(1);
  });

  it('writes the degrees in Roman numerals in Italian, once per line', async () => {
    seedSettings({ voices: ['T'], voiceSet: true, language: 'it' });
    seedVoice({ rangeAnswered: true });
    const { user } = renderApp();
    const italian = DICTIONARIES.it;
    await screen.findByRole('tab', { name: italian['pager.voice'] });
    swipeTo(1, italian['pager.train']);
    await user.click(within(homePage(italian['pager.voice'])).getByRole('button', { name: new RegExp(`^${italian['voice.arpeggio.title']}`) }));
    const card = screen.getByRole('img', { name: /1, 3, 5, 3, 1/ });
    for (const degree of ['1', '3', '5'] as const) expect(within(card).getAllByText(writeDegree('it', degree))).toHaveLength(1);
  });
});
