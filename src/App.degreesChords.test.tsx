import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { dayKey } from './logic/days';
import type { Settings } from './logic/settings';
import { degreesStart, dialog, headerButton, homePage, renderApp, swipeTo } from './test/app';
import { engine } from './test/audio';
import { CHORD_LEVELS, CHORD_PATHS, chordQuality, COMPARE_GUARD_MS, loadFunctional, romanNumeral } from './test/functional';
import { fc, fq, functionalQuestions, scheduledNotes as notes } from './test/functionalQuestions';
import { en, escapeRegExp, t } from './test/i18n';
import { mic } from './test/mic';
import { seedFeatures, seedFunctional, seedSettings, TEST_NOW } from './test/seed';

type Mode = 'major' | 'minor';
type Root = Parameters<typeof romanNumeral>[1];

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const next = () => button(new RegExp(en['exercise.next']));
const degreesPage = () => homePage(en['pager.degrees']);
const visible = (text: string | RegExp) => screen.getByText(text, { selector: ':not([aria-live])' });
const lastSchedule = () => engine.playSchedule.mock.calls.at(-1);
/** How a chord is said: "chord 2, minor" (`spoken`) or "Chord 2, minor" (the key's name). */
const said = (mode: Mode, root: Root, key = false) => {
  const n = root.startsWith('b') ? t('functional.flat', { n: root.slice(1) }) : root;
  return t(key ? 'functional.chord.name' : 'functional.chord.spoken', { n, quality: t(`functional.chord.${chordQuality(mode, root)}`) });
};
const chordGroup = () => screen.getByRole('group', { name: new RegExp(`^(${en['functional.chord.group']}|${en['functional.chord.compare']})$`) });
const chordKey = (mode: Mode, root: Root) => within(chordGroup()).getByRole('button', { name: new RegExp(`^${escapeRegExp(said(mode, root, true))}`) });
const typeChip = (name: string) => within(degreesPage()).getByRole('button', { name });

async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  swipeTo(3);
  await user.click(degreesStart());
  return user;
}

describe('Degrees chord functions (#143)', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings({ timbre: 'sine', noteDuration: 0.8, volume: 0.6 });
    seedFeatures({ degrees: true });
  });

  it('picks a chord level in the melody chip, hiding the level chip, and goes back to single degrees', async () => {
    seedFunctional({ level: 3, melody: 2 });
    const { user } = renderApp();
    swipeTo(3);
    await user.click(typeChip(t('functional.melody.n', { n: 2 })));
    const sheet = within(dialog(en['functional.melody.title']));
    // Roman numerals on screen, the roots as degrees for screen readers; one word for C4 and C5.
    const c5 = sheet.getByRole('radio', { name: new RegExp(`^${escapeRegExp(t('functional.chords.n', { n: 5 }))}`) });
    expect(c5).toHaveAccessibleName(
      `${t('functional.chords.n', { n: 5 })} , ${t('functional.levelHint', { degrees: `1, 2, 4, 5, ${t('functional.flat', { n: 6 })}, ${t('functional.flat', { n: 7 })}`, word: en['functional.mode.minor'] })}`,
    );
    expect(sheet.getByText(t('functional.levelHint', { degrees: 'i ii° iv V ♭VI ♭VII', word: en['functional.mode.minor'] }))).toBeInTheDocument();
    expect(sheet.getByText(t('functional.levelHint', { degrees: 'I ii iii IV V vi vii°', word: en['functional.chords.inversions'] }))).toBeInTheDocument();
    await user.click(sheet.getByRole('radio', { name: new RegExp(`^${escapeRegExp(t('functional.chords.n', { n: 2 }))}`) }));

    expect(typeChip(t('functional.chords.n', { n: 2 }))).toBeInTheDocument();
    expect(within(degreesPage()).queryByRole('button', { name: t('level.n', { n: 3 }) })).toBeNull();
    expect(loadFunctional()).toMatchObject({ chord: 2, level: 3 });
    expect(loadFunctional()).not.toHaveProperty('melody');

    // Sing has no chords: the level chip is back.
    await user.click(within(degreesPage()).getByRole('button', { name: en['practice.sing'] }));
    expect(within(degreesPage()).getByRole('button', { name: t('level.n', { n: 3 }) })).toBeInTheDocument();
    await user.click(within(degreesPage()).getByRole('button', { name: en['practice.choose'] }));

    await user.click(typeChip(t('functional.chords.n', { n: 2 })));
    await user.click(within(dialog(en['functional.melody.title'])).getByRole('radio', { name: t.plural('functional.melody.notes', 1, { n: 1 }) }));
    expect(loadFunctional()).not.toHaveProperty('chord');
    expect(within(degreesPage()).getByRole('button', { name: t('level.n', { n: 3 }) })).toBeInTheDocument();
  });

  describe('a chord round', () => {
    beforeEach(() => {
      seedFunctional({ level: 3, chord: 2 });
    });

    it('asks a chord of the chord level: the cadence then the chord, a Chord button, Roman numeral keys named per chord', async () => {
      const question = fc('2');
      functionalQuestions.push(question);
      await startDegrees();
      expect(functionalQuestions.chordCalls.at(-1)).toMatchObject({ chordLevel: 2, previous: null });
      expect(screen.getByRole('heading', { name: en['functional.chord.question'] })).toBeInTheDocument();
      expect(visible(t('functional.chords.n', { n: 2 }))).toBeInTheDocument();
      expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
      await waitFor(() => expect(button(new RegExp(`^${en['functional.chord']}( \\(|$)`))).toHaveFocus());
      const keys = within(chordGroup()).getAllByRole('button');
      expect(keys.map((k) => k.textContent)).toEqual(CHORD_LEVELS[2].roots.map((r) => romanNumeral('major', r)));
      expect(keys.map((k) => k.getAttribute('aria-label'))).toEqual(CHORD_LEVELS[2].roots.map((r) => said('major', r, true)));
      expect(keys[1]).toHaveAccessibleName(t('functional.chord.name', { n: '2', quality: en['functional.chord.minor'] }));
    });

    it('records a wrong answer as kind chord at the chord level, names both chords, and plays the continuation with its keys lit', async () => {
      const question = fc('2');
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(chordKey('major', '4'));

      const live = visible(t('functional.was', { degree: 'ii' })).closest('[aria-live]') as HTMLElement;
      expect(live).toHaveTextContent(t('functional.was', { degree: said('major', '2') }));
      expect(live).toHaveTextContent(t('functional.chosen', { degree: said('major', '4') }));
      expect(visible(t('functional.chosen', { degree: 'IV' }))).toBeInTheDocument();
      expect(chordKey('major', '2')).toHaveAccessibleName(said('major', '2', true) + en['answers.correctSuffix']);
      expect(chordGroup()).toHaveAccessibleName(en['functional.chord.compare']);
      expect(next()).toHaveFocus();

      const data = loadFunctional();
      expect(data.recent.map(({ kind, asked, answered, level, position }) => ({ kind, asked, answered, level, position }))).toEqual([
        { kind: 'chord', asked: '2', answered: '4', level: 2, position: undefined },
      ]);
      expect(data.history[dayKey(TEST_NOW)]?.major?.chord).toEqual({ '2': { right: 0, total: 1 } });
      expect(data).not.toHaveProperty('adaptive');

      // autoPlay: ii – V – I, each chord's key lit in turn.
      expect(lastSchedule()?.[0]).toEqual(notes.resolution(question, settings));
      await waitFor(() => expect(within(chordGroup()).queryAllByRole('button', { current: true })).toEqual([chordKey('major', '2')]));
      const path = CHORD_PATHS.major['2'] ?? [];
      const replay = button(new RegExp(`^${escapeRegExp(t('functional.resolution', { path: path.map((r) => said('major', r)).join(', ') }))}`));
      expect(replay).toHaveTextContent('ii→I');
    });

    it('says an inverted chord with its figure, compares chords after the answer and offers no level change', async () => {
      seedFunctional({ chord: 4 });
      const question = fc('5', { inverted: true });
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(chordKey('major', '5'));
      expect(visible(t('functional.was', { degree: 'V6' }))).toBeInTheDocument();
      expect(screen.getByText(t('functional.was', { degree: t('functional.chord.inverted', { chord: said('major', '5') }) }))).toHaveClass('sr-only');
      expect(screen.queryByRole('status')).toBeNull();

      mic.advance(COMPARE_GUARD_MS);
      await user.click(chordKey('major', '4'));
      expect(lastSchedule()?.[0]).toEqual(notes.compare(question, '4', settings));
      expect(loadFunctional().recent).toHaveLength(1);
    });

    it('puts the minor chord level on two rows of keys: ♭VI and ♭VII on top, named with flat', async () => {
      seedFunctional({ chord: 5 });
      functionalQuestions.push(fc('b6', { mode: 'minor', cadenceId: 'm-ivVi' }));
      await startDegrees();
      expect(visible(t('functional.levelBadge', { mode: en['functional.mode.minor'], level: t('functional.chords.n', { n: 5 }) }))).toBeInTheDocument();
      expect(chordKey('minor', 'b6')).toHaveTextContent('♭VI');
      expect(chordKey('minor', 'b6')).toHaveAccessibleName(t('functional.chord.name', { n: t('functional.flat', { n: 6 }), quality: en['functional.chord.major'] }));
    });
  });

  it('shows a By chord card in Stats, apart from the By degree one', async () => {
    seedFunctional({
      answers: [
        { asked: '5', answered: '5' },
        { asked: '5', answered: '5', kind: 'chord' },
        { asked: '2', answered: '4', kind: 'chord' },
      ],
    });
    const { user } = renderApp();
    swipeTo(3);
    await user.click(headerButton(en['stats.open']));
    const stats = within(dialog(en['stats.title']));
    expect(stats.getByText(en['stats.byDegree'])).toBeInTheDocument();
    expect(stats.getByText(en['stats.byChord'])).toBeInTheDocument();
    expect(stats.getByLabelText(t('stats.degreeValue', { degree: said('major', '5', true), correct: '1', n: '1' }))).toBeInTheDocument();
    expect(stats.getByLabelText(t('stats.degreeValue', { degree: said('major', '2', true), correct: '0', n: '1' }))).toBeInTheDocument();
    // The degree card counts the degree answer only; the Questions tile counts all three.
    expect(stats.getByLabelText(t('stats.degreeValue', { degree: t('functional.degree', { degree: '5' }), correct: '1', n: '1' }))).toBeInTheDocument();
    expect(stats.getByText(en['stats.answers']).parentElement).toHaveTextContent('3');
  });

  it('keeps degree rounds when no chord level is chosen', async () => {
    functionalQuestions.push(fq('5'));
    await startDegrees();
    expect(button(new RegExp(`^${en['functional.note']}`))).toBeInTheDocument();
    expect(functionalQuestions.chordCalls).toEqual([]);
  });
});
