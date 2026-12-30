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
import { en, escapeRegExp, spokenDegree, spokenNoteName, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { button, land, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS, type ArpeggioLevel, type Growth, type VoiceData } from '../logic/data';
import { startNote } from '../logic/notes';
import { patternNotes, patternRoot } from '../logic/pattern';
import { loadVoice } from '../storage';

const TODAY = dayKey(TEST_NOW);
const START = startNote(VOICE_RANGES.T, 0);
const NOTE_MS = 400;
const NEW = ARPEGGIO_LEVELS.slice(2) as Exclude<ArpeggioLevel, 'major' | 'minor'>[];
/** What the degrees of each level are called, as they are sung. */
const DEGREES: Readonly<Record<(typeof NEW)[number], string>> = {
  majorFirst: '3, 5, high 1, 5, 3', minorFirst: 'flat 3, 5, high 1, 5, flat 3',
  majorSecond: '5, high 1, high 3, high 1, 5', minorSecond: '5, high 1, high flat 3, high 1, 5',
};

const number = (level: ArpeggioLevel) => ARPEGGIO_LEVELS.indexOf(level) + 1;
const modeOf = (level: ArpeggioLevel) => en[`functional.mode.${ARPEGGIOS[level].mode}`];
const levelName = (level: ArpeggioLevel) => t('voice.level.name', { n: number(level), name: modeOf(level) });
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${en['voice.arpeggio.title']}`) });
const tileNames = (level: ArpeggioLevel) => expect(tile()).toHaveAccessibleName(`${en['voice.arpeggio.title']} ${t('voice.level.tile', { name: modeOf(level), n: number(level) })}`);
const option = (level: ArpeggioLevel) => within(dialog(en['voice.arpeggio.title'])).getByRole('button', { name: new RegExp(`^${escapeRegExp(levelName(level))}`) });
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const notesOf = (level: ArpeggioLevel, up = 0, range: NoteRange = VOICE_RANGES.T) => patternNotes(patternRoot(range, ARPEGGIOS[level], up), ARPEGGIOS[level]);
const at = (current: ArpeggioLevel, ...successDays: string[]): Pick<VoiceData, 'arpeggio'> => ({ arpeggio: { current, successDays, stayedOn: null } });
/** Two days that make an offer. */
const READY = ['2026-06-10', '2026-06-12'];
const wide = (semitones: number): NoteRange => ({ low: 50, high: 50 + semitones });

async function openArpeggios(data: Partial<VoiceData> = {}, measuredRange: NoteRange | null = null): Promise<User> {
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
async function successfulRun(user: User, notes: readonly (readonly number[])[]): Promise<void> {
  await landOn(user, en['start.begin'], notes[0]!);
  await landOn(user, en['exercise.next'], notes[1]!);
  await user.click(button(en['exercise.next']));
  await user.click(button(en['sing.skip']));
  expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
}

describe('the inversions of Arpeggios', () => {
  it.each(NEW)('%s is offered in its own words after the level before it, played from the start note and sung a semitone higher each time', async (level) => {
    const user = await openArpeggios(at(ARPEGGIO_LEVELS[number(level) - 2]!, ...READY));
    expect(screen.getByRole('group', { name: en[`voice.arpeggio.offer.${level}`] })).toBeInTheDocument();
    await user.click(button(t('voice.level.accept', { n: number(level) })));
    expect(button(levelName(level))).toBeInTheDocument();
    expect(loadVoice().arpeggio).toEqual({ current: level, successDays: [], stayedOn: null });

    const picture = screen.getByRole('img', { name: t('voice.arpeggio.notes', { degrees: DEGREES[level], note: spokenNoteName(START) }) });
    expect(picture).toBeInTheDocument();
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(notesOf(level));
    expect(Math.min(...played())).toBe(START);
    await user.click(button(en['sing.skip']));
    await toMyTurn();
    sing(notesOf(level).map((midi) => midi - 12));
    said(en['voice.pattern.landed']);
    expect(screen.getByText(en['voice.octaveBelow'], { ignore: '.sr-only' })).toBeInTheDocument();
    await user.click(button(en['exercise.next']));
    expect(played()).toEqual(notesOf(level, 1));
  });

  it('says that the top note goes an octave higher when it is sung under the others, and compares it', async () => {
    const user = await openArpeggios(at('majorFirst'));
    await user.click(button(en['start.begin']));
    await toMyTurn();
    const [three, five, one] = notesOf('majorFirst') as [number, number, number];
    sing([three, five, one - 12, five, three]);
    said(t('voice.pattern.octaveUpAt', { n: 3, total: 5 }));
    expect(screen.getByText(en['voice.pattern.octaveUp'])).toBeInTheDocument();
    await user.click(button(en['sing.compareLabel']));
    expect(played().slice(5)).toEqual(notesOf('majorFirst'));
    expect(Math.round(played()[2]!)).toBe(one - 12);
  });

  it('are listed with their inversion and their notes, and chosen in the sheet', async () => {
    const user = await openArpeggios();
    await user.click(button(levelName('major')));
    for (const [level, notes] of [['majorFirst', ['3', '5', 'high 1']], ['minorSecond', ['5', 'high 1', `high ${spokenDegree('b3')}`]]] as const) {
      expect(option(level)).toHaveAccessibleName(`${levelName(level)} ${en[`voice.arpeggio.${ARPEGGIOS[level].inversion!}`]} ${notes.join(', ')}`);
    }
    await user.click(option('minorSecond'));
    expect(button(levelName('minorSecond'))).toBeInTheDocument();
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(notesOf('minorSecond'));
    await user.click(button(en['app.homeLabel']));
    tileNames('minorSecond');
  });

  it('offers nothing after the last level, and counts nothing there', async () => {
    const user = await openArpeggios(at('minorSecond', ...READY));
    expect(button(en['start.begin'])).toBeInTheDocument();
    await successfulRun(user, [notesOf('minorSecond'), notesOf('minorSecond', 1)]);
    expect(loadVoice().arpeggio.successDays).toEqual(READY);
  });

  it.each(LANGUAGES)('say which note is the high one in %s', async (language) => {
    const tl = createT(language);
    seedSettings({ voices: ['T'], voiceSet: true, language });
    seedVoice({ rangeAnswered: true, ...at('majorFirst') });
    const { user } = renderApp();
    await screen.findByRole('tab', { name: tl('pager.voice') });
    swipeTo(1, tl('pager.train'));
    await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name: new RegExp(`^${tl('voice.arpeggio.title')}`) }));
    const degrees = ['3', '5', tl('voice.level.high', { degree: '1' }), '5', '3'].join(', ');
    expect(screen.getByRole('img', { name: tl('voice.arpeggio.notes', { degrees, note: spokenNote(START, language) }) })).toBeInTheDocument();
  });
});

describe('a range too narrow for some levels', () => {
  it('gives the reason in the sheet, and they cannot be chosen', async () => {
    const user = await openArpeggios({}, wide(8));
    await user.click(button(levelName('major')));
    const open = ARPEGGIO_LEVELS.filter((level) => !option(level).hasAttribute('disabled'));
    expect(open).toEqual(['major', 'minor', 'majorFirst', 'minorSecond']);
    for (const level of ARPEGGIO_LEVELS) {
      const why = expect(option(level));
      if (open.includes(level)) why.not.toHaveTextContent(en['voice.level.tooWide']);
      else why.toHaveTextContent(en['voice.level.tooWide']);
    }
    await user.click(option('minorFirst'));
    expect(dialog(en['voice.arpeggio.title'])).toBeInTheDocument();
    expect(loadVoice().arpeggio.current).toBe('major');
  });

  it('offers the next one with room around it, passing over the others, and sings it inside the range', async () => {
    const user = await openArpeggios(at('majorFirst', ...READY), wide(10));
    await user.click(button(t('voice.level.accept', { n: number('minorSecond') })));
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(notesOf('minorSecond', 0, wide(10)));
    expect([Math.min(...played()), Math.max(...played())]).toEqual([51, 59]);
  });

  it('does not offer one that would reach the end of the range, though it can be chosen', async () => {
    const user = await openArpeggios(at('majorFirst', ...READY), wide(8));
    expect(button(en['start.begin'])).toBeInTheDocument();
    await user.click(button(levelName('majorFirst')));
    await user.click(option('minorSecond'));
    expect(loadVoice().arpeggio.current).toBe('minorSecond');
  });

  it('offers nothing after the last that fits, and counts nothing there', async () => {
    const user = await openArpeggios(at('minor', ...READY), wide(7));
    const notes = notesOf('minor', 0, wide(7));
    await successfulRun(user, [notes, notes]);
    expect(loadVoice().arpeggio).toEqual({ current: 'minor', successDays: READY, stayedOn: null });
    await user.click(button(en['voice.again']));
    expect(button(en['start.begin'])).toBeInTheDocument();
  });

  describe('for the saved one', () => {
    const saved: Growth<ArpeggioLevel> = { current: 'majorSecond', successDays: READY, stayedOn: null };

    it('takes the highest lower one that fits, which counts for nothing, and keeps the saved one', async () => {
      const user = openVoicePage({ arpeggio: saved }, { measuredRange: wide(8) });
      tileNames('majorFirst');
      await user.click(tile());
      expect(button(en['start.begin'])).toBeInTheDocument();
      const notes = notesOf('majorFirst', 0, wide(8));
      await successfulRun(user, [notes, notes]);
      expect(loadVoice()).toMatchObject({ arpeggio: saved, practiceDays: [TODAY] });
      await user.click(button(en['voice.again']));
      expect(button(levelName('majorFirst'))).toBeInTheDocument();
      // The one in use, tapped, is no new choice.
      await user.click(button(levelName('majorFirst')));
      expect(option('majorFirst')).toHaveAttribute('aria-current', 'true');
      await user.click(option('majorFirst'));
      expect(loadVoice().arpeggio).toEqual(saved);
    });

    it('is there again as soon as the range is wide enough', async () => {
      const user = openVoicePage({ arpeggio: saved }, { measuredRange: wide(7) });
      tileNames('minor');
      await user.click(within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${escapeRegExp(en['voice.range'].split('{')[0]!)}`) }));
      await user.click(screen.getByRole('radio', { name: new RegExp(`^${escapeRegExp(en['voice.T.name'])}`) }));
      await user.click(button(en['onboarding.next']));
      tileNames('majorSecond');
      await user.click(tile());
      expect(screen.getByRole('group', { name: en['voice.arpeggio.offer.minorSecond'] })).toBeInTheDocument();
      expect(loadVoice().arpeggio).toEqual(saved);
    });

    it('gives way to another chosen by hand', async () => {
      const user = await openArpeggios({ arpeggio: saved }, wide(8));
      await user.click(button(levelName('majorFirst')));
      await user.click(option('minor'));
      expect(loadVoice().arpeggio).toEqual({ current: 'minor', successDays: [], stayedOn: null });
    });
  });
});
