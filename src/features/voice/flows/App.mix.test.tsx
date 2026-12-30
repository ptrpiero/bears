import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { spokenNoteName as spokenNote } from '../../../core/i18n/format';
import { createT, LANGUAGES } from '../../../core/i18n/translations';
import { degreeAccidental } from '../../../core/music/logic/degrees';
import { writeDegree } from '../../../core/music/logic/notation';
import { VOICE_RANGES, type NoteRange } from '../../../core/music/logic/voices';
import { END_SILENCE_MS } from '../../../core/singing/logic/attempt';
import { midiToFrequency } from '../../../shared/audio/midi';
import { homePage, renderApp, swipeTo } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedSettings, seedVoice } from '../../../test/seed';
import { button, land, noButton, openVoicePage, said, toMyTurn, type User } from '../../../test/voice';
import { ARPEGGIOS, type Arpeggio } from '../logic/arpeggio';
import { LEAPS } from '../logic/leaps';
import { patternNotes, patternRoot, type Pattern } from '../logic/pattern';

const NOTE_MS = 400;
const { major, minor, majorFirst, minorFirst, majorSecond, minorSecond } = ARPEGGIOS;
/** The order `inOrder` gives. */
const ALL = [major, minor, majorFirst, minorFirst, majorSecond, minorSecond];
/** Semitones from the lowest note to the highest of the widest arpeggios: it sets the start note of a run that has them all. */
const WIDEST = 9;
/** How the degrees of each are said, in that order. */
const SAID = [
  '1, 3, 5, 3, 1', '1, flat 3, 5, flat 3, 1',
  '3, 5, high 1, 5, 3', 'flat 3, 5, high 1, 5, flat 3',
  '5, high 1, high 3, high 1, 5', '5, high 1, high flat 3, high 1, 5',
];
const START = patternRoot(VOICE_RANGES.T, major, 0);

/** The draws that leave the patterns in the order they are written. */
const inOrder = () => vi.spyOn(Math, 'random').mockReturnValue(0.99);
const wide = (semitones: number): NoteRange => ({ low: 50, high: 50 + semitones });
const tile = (title: string) => within(homePage(en['pager.voice'])).getByRole('button', { name: new RegExp(`^${title}`) });
const heading = (name: string) => screen.getByRole('heading', { name });
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
const notesOf = (pattern: Pattern, up = 0, range: NoteRange = VOICE_RANGES.T) => patternNotes(patternRoot(range, pattern, up), pattern);
/** What the title says while an arpeggio is heard and sung. */
const named = ({ mode, inversion }: Arpeggio) => (inversion ? en[`voice.arpeggio.${inversion}`] : en[`functional.mode.${mode}`]);

async function open(title: string, measuredRange: NoteRange | null = null): Promise<User> {
  const user = openVoicePage({}, { measuredRange });
  await user.click(tile(title));
  return user;
}
const openArpeggios = (range?: NoteRange) => open(en['voice.arpeggio.title'], range);
const openLeaps = (range?: NoteRange) => open(en['voice.leaps.title'], range);
function sing(notes: readonly number[]): void {
  for (const midi of notes) mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS);
}
const landOn = (user: User, name: string, notes: readonly number[]) => land(user, name, () => sing(notes), en['voice.pattern.landed']);
/** Skips to the turn `n`, from 1, and waits for the player's part. */
async function skipTo(user: User, n: number): Promise<void> {
  await user.click(button(en['start.begin']));
  for (let turn = 1; turn < n; turn++) await user.click(button(en['sing.skip']));
  await toMyTurn();
}

describe('Arpeggios mixed', () => {
  it('sings another one at each turn, named from Start on, and the other three after Higher', async () => {
    inOrder();
    const user = await openArpeggios();
    expect(heading(en['voice.arpeggio.title'])).toHaveFocus();
    for (const [i, pattern] of ALL.entries()) {
      const notes = patternNotes(patternRoot(VOICE_RANGES.T, pattern, i, WIDEST), pattern);
      await landOn(user, i === 0 ? en['start.begin'] : i === 3 ? en['voice.pattern.higher'] : en['exercise.next'], notes);
      expect(played()).toEqual(notes);
      expect(heading(named(pattern))).toBeInTheDocument();
      expect(screen.getByRole('img', { name: new RegExp(`${SAID[i]} `) })).toBeInTheDocument();
    }
  });

  it('takes another order with other draws, and draws again for Again', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const user = await openArpeggios();
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(notesOf(minor));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['sing.skip']));
    random.mockReturnValue(0.99);
    await user.click(button(en['voice.again']));
    await user.click(button(en['start.begin']));
    expect(played()).toEqual(notesOf(major));
  });

  it('keeps the arpeggio of the turn on Try again', async () => {
    inOrder();
    const user = await openArpeggios();
    await skipTo(user, 2);
    sing(notesOf(major));
    said(t('voice.pattern.downAt', { n: 2, total: 5 }));
    await landOn(user, en['sing.retry'], notesOf(minor));
  });

  it('has no level to choose or be offered', async () => {
    const user = openVoicePage();
    expect(tile(en['voice.arpeggio.title'])).toHaveAccessibleName(`${en['voice.arpeggio.title']} ${en['voice.arpeggio.tile']}`);
    await user.click(tile(en['voice.arpeggio.title']));
    expect(button(en['start.begin'])).toBeInTheDocument();
    noButton(en['exercise.suggestionDismiss']);
    expect(screen.getAllByRole('button').filter((b) => b.getAttribute('aria-haspopup') === 'dialog')).toEqual([]);
  });

  it('leaves the wide ones out of a narrow range', async () => {
    inOrder();
    const user = await openArpeggios(wide(7));
    await user.click(button(en['start.begin']));
    for (const pattern of [major, minor, major]) {
      expect(played()).toEqual(notesOf(pattern, 0, wide(7)));
      await user.click(button(en['sing.skip']));
    }
  });

  it('starts every one at the same height in a narrow range, the widest one setting it', async () => {
    inOrder();
    const range = wide(10);
    const user = await openArpeggios(range);
    await user.click(button(en['start.begin']));
    const lowest: number[] = [];
    for (let turn = 1; turn <= 3; turn++) {
      lowest.push(Math.min(...played()));
      if (turn < 3) await user.click(button(en['sing.skip']));
    }
    expect(lowest).toEqual([51, 51, 51]);
  });

  it('does not offer to go higher when the next one has no room to', async () => {
    inOrder();
    const range = wide(17);
    const user = await openArpeggios(range);
    await landOn(user, en['start.begin'], notesOf(major, 0, range));
    await landOn(user, en['exercise.next'], notesOf(minor, 1, range));
    await landOn(user, en['exercise.next'], notesOf(majorFirst, 2, range));
    // The first inversion alone could still climb, but not with the widest of the run.
    expect(screen.queryByText(en['voice.pattern.ask'])).not.toBeInTheDocument();
    expect(button(en['exercise.next'])).toBeInTheDocument();
  });

  it('says that the top note of an inversion goes an octave higher, and compares it', async () => {
    inOrder();
    const user = await openArpeggios();
    await skipTo(user, 3);
    const notes = notesOf(majorFirst);
    const [three, five, one] = notes as [number, number, number];
    sing([three, five, one - 12, five, three]);
    said(t('voice.pattern.octaveUpAt', { n: 3, total: 5 }));
    await user.click(button(en['sing.compareLabel']));
    expect(played().slice(5)).toEqual(notes);
    expect(Math.round(played()[2]!)).toBe(one - 12);
  });

  it.each(LANGUAGES)('writes and says the flat 3 of minor in %s', async (language) => {
    inOrder();
    const tl = createT(language);
    seedSettings({ voices: ['T'], voiceSet: true, language });
    seedVoice({ rangeAnswered: true });
    const { user } = renderApp();
    await screen.findByRole('tab', { name: tl('pager.voice') });
    swipeTo(1, tl('pager.train'));
    await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name: `${tl('voice.arpeggio.title')} ${tl('voice.arpeggio.tile')}` }));
    await user.click(button(tl('start.begin')));
    await user.click(button(tl('sing.skip')));
    const flat = tl('functional.flat', { n: degreeAccidental('b3').number });
    const picture = screen.getByRole('img', { name: tl('voice.arpeggio.notes', { degrees: `1, ${flat}, 5, ${flat}, 1`, note: spokenNote(START, language) }) });
    expect(within(picture).getByText(writeDegree(language, 'b3'))).toBeInTheDocument();
  });

  it('names an altered lowest note, written and in words', async () => {
    await openArpeggios({ low: 47, high: 67 });
    const picture = screen.getByRole('img', { name: /E flat 3\.$/ });
    expect(within(picture).getByText('E♭3')).toBeInTheDocument();
  });

  it.each(LANGUAGES)('says which note is the high one in %s', async (language) => {
    inOrder();
    const tl = createT(language);
    seedSettings({ voices: ['T'], voiceSet: true, language });
    seedVoice({ rangeAnswered: true });
    const { user } = renderApp();
    await screen.findByRole('tab', { name: tl('pager.voice') });
    swipeTo(1, tl('pager.train'));
    await user.click(within(homePage(tl('pager.voice'))).getByRole('button', { name: `${tl('voice.arpeggio.title')} ${tl('voice.arpeggio.tile')}` }));
    await user.click(button(tl('start.begin')));
    await user.click(button(tl('sing.skip')));
    await user.click(button(tl('sing.skip')));
    const degrees = ['3', '5', tl('voice.highDegree', { degree: '1' }), '5', '3'].join(', ');
    expect(screen.getByRole('img', { name: tl('voice.arpeggio.notes', { degrees, note: spokenNote(START, language) }) })).toBeInTheDocument();
    expect(heading(tl('voice.arpeggio.first'))).toBeInTheDocument();
  });
});

describe('Leaps mixed', () => {
  it('takes turns between fourths and fifths, each named and explained', async () => {
    inOrder();
    const user = await openLeaps();
    await user.click(button(en['help.open']));
    expect(screen.getByText(en['voice.leaps.help.fourths'])).toBeInTheDocument();
    await landOn(user, en['start.begin'], notesOf(LEAPS.fourths));
    expect(heading(en['voice.leaps.fourths'])).toBeInTheDocument();
    await landOn(user, en['exercise.next'], notesOf(LEAPS.fifths, 1));
    expect(heading(en['voice.leaps.fifths'])).toBeInTheDocument();
    // The tap on Next closed the bubble.
    await user.click(button(en['help.open']));
    expect(screen.getByText(en['voice.leaps.help.fifths'])).toBeInTheDocument();
    await landOn(user, en['exercise.next'], notesOf(LEAPS.fourths, 2));
    expect(screen.getByRole('img', { name: `${t('voice.leaps.notes', { degrees: '1, 4, 2, 5, 1', note: spokenNoteName(START + 2) })} ${en['voice.hold.drawn']}` })).toBeInTheDocument();
  });

  it('sings only fourths in a range too narrow for fifths, and the tile says so', async () => {
    const range = wide(10);
    const user = openVoicePage({}, { measuredRange: range });
    expect(tile(en['voice.leaps.title'])).toHaveAccessibleName(`${en['voice.leaps.title']} ${en['voice.leaps.fourths']}`);
    await user.click(tile(en['voice.leaps.title']));
    await user.click(button(en['start.begin']));
    for (let turn = 1; turn <= 3; turn++) {
      expect(played()).toEqual(notesOf(LEAPS.fourths, 0, range));
      await user.click(button(en['sing.skip']));
    }
  });
});
