import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
import { mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { button, land, loseFrames, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { ARPEGGIOS } from '../logic/arpeggio';
import { TURNS } from '../logic/flow';
import { startNote } from '../logic/notes';
import { patternNotes, patternRoot, type Pattern } from '../logic/pattern';
import { loadVoice } from '../storage';

const { major: MAJOR, minor: MINOR, majorFirst: FIRST } = ARPEGGIOS;
const START = startNote(VOICE_RANGES.T, 0);
const NOTE_MS = 400;
/** What the fourth turn sings, in the order the draws below give. */
const FOURTH = ARPEGGIOS.minorFirst;
/** The notes of `pattern` once its lowest note has climbed `up` semitones from the start note. */
const notesOf = (pattern: Pattern, up = 0) => patternNotes(patternRoot(VOICE_RANGES.T, pattern, up), pattern);

// The draws that leave the arpeggios in the order they are written: major, minor, the first inversion, and so on.
beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
});

const tile = (name = en['voice.arpeggio.title']) => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${name}`) });
const title = () => screen.getByRole('heading', { name: en['voice.arpeggio.title'] });
const turnShown = (n: number) => expect(screen.getByRole('img', { name: t('voice.arpeggio.progress', { n, total: TURNS }) })).toBeInTheDocument();
/** The words around the degrees and around the start note, in what the picture says. */
const [BEFORE, FROM, AFTER] = en['voice.arpeggio.notes'].split(/\{\w+\}/) as [string, string, string];
const picture = () => screen.getByRole('img', { name: new RegExp(`^${BEFORE}.+${FROM}`) });
const rootShown = (root: number) => expect(picture()).toHaveAccessibleName(expect.stringContaining(`${FROM}${spokenNoteName(root)}${AFTER}`));
/** The notes the app played last. */
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
/** Whether the voice line is drawn. */
const lineDrawn = () => [...picture().querySelectorAll('path')].some((path) => path.getAttribute('d')?.startsWith('M0 '));

async function openArpeggios(settings: Partial<Settings> = {}): Promise<User> {
  const user = openVoicePage({}, settings);
  await user.click(tile());
  return user;
}

/** Sings `notes`, each `cents` away, up to the result. */
function sing(notes: readonly number[], cents: readonly number[] = []): void {
  notes.forEach((midi, i) => mic.hold(midiToFrequency(midi + (cents[i] ?? 0) / 100), NOTE_MS));
  mic.hold(null, END_SILENCE_MS);
}
/** Starts a turn with `name` and lands `notes`. */
const landOn = (user: User, name: string, notes: readonly number[]) => land(user, name, () => sing(notes), en['voice.pattern.landed']);
/** Three landed turns, up to the offer. */
async function landThree(user: User): Promise<void> {
  await landOn(user, en['start.begin'], notesOf(MAJOR));
  await landOn(user, en['exercise.next'], notesOf(MINOR, 1));
  await landOn(user, en['exercise.next'], notesOf(FIRST, 2));
}

describe('Arpeggios', () => {
  it('opens from its tile, which says what is mixed', async () => {
    const user = await openArpeggios();
    expect(title()).toHaveFocus();
    expect(screen.getByText(en['voice.pattern.task'])).toBeInTheDocument();
    rootShown(START);
    expect(within(picture()).getByText(noteName(START, 'en'))).toBeInTheDocument();
    expect(mic.starts).toBe(0);
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveFocus();
    expect(tile()).toHaveAccessibleName(`${en['voice.arpeggio.title']} ${en['voice.arpeggio.tile']}`);
  });

  it('plays the arpeggio and hears it back; the next is a semitone higher', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(patternNotes(START, MAJOR));
    turnShown(1);
    await toMyTurn();
    expect(lineDrawn()).toBe(false);
    sing(notesOf(MAJOR));
    said(en['voice.pattern.landed']);
    expect(lineDrawn()).toBe(true);
    expect(picture()).toHaveAccessibleName(`${t('voice.arpeggio.notes', { degrees: MAJOR.degrees.join(', '), note: spokenNoteName(START) })} ${en['voice.hold.drawn']}`);
    expect(button(en['exercise.next'])).toHaveFocus();
    // Again keeps the notes, and does not climb twice.
    await landOn(user, en['voice.again'], notesOf(MAJOR));
    turnShown(1);
    await user.click(button(en['exercise.next']));
    expect(played()).toEqual(notesOf(MINOR, 1));
    turnShown(2);
    rootShown(START + 1);
  });

  it('stays at the same height with Next after a miss, and with Skip', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(notesOf(MAJOR), [0, -60]);
    await user.click(button(en['exercise.next']));
    turnShown(2);
    expect(played()).toEqual(notesOf(MINOR));
    await user.click(button(en['sing.skip']));
    turnShown(3);
    expect(played()).toEqual(notesOf(FIRST));
  });

  it.each([
    ['low', [0, -60], 2],
    ['high', [0, 40, 0, 0, 70], 5],
  ] as const)('names the note furthest off, a little %s, with Compare and Try again', async (kind, cents, n) => {
    // The tolerance setting does not count.
    const user = await openArpeggios({ tolerance: 50 });
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(notesOf(MAJOR), cents);
    const which = t(kind === 'low' ? 'voice.pattern.lowAt' : 'voice.pattern.highAt', { n, total: 5 });
    said(which);
    expect(screen.getByText(en[`voice.pattern.${kind}`])).toBeInTheDocument();
    expect(picture()).toHaveAccessibleName(expect.stringContaining(which));
    expect(button(en['sing.retry'])).toHaveFocus();
    await user.click(button(en['sing.compareLabel']));
    const notes = patternNotes(START, MAJOR);
    expect(played().slice(5)).toEqual(notes);
    expect(played().slice(0, 5).map((midi, i) => Math.round((midi - notes[i]!) * 100))).toEqual(notes.map((_, i) => cents[i] ?? 0));
  });

  it('lets a player hear it once more after three notes off', async () => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(notesOf(MAJOR), [-60, 60, -60]);
    said(en['voice.pattern.most']);
    expect(screen.queryByRole('button', { name: en['sing.compareLabel'] })).not.toBeInTheDocument();
    expect(button(en['exercise.next'])).toBeInTheDocument();
    const again = button(en['voice.pattern.listenAgain']);
    expect(again).toHaveFocus();
    await user.click(again);
    turnShown(1);
    await toMyTurn();
  });

  it.each([
    [-12, 'voice.octaveBelow'],
    [12, 'voice.octaveAbove'],
    [-24, 'voice.octaves'],
  ] as const)('says that another octave is fine (%i semitones)', async (shift, sentence) => {
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(notesOf(MAJOR).map((midi) => midi + shift));
    said(`${en['voice.pattern.landed']} ${en[sentence]}`);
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
    said(en['voice.pattern.most']);
    expect(lineDrawn()).toBe(true);
    await user.click(button(en['voice.pattern.listenAgain']));
    await toMyTurn();
    expect(lineDrawn()).toBe(false);
    mic.hold(midiToFrequency(START), NOTE_MS);
    expect(lineDrawn()).toBe(true);
  });

  it('asks before going higher, and Stay here ends with the streak', async () => {
    const user = await openArpeggios();
    await landThree(user);
    expect(screen.getByText(en['voice.pattern.ask'])).toHaveFocus();
    expect(screen.getByText(en['voice.pattern.easy'])).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['voice.again'] })).not.toBeInTheDocument();
    expect(button(en['voice.pattern.higher'])).toBeInTheDocument();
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
    await user.click(button(en['voice.pattern.higher']));
    expect(played()).toEqual(notesOf(FOURTH, 3));
    turnShown(1);
    await toMyTurn();
    sing(notesOf(FOURTH, 3));
    said(en['voice.pattern.landed']);
    await user.click(button(en['exercise.next']));
    turnShown(2);
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    expect(screen.getByText(t.plural('voice.arpeggio.done', 4))).toBeInTheDocument();
  });

  it('does not offer to go higher when the third turn did not land, or when a retry has not landed it yet', async () => {
    const user = await openArpeggios();
    await landOn(user, en['start.begin'], notesOf(MAJOR));
    await landOn(user, en['exercise.next'], notesOf(MINOR, 1));
    await user.click(button(en['exercise.next']));
    await toMyTurn();
    sing(notesOf(FIRST, 2), [0, 0, 60]);
    expect(screen.queryByText(en['voice.pattern.ask'])).not.toBeInTheDocument();
    await landOn(user, en['sing.retry'], notesOf(FIRST, 2));
    expect(screen.getByText(en['voice.pattern.ask'])).toBeInTheDocument();
  });

  it('stays at one height on the narrowest range, and never offers more', async () => {
    const measuredRange: NoteRange = { low: 48, high: 55 };
    const user = await openArpeggios({ measuredRange });
    // Only the two in root position fit, and take turns.
    await landOn(user, en['start.begin'], patternNotes(48, MAJOR));
    await landOn(user, en['exercise.next'], patternNotes(48, MINOR));
    await landOn(user, en['exercise.next'], patternNotes(48, MAJOR));
    expect(screen.queryByText(en['voice.pattern.ask'])).not.toBeInTheDocument();
    await user.click(button(en['exercise.next']));
    expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
  });

  it('pauses, by hand or in the background: Resume plays the same notes, and the third turn is still by ear', async () => {
    const user = await openArpeggios();
    await landOn(user, en['start.begin'], notesOf(MAJOR));
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    await toMyTurn();
    mic.hold(midiToFrequency(START + 1), NOTE_MS);
    await user.click(button(en['voice.pause']));
    said(en['voice.paused']);
    expect(mic.listening.size).toBe(0);
    engine.playSchedule.mockClear();
    await user.click(button(en['voice.resume']));
    expect(played()).toEqual(notesOf(FIRST, 1));
    turnShown(3);
    await toMyTurn();
    mic.interrupt();
    said(en['voice.paused']);
    await user.click(button(en['voice.resume']));
    await toMyTurn();
    // A call, with the page still visible.
    mic.hold(midiToFrequency(START + 1), NOTE_MS);
    await loseFrames(END_SILENCE_MS);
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
    await user.click(button(en['voice.pattern.higher']));
    expect(screen.getByText(en['sing.micBusy'])).toBeInTheDocument();
    mic.fail = false;
    await user.click(button(en['sing.retry']));
    expect(played()).toEqual(notesOf(FOURTH, 3));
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
