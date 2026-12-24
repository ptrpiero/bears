import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { spokenNoteName as spokenNote } from '../../../core/i18n/format';
import { createT, LANGUAGES, type Language } from '../../../core/i18n/translations';
import { degreeAccidental } from '../../../core/music/logic/degrees';
import { writeDegree } from '../../../core/music/logic/notation';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { dialog, homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { emptyVoiceData, type ArpeggioLevel, type VoiceData } from '../logic/data';
import { BREATHE_MS } from '../logic/flow';
import { arpeggioRoot } from '../logic/notes';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const TODAY = dayKey(TEST_NOW);
const START = arpeggioRoot(VOICE_RANGES.T, 0);
const NOTE_MS = 400;
/** Semitones over the 1, as a musician counts them. */
const MAJOR = [0, 4, 7, 4, 0];
const MINOR = [0, 3, 7, 3, 0];

const button = (name: string) => screen.getByRole('button', { name });
const title = () => screen.getByRole('heading', { name: en['voice.arpeggio.title'] });
const tile = () => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${en['voice.arpeggio.title']}`) });
const level = (n: 1 | 2) => t('voice.arpeggio.level', { n, mode: en[n === 1 ? 'functional.mode.major' : 'functional.mode.minor'] });
const chip = (n: 1 | 2) => button(level(n));
const offer = () => screen.queryByRole('group', { name: en['voice.arpeggio.offerMinor'] });
const said = (text: string) => expect(screen.getAllByRole('status').at(-1)!).toHaveTextContent(text);
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const on = (root: number, pattern: readonly number[]) => pattern.map((above) => root + above);
const arpeggio = (at: ArpeggioLevel, ...successDays: string[]): Pick<VoiceData, 'arpeggio'> => ({ arpeggio: { level: at, successDays, stayedOn: null } });

/** Arpeggios of a tenor who answered the range question, on Ready. */
async function openArpeggios(data: Partial<VoiceData> = {}, settings: Partial<Settings> = {}): Promise<User> {
  seedSettings({ voices: ['T'], voiceSet: true, ...settings });
  seedVoice({ ...emptyVoiceData(), rangeAnswered: true, ...data });
  const { user } = renderApp();
  const language = settings.language as Language | undefined;
  const tl = createT(language ?? 'en');
  await screen.findByRole('tab', { name: tl('pager.voice') });
  swipeTo(1, tl('pager.train'));
  await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name: new RegExp(`^${tl('voice.arpeggio.title')}`) }));
  return user;
}
/** Sings `pattern` on `root`, from the tap on `name` to the result. */
async function sing(user: User, name: string, root: number, pattern: readonly number[]): Promise<void> {
  await user.click(button(name));
  await act(async () => undefined);
  mic.hold(null, 2 * FRAME_MS + BREATHE_MS);
  for (const midi of on(root, pattern)) mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS);
}
async function land(user: User, name: string, root: number, pattern: readonly number[]): Promise<void> {
  await sing(user, name, root, pattern);
  said(en['voice.arpeggio.landed']);
}
const finished = () => expect(screen.getByRole('heading', { name: en['voice.finished'] })).toBeInTheDocument();
/** Two turns landed and one skipped, up to the ending. */
async function successfulRun(user: User, pattern: readonly number[]): Promise<void> {
  await land(user, en['start.begin'], START, pattern);
  await land(user, en['exercise.next'], START + 1, pattern);
  await user.click(button(en['exercise.next']));
  await user.click(button(en['sing.skip']));
  finished();
}

describe('minor, the second level of Arpeggios', () => {
  it('is offered on Ready after the second successful day, alone and before any sound', async () => {
    const user = await openArpeggios(arpeggio('major', '2026-06-10'));
    expect(offer()).not.toBeInTheDocument();
    await successfulRun(user, MAJOR);
    engine.playSchedule.mockClear();
    await user.click(button(en['voice.again']));
    expect(offer()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en['start.begin'] })).not.toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(engine.playSchedule).not.toHaveBeenCalled();
    expect(mic.listening.size).toBe(0);
  });

  it('is not offered after a single day, whatever the runs, nor counted with one landed turn', async () => {
    const user = await openArpeggios();
    await land(user, en['start.begin'], START, MAJOR);
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    expect(loadVoice().arpeggio.successDays).toEqual([]);
    for (let run = 0; run < 2; run++) {
      await user.click(button(en['voice.again']));
      expect(offer()).not.toBeInTheDocument();
      await successfulRun(user, MAJOR);
    }
    expect(loadVoice().arpeggio.successDays).toEqual([TODAY]);
  });

  it('counts the three turns after Higher as a run of their own', async () => {
    const user = await openArpeggios();
    // Only the third of the first three lands, then the first of the next: never two in one run.
    await user.click(button(en['start.begin']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    await act(async () => undefined);
    mic.hold(null, 2 * FRAME_MS + BREATHE_MS);
    for (const midi of on(START, MAJOR)) mic.hold(midiToFrequency(midi), NOTE_MS);
    mic.hold(null, END_SILENCE_MS);
    said(en['voice.arpeggio.landed']);
    await land(user, en['voice.arpeggio.higher'], START + 1, MAJOR);
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    finished();
    expect(loadVoice().arpeggio.successDays).toEqual([]);
  });

  it('is taken: it is remembered, played and landed, and the tile names it', async () => {
    const user = await openArpeggios(arpeggio('major', '2026-06-10', '2026-06-12'));
    await user.click(button(en['voice.arpeggio.tryMinor']));
    expect(offer()).not.toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(chip(2)).toBeInTheDocument();
    expect(loadVoice().arpeggio).toEqual({ level: 'minor', successDays: [], stayedOn: null });
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(on(START, MINOR));
    await user.click(button(en['app.homeLabel']));
    expect(tile()).toHaveAccessibleName(`${en['voice.arpeggio.title']} ${t('voice.arpeggio.tile', { mode: en['functional.mode.minor'], n: 2 })}`);
  });

  it('is put off with "Stay here" until two more successful days', async () => {
    const user = await openArpeggios(arpeggio('major', '2026-06-10', TODAY));
    await user.click(button(en['exercise.suggestionDismiss']));
    expect(offer()).not.toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(chip(1)).toBeInTheDocument();
    await successfulRun(user, MAJOR);
    // Today was already counted.
    expect(loadVoice().arpeggio).toEqual({ level: 'major', successDays: [], stayedOn: TODAY });
    await user.click(button(en['voice.again']));
    expect(offer()).not.toBeInTheDocument();
  });

  it('is judged on its own 3: landed, and high with the major one; nothing is offered after it', async () => {
    const user = await openArpeggios(arpeggio('minor'));
    await sing(user, en['start.begin'], START, [0, 4, 7, 3, 0]);
    said(t('voice.arpeggio.highAt', { n: 2, total: 5 }));
    await land(user, en['sing.retry'], START, MINOR);
    await land(user, en['exercise.next'], START + 1, MINOR);
    await user.click(button(en['exercise.next']));
    await user.click(button(en['sing.skip']));
    finished();
    expect(loadVoice().arpeggio).toEqual({ level: 'minor', successDays: [], stayedOn: null });
    await user.click(button(en['voice.again']));
    expect(button(en['start.begin'])).toBeInTheDocument();
  });

  it.each(LANGUAGES)('is written and said with its flat 3 in %s', async (language) => {
    const tl = createT(language);
    await openArpeggios(arpeggio('minor'), { language });
    const { number } = degreeAccidental('b3');
    const flat = tl('functional.flat', { n: number });
    const picture = screen.getByRole('img', { name: tl('voice.arpeggio.notes', { degrees: `1, ${flat}, 5, ${flat}, 1`, note: spokenNote(START, language) }) });
    expect(within(picture).getByText(language === 'it' ? '♭III' : '♭3')).toBeInTheDocument();
    expect(writeDegree(language, 'b3')).toBe(language === 'it' ? '♭III' : '♭3');
  });

  it.each([['sharp', 'D♯3', 'D sharp 3'], ['flat', 'E♭3', 'E flat 3']] as const)('names its lowest note spelled %s', async (accidentals, visible, spoken) => {
    await openArpeggios(arpeggio('minor'), { accidentals, measuredRange: { low: 47, high: 67 } });
    const picture = screen.getByRole('img', { name: new RegExp(`${spoken}\\.$`) });
    expect(within(picture).getByText(visible)).toBeInTheDocument();
  });
});

describe('the levels sheet', () => {
  const sheet = () => within(dialog(en['voice.arpeggio.title']));
  const option = (n: 1 | 2) => sheet().getByRole('button', { name: `${level(n)} 1, ${n === 1 ? '3' : t('functional.flat', { n: 3 })}, 5` });

  it('offers both levels, applies the choice at once and remembers it', async () => {
    const user = await openArpeggios(arpeggio('major', '2026-06-10'));
    await user.click(chip(1));
    expect(option(1)).toHaveAttribute('aria-current', 'true');
    expect(option(2)).not.toHaveAttribute('aria-current');
    await user.click(option(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(chip(2)).toBeInTheDocument();
    expect(loadVoice().arpeggio).toEqual({ level: 'minor', successDays: [], stayedOn: null });
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(on(START, MINOR));
  });

  it('goes back to major too, and keeps the count when nothing changes', async () => {
    const user = await openArpeggios(arpeggio('minor'));
    await user.click(chip(2));
    await user.click(option(1));
    expect(loadVoice().arpeggio.level).toBe('major');
    await successfulRun(user, MAJOR);
    await user.click(button(en['voice.again']));
    await user.click(chip(1));
    await user.click(option(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(loadVoice().arpeggio.successDays).toEqual([TODAY]);
  });

  it('answers the offer as well', async () => {
    const user = await openArpeggios(arpeggio('major', '2026-06-10', '2026-06-12'));
    await user.click(chip(1));
    await user.click(option(1));
    expect(offer()).toBeInTheDocument();
    await user.click(chip(1));
    await user.click(option(2));
    expect(offer()).not.toBeInTheDocument();
    expect(button(en['start.begin'])).toBeInTheDocument();
  });
});
