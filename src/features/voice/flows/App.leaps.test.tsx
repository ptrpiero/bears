import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { spokenNoteName as spokenNote } from '../../../core/i18n/format';
import { createT, LANGUAGES } from '../../../core/i18n/translations';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { button, land, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { TURNS } from '../logic/flow';
import { LEAPS } from '../logic/leaps';
import { startNote } from '../logic/notes';
import { patternNotes } from '../logic/pattern';
import { loadVoice } from '../storage';

const START = startNote(VOICE_RANGES.T, 0);
const NOTE_MS = 400;
const TITLE = en['voice.leaps.title'];

/** The draws that give fourths first (the order they are written), or fifths first. */
const draws = (first: keyof typeof LEAPS) => vi.spyOn(Math, 'random').mockReturnValue(first === 'fourths' ? 0.99 : 0);
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${TITLE}`) });
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const on = (root: number, interval: keyof typeof LEAPS) => patternNotes(root, LEAPS[interval]);

async function openLeaps(first: keyof typeof LEAPS = 'fourths'): Promise<User> {
  draws(first);
  const user = openVoicePage();
  await user.click(tile());
  return user;
}
function sing(notes: readonly number[]): void {
  for (const midi of notes) mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS);
}
const landOn = (user: User, name: string, notes: readonly number[]) => land(user, name, () => sing(notes), en['voice.pattern.landed']);

describe('Leaps', () => {
  it('are heard from the start note, sung, and a semitone higher after each landed turn', async () => {
    const user = await openLeaps();
    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
    expect(screen.getByText(en['voice.pattern.task'])).toBeInTheDocument();
    await landOn(user, en['start.begin'], on(START, 'fourths'));
    expect(played()).toEqual(on(START, 'fourths'));
    expect(screen.getByRole('img', { name: t('voice.leaps.progress', { n: 1, total: TURNS }) })).toBeInTheDocument();
    await landOn(user, en['exercise.next'], on(START + 1, 'fifths').map((midi) => midi - 12));
    expect(played()).toEqual(on(START + 1, 'fifths'));
    expect(screen.getByText(en['voice.octaveBelow'], { ignore: '.sr-only' })).toBeInTheDocument();
    await landOn(user, en['exercise.next'], on(START + 2, 'fourths'));
    expect(screen.getByText(en['voice.pattern.ask'])).toHaveFocus();
    await user.click(button(en['common.done']));
    expect(screen.getByText(t.plural('voice.leaps.done', TURNS))).toBeInTheDocument();
    expect(loadVoice()).toMatchObject({ practiceDays: [dayKey(TEST_NOW)], done: { leaps: dayKey(TEST_NOW) } });
    await user.click(button(en['common.done']));
    expect(tile()).toHaveFocus();
  });

  it('name a leap that falls short, and compare it between its neighbours', async () => {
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

  it('do not take fourths for fifths, and ask to hear them again', async () => {
    const user = await openLeaps('fifths');
    await user.click(button(en['start.begin']));
    await toMyTurn();
    sing(on(START, 'fourths'));
    said(en['voice.pattern.most']);
    expect(button(en['voice.pattern.listenAgain'])).toHaveFocus();
  });

  it.each(LANGUAGES)('are named in %s', async (language) => {
    draws('fourths');
    const tl = createT(language);
    seedSettings({ voices: ['T'], voiceSet: true, language });
    seedVoice({ rangeAnswered: true });
    const { user } = renderApp();
    await screen.findByRole('tab', { name: tl('pager.voice') });
    swipeTo(1, tl('pager.train'));
    const name = `${tl('voice.leaps.title')} ${tl('voice.leaps.tile')}`;
    await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name }));
    expect(screen.getByRole('img', { name: tl('voice.leaps.notes', { degrees: LEAPS.fourths.degrees.join(', '), note: spokenNote(START, language) }) })).toBeInTheDocument();
    await user.click(button(tl('start.begin')));
    expect(screen.getByRole('heading', { name: tl('voice.leaps.fourths') })).toBeInTheDocument();
  });
});
