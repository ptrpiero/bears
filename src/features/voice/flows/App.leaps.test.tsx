import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { spokenNoteName as spokenNote } from '../../../core/i18n/format';
import { createT, LANGUAGES } from '../../../core/i18n/translations';
import { VOICE_RANGES, type NoteRange } from '../../../core/music/logic/voices';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { dialog, homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, escapeRegExp, spokenNoteName, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { button, land, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { LEAP_LEVELS, type LeapLevel, type VoiceData } from '../logic/data';
import { TURNS } from '../logic/flow';
import { startNote } from '../logic/notes';
import { loadVoice } from '../storage';

const TODAY = dayKey(TEST_NOW);
const START = startNote(VOICE_RANGES.T, 0);
const NOTE_MS = 400;
const TITLE = en['voice.leaps.title'];
/** Semitones over the 1, as a musician counts them, and the degrees as they are said. */
const ABOVE: Readonly<Record<LeapLevel, readonly number[]>> = { fourths: [0, 5, 2, 7, 0], fifths: [0, 7, 2, 9, 7, 0] };
const DEGREES: Readonly<Record<LeapLevel, string>> = { fourths: '1, 4, 2, 5, 1', fifths: '1, 5, 2, 6, 5, 1' };
/** Two days that make an offer. */
const READY = ['2026-06-10', '2026-06-12'];

const number = (level: LeapLevel) => LEAP_LEVELS.indexOf(level) + 1;
const levelName = (level: LeapLevel) => t('voice.level.name', { n: number(level), name: en[`voice.leaps.${level}`] });
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${TITLE}`) });
const tileNames = (level: LeapLevel) => expect(tile()).toHaveAccessibleName(`${TITLE} ${t('voice.level.tile', { name: en[`voice.leaps.${level}`], n: number(level) })}`);
const option = (level: LeapLevel) => within(dialog(TITLE)).getByRole('button', { name: new RegExp(`^${escapeRegExp(levelName(level))}`) });
const picture = (level: LeapLevel) => screen.getByRole('img', { name: t('voice.leaps.notes', { degrees: DEGREES[level], note: spokenNoteName(START) }) });
const offer = () => screen.queryByRole('group', { name: en['voice.leaps.offer'] });
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const on = (root: number, level: LeapLevel) => ABOVE[level].map((above) => root + above);
const at = (current: LeapLevel, ...successDays: string[]): Pick<VoiceData, 'leaps'> => ({ leaps: { current, successDays, stayedOn: null } });
const wide = (semitones: number): NoteRange => ({ low: 50, high: 50 + semitones });

async function openLeaps(data: Partial<VoiceData> = {}, measuredRange: NoteRange | null = null): Promise<User> {
  const user = openVoicePage(data, { measuredRange });
  await user.click(tile());
  return user;
}
function sing(notes: readonly number[]): void {
  for (const midi of notes) mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS);
}
const landOn = (user: User, name: string, notes: readonly number[]) => land(user, name, () => sing(notes), en['voice.pattern.landed']);
/** Two turns landed and one skipped, up to the ending. */
async function successfulRun(user: User, first: readonly number[], second: readonly number[]): Promise<void> {
  await landOn(user, en['start.begin'], first);
  await landOn(user, en['exercise.next'], second);
  await user.click(button(en['exercise.next']));
  await user.click(button(en['sing.skip']));
  expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
}

describe('Leaps', () => {
  it.each(LEAP_LEVELS)('%s are heard from the start note, sung, and a semitone higher after each landed turn', async (level) => {
    const user = await openLeaps(at(level));
    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
    expect(screen.getByText(en['voice.pattern.task'])).toBeInTheDocument();
    expect(button(levelName(level))).toBeInTheDocument();
    expect(picture(level)).toBeInTheDocument();
    await landOn(user, en['start.begin'], on(START, level));
    expect(played()).toEqual(on(START, level));
    expect(screen.getByRole('img', { name: t('voice.leaps.progress', { n: 1, total: TURNS }) })).toBeInTheDocument();
    await landOn(user, en['exercise.next'], on(START + 1, level).map((midi) => midi - 12));
    expect(played()).toEqual(on(START + 1, level));
    expect(screen.getByText(en['voice.octaveBelow'], { ignore: '.sr-only' })).toBeInTheDocument();
    await landOn(user, en['exercise.next'], on(START + 2, level));
    expect(screen.getByText(en['voice.pattern.ask'])).toHaveFocus();
    await user.click(button(en['common.done']));
    expect(screen.getByText(t.plural('voice.leaps.done', TURNS))).toBeInTheDocument();
    expect(loadVoice()).toMatchObject({ practiceDays: [TODAY], done: { leaps: TODAY } });
    await user.click(button(en['common.done']));
    expect(tile()).toHaveFocus();
  });

  it.each(LEAP_LEVELS)('%s are the title from Start on, and the "?" says which notes they are', async (level) => {
    const user = await openLeaps(at(level));
    await user.click(button(en['help.open']));
    expect(screen.getByText(en[`voice.leaps.help.${level}`])).toBeInTheDocument();
    await user.click(button(en['start.begin']));
    expect(screen.getByRole('heading', { name: en[`voice.leaps.${level}`] })).toHaveFocus();
    await toMyTurn();
    sing([START]);
    expect(screen.getByRole('heading', { name: en[`voice.leaps.${level}`] })).toBeInTheDocument();
  });

  it('names a leap that falls short, and compares it between its neighbours', async () => {
    const user = await openLeaps();
    await user.click(button(en['start.begin']));
    await toMyTurn();
    const notes = on(START, 'fourths');
    sing(notes.map((midi, i) => (i === 3 ? midi - 2 : midi)));
    // A tone short is another leap, not a little low.
    said(t('voice.pattern.upAt', { n: 4, total: notes.length }));
    expect(screen.getByText(en['voice.pattern.up'])).toBeInTheDocument();
    await user.click(button(en['sing.compareLabel']));
    expect(played().map(Math.round)).toEqual([notes[2], notes[3]! - 2, notes[4], ...notes.slice(2)]);
  });

  it('does not take fourths for fifths, and asks to hear them again', async () => {
    const user = await openLeaps(at('fifths'));
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(on(START, 'fourths'));
    said(en['voice.pattern.most']);
    expect(button(en['voice.pattern.listenAgain'])).toHaveFocus();
  });
});

describe('the levels of Leaps', () => {
  it('start at fourths; fifths are offered after two successful days, and remembered', async () => {
    const user = openVoicePage(at('fourths', READY[0]!));
    tileNames('fourths');
    await user.click(tile());
    expect(offer()).not.toBeInTheDocument();
    await successfulRun(user, on(START, 'fourths'), on(START + 1, 'fourths'));
    expect(loadVoice().leaps.successDays).toEqual([READY[0], TODAY]);
    await user.click(button(en['voice.again']));
    expect(offer()).toBeInTheDocument();
    await user.click(button(t('voice.level.accept', { n: 2 })));
    expect(loadVoice().leaps).toEqual({ current: 'fifths', successDays: [], stayedOn: null });
    expect(picture('fifths')).toBeInTheDocument();
    // Done today, the tile says so instead of the level.
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveAccessibleName(`${TITLE} ${en['voice.today.done']}`);
  });

  it('are put off with "Stay here", and have nothing after fifths', async () => {
    const user = await openLeaps(at('fourths', ...READY));
    await user.click(button(en['exercise.suggestionDismiss']));
    expect(offer()).not.toBeInTheDocument();
    expect(loadVoice().leaps).toEqual({ current: 'fourths', successDays: [], stayedOn: READY[1] });
    await user.click(button(levelName('fourths')));
    await user.click(option('fifths'));
    await successfulRun(user, on(START, 'fifths'), on(START + 1, 'fifths'));
    expect(loadVoice().leaps).toEqual({ current: 'fifths', successDays: [], stayedOn: null });
  });

  it('are listed with their notes, by their interval and never as major', async () => {
    const user = await openLeaps();
    await user.click(button(levelName('fourths')));
    expect(option('fourths')).toHaveAccessibleName(`${levelName('fourths')} 1, 4, 2, 5`);
    expect(option('fourths')).toHaveAttribute('aria-current', 'true');
    expect(option('fifths')).toHaveAccessibleName(`${levelName('fifths')} 1, 5, 2, 6`);
    expect(within(dialog(TITLE)).queryByText(new RegExp(en['functional.mode.major']))).not.toBeInTheDocument();
  });

  it('keep fifths out of a range they do not fit, and sing fourths for a saved one without changing it', async () => {
    const saved = at('fifths', ...READY);
    const user = openVoicePage(saved, { measuredRange: wide(8) });
    tileNames('fourths');
    await user.click(tile());
    await user.click(button(levelName('fourths')));
    expect(option('fifths')).toBeDisabled();
    expect(option('fifths')).toHaveTextContent(en['voice.level.tooWide']);
    await user.click(option('fourths'));
    await user.click(button(en['start.begin']));
    expect([Math.min(...played()), Math.max(...played())]).toEqual([51, 58]);
    expect(loadVoice().leaps).toEqual(saved.leaps);
  });

  it('offer fifths only with room around them', async () => {
    await openLeaps(at('fourths', ...READY), wide(10));
    expect(offer()).not.toBeInTheDocument();
    expect(button(en['start.begin'])).toBeInTheDocument();
  });

  it('do not touch the level of Arpeggios', async () => {
    const arpeggio: VoiceData['arpeggio'] = { current: 'minorFirst', successDays: READY, stayedOn: null };
    const user = await openLeaps({ arpeggio, ...at('fourths', ...READY) });
    await user.click(button(t('voice.level.accept', { n: 2 })));
    expect(loadVoice()).toMatchObject({ arpeggio, leaps: { current: 'fifths' } });
  });

  it.each(LANGUAGES)('are named in %s', async (language) => {
    const tl = createT(language);
    seedSettings({ voices: ['T'], voiceSet: true, language });
    seedVoice({ rangeAnswered: true, ...at('fourths', ...READY) });
    const { user } = renderApp();
    await screen.findByRole('tab', { name: tl('pager.voice') });
    swipeTo(1, tl('pager.train'));
    const name = `${tl('voice.leaps.title')} ${tl('voice.level.tile', { name: tl('voice.leaps.fourths'), n: 1 })}`;
    await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name }));
    expect(screen.getByRole('img', { name: tl('voice.leaps.notes', { degrees: DEGREES.fourths, note: spokenNote(START, language) }) })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: tl('voice.leaps.offer') })).toBeInTheDocument();
  });
});
