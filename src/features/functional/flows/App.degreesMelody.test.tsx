import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatPercent } from '../../../core/i18n/format';
import { dayKey } from '../../../shared/logic/days';
import type { Settings } from '../../../core/settings/logic/settings';
import { chipName, degreeGroup, degreeKey, degreesStart, dialog, headerButton, homePage, renderApp, selectDegrees } from '../../../test/app';
import { engine } from '../../../test/audio';
import { COMPARE_GUARD_MS, FUNCTIONAL_LEVELS, MELODY_REPEAT_GUARD_MS, loadFunctional, MASTERY_MIN_ANSWERS, MASTERY_WINDOW, MELODY_LEVELS, rightAnswer } from '../../../test/functional';
import { fm, fq, functionalQuestions, scheduledNotes as notes } from '../../../test/functionalQuestions';
import { en, escapeRegExp, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { seedFunctional, seedSettings, TEST_NOW } from '../../../test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const melodyButton = () => button(new RegExp(`^${en['functional.melody']}( |$)`));
const undo = () => button(en['functional.undo']);
const next = () => button(new RegExp(en['exercise.next']));
const strip = () => screen.getByRole('list', { name: en['functional.melody.strip'] });
const slots = () => within(strip()).getAllByRole('listitem');
/** A visible feedback text (`:not([aria-live])`: never a copy kept only for screen readers). */
const visible = (text: string | RegExp) => screen.getByText(text, { selector: ':not([aria-live])' });
const sessionScore = (correct: number, answered: number) =>
  within(screen.getByRole('region', { name: en['functional.melody.question'] })).getByText(`${correct}/${answered}`, { exact: false });
const lastSchedule = () => engine.playSchedule.mock.calls.at(-1);
const litKeys = () => within(degreeGroup()).queryAllByRole('button', { current: true });
const degreesPage = () => homePage(en['pager.train']);
const melodyChip = (name: string) => within(degreesPage()).getByRole('button', { name: chipName(name, en['functional.exercise']) });
const exerciseKind = (kind: 'single' | 'melody' | 'chord') =>
  within(dialog(en['functional.exercise'])).getByRole('radio', { name: new RegExp(`^${en[`functional.kind.${kind}`]} ?,`) });
const check = () => button(en['functional.melody.check']);

/** Renders the app with the Degrees page in view and starts its exercise. */
async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  selectDegrees();
  await user.click(degreesStart());
  return user;
}

/** Taps the keys of `degrees` in order, a deliberate moment apart (past the guard against a bounce). */
async function enter(user: UserEvent, degrees: readonly string[]): Promise<void> {
  for (const degree of degrees) {
    await user.click(degreeKey(degree));
    mic.advance(MELODY_REPEAT_GUARD_MS);
  }
}

describe('Degrees melodies (#142)', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings({ timbre: 'sine', noteDuration: 0.8, volume: 0.6 });
  });

  describe('the exercise chip', () => {
    it('picks a melody level in Listen, stored with the level kept, and is not offered in Sing', async () => {
      seedFunctional({ level: 3 });
      const { user } = renderApp();
      selectDegrees();
      await user.click(melodyChip(en['functional.kind.single']));
      expect(exerciseKind('single')).toBeChecked();
      expect(exerciseKind('chord')).toBeInTheDocument();
      // The kind opens its own levels.
      await user.click(exerciseKind('melody'));
      const sheet = within(dialog(en['functional.kind.melody']));
      expect(sheet.getAllByRole('radio')).toHaveLength(Object.keys(MELODY_LEVELS).length);
      const leaps = t('functional.levelHint', { degrees: t.plural('functional.melody.notes', MELODY_LEVELS[3].notes, { n: MELODY_LEVELS[3].notes }), word: en['functional.melody.leaps'] });
      const option = (name: string, hint: string) => sheet.getByRole('radio', { name: new RegExp(`^${escapeRegExp(name)} ?, ${escapeRegExp(hint)}$`) });
      expect(option(t('functional.melody.n', { n: 3 }), leaps)).toBeInTheDocument();
      await user.click(option(t('functional.melody.n', { n: 2 }), t.plural('functional.melody.notes', MELODY_LEVELS[2].notes, { n: MELODY_LEVELS[2].notes })));
      expect(melodyChip(t('functional.melody.n', { n: 2 }))).toBeInTheDocument();
      expect(loadFunctional()).toMatchObject({ melody: 2, level: 3 });

      await user.click(within(degreesPage()).getByRole('radio', { name: en['practice.sing'] }));
      expect(within(degreesPage()).queryByRole('button', { name: chipName(t('functional.melody.n', { n: 2 }), en['functional.exercise']) })).toBeNull();
      await user.click(within(degreesPage()).getByRole('radio', { name: en['practice.choose'] }));

      // Back to single degrees: nothing stored.
      await user.click(melodyChip(t('functional.melody.n', { n: 2 })));
      await user.click(exerciseKind('single'));
      expect(loadFunctional()).not.toHaveProperty('melody');
    });
  });

  describe('a melody round', () => {
    beforeEach(() => {
      seedFunctional({ level: 3, melody: 2 });
    });

    it('asks a melody of the level, plays the cadence then its notes, and names it in the badge and the Melody button', async () => {
      const question = fm(['5', '4', '3']);
      functionalQuestions.push(question);
      await startDegrees();
      expect(functionalQuestions.melodyCalls.at(-1)).toMatchObject({ level: 3, melodyLevel: 2, previous: null });
      expect(screen.getByRole('heading', { name: en['functional.melody.question'] })).toBeInTheDocument();
      expect(
        visible(t('functional.levelBadge', { mode: t('functional.melody.n', { n: 2 }), level: t('level.n', { n: 3 }) })),
      ).toBeInTheDocument();
      expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
      await waitFor(() => expect(melodyButton()).toHaveFocus());
      expect(slots()).toHaveLength(3);
      for (const slot of slots()) expect(slot).toHaveTextContent(en['functional.melody.empty']);
      expect(undo()).toHaveAttribute('aria-disabled', 'true');
    });

    it('fills the strip left to right, takes the last entry back with Undo, and records nothing before the last note', async () => {
      functionalQuestions.push(fm(['5', '4', '3']));
      const user = await startDegrees();
      await enter(user, ['5', '3']);
      expect(slots().map((s) => s.textContent)).toEqual(['5', '3', en['functional.melody.empty']]);
      expect(undo()).toHaveAttribute('aria-disabled', 'false');
      // Entering plays nothing and leaves the keys answering.
      expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.group']);
      expect(loadFunctional().recent).toEqual([]);

      await user.click(undo());
      expect(slots().map((s) => s.textContent)).toEqual(['5', en['functional.melody.empty'], en['functional.melody.empty']]);
      await user.click(undo());
      expect(undo()).toHaveAttribute('aria-disabled', 'true');
      expect(loadFunctional().recent).toEqual([]);
    });

    it('announces each entry and each undo in a polite live region, and keeps the focus on Undo when the strip empties', async () => {
      functionalQuestions.push(fm(['5', '4', '3']));
      const user = await startDegrees();
      expect(strip()).toHaveAttribute('role', 'list');
      // The strip's own live region, beside the list and Undo.
      const live = () => strip().parentElement?.querySelector('[aria-live="polite"]');
      await enter(user, ['5', '3']);
      expect(live()).toHaveTextContent(t('functional.melody.entered', { n: 2, total: 3, degree: '3' }));
      await user.click(undo());
      expect(live()).toHaveTextContent(t('functional.melody.removed', { n: 2 }));
      await user.click(undo());
      expect(live()).toHaveTextContent(t('functional.melody.removed', { n: 1 }));
      // The strip is empty: Undo keeps the focus, says it can do nothing, and a further tap changes nothing.
      expect(undo()).toHaveFocus();
      expect(undo()).toHaveAttribute('aria-disabled', 'true');
      await user.click(undo());
      expect(slots().every((s) => s.textContent === en['functional.melody.empty'])).toBe(true);
    });

    it('enters a note once for a double tap or a bounce on one key, and again after a deliberate pause', async () => {
      functionalQuestions.push(fm(['1', '1', '3'], { midis: [60, 72, 64] }));
      const user = await startDegrees();
      await user.dblClick(degreeKey('1'));
      expect(slots().map((s) => s.textContent)).toEqual(['1', en['functional.melody.empty'], en['functional.melody.empty']]);
      mic.advance(MELODY_REPEAT_GUARD_MS);
      await user.click(degreeKey('1'));
      expect(slots().map((s) => s.textContent)).toEqual(['1', '1', en['functional.melody.empty']]);
      // Two different keys in quick succession both count.
      await user.click(degreeKey('3'));
      expect(loadFunctional().recent.map((e) => e.answered)).toEqual(['1', '1', '3']);
    });

    it('marks every slot once full, announces how many notes were right and the melody, and records each note under kind melody', async () => {
      const question = fm(['5', '4', '3'], { tonic: 60, midis: [55, 65, 64] });
      functionalQuestions.push(question);
      const user = await startDegrees();
      await enter(user, ['5', '3', '3']);

      // Per slot: the degree entered and the outcome in words, then both degrees as drawn, the right one below.
      const target = en['functional.melody.target'];
      expect(slots().map((s) => s.textContent)).toEqual([
        `5${en['answers.correctSuffix']}55`, `3${en['answers.wrongSuffix']}. ${target}: 4. 34`, `3${en['answers.correctSuffix']}33`,
      ]);
      expect(screen.queryByRole('button', { name: en['functional.undo'] })).not.toBeInTheDocument();
      const feedback = visible(new RegExp(t('functional.was', { degree: '5 4 3' }).replace('.', '\\.')));
      expect(feedback.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
      const live = feedback.closest('[aria-live]') as HTMLElement;
      expect(live).toHaveTextContent(new RegExp(`^${escapeRegExp(`${en['exercise.wrong']} ${t.plural('functional.melody.right', 2, { n: 2, total: 3 })}`)}`));
      // Screen readers hear the degrees apart ("5, 4, 3"), the screen shows "5 4 3".
      expect(feedback).toHaveAttribute('aria-hidden', 'true');
      expect(within(live).getByText(t('functional.was', { degree: '5, 4, 3' }))).toHaveClass('sr-only');
      expect(sessionScore(0, 1)).toBeInTheDocument();
      expect(next()).toHaveFocus();
      // The keys compare now, none marked: the outcome is on the strip.
      expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.compare']);
      for (const key of within(degreeGroup()).getAllByRole('button')) expect(key.textContent).toMatch(/^\d$/);

      const data = loadFunctional();
      expect(data.recent.map(({ kind, asked, answered, right, level, position }) => ({ kind, asked, answered, right, level, position }))).toEqual([
        { kind: 'melody', asked: '5', answered: '5', right: true, level: 3, position: 'low' },
        { kind: 'melody', asked: '4', answered: '3', right: false, level: 3, position: 'high' },
        { kind: 'melody', asked: '3', answered: '3', right: true, level: 3, position: 'high' },
      ]);
      expect(data.history[dayKey(TEST_NOW)]?.major?.melody).toEqual({ '5': { right: 1, total: 1 }, '4': { right: 0, total: 1 }, '3': { right: 1, total: 1 } });
      expect(data.history[dayKey(TEST_NOW)]?.major?.degree).toBeUndefined();
    });

    it('a missed slot plays the step it got wrong, its keys lit, and records nothing more', async () => {
      const question = fm(['5', '4', '3'], { tonic: 60, midis: [55, 65, 64] });
      functionalQuestions.push(question);
      const user = await startDegrees();
      await enter(user, ['5', '3', '3']);
      const steps = within(strip()).getAllByRole('button');
      expect(steps).toHaveLength(1);
      expect(steps[0]).toHaveAccessibleName(t('functional.melody.step', { from: '5', to: '4' }));
      mic.advance(COMPARE_GUARD_MS);
      await user.click(steps[0]!);
      expect(lastSchedule()?.[0]).toEqual(notes.melody({ ...question, melody: question.melody!.slice(0, 2) }, settings));
      await waitFor(() => expect(litKeys()).toEqual([degreeKey('5')]));
      expect(loadFunctional().recent).toHaveLength(3);
      expect(sessionScore(0, 1)).toBeInTheDocument();
    });

    it('says that the last note submits; with the Check setting the last note can still change, and Check counts once', async () => {
      functionalQuestions.push(fm(['5', '4', '3']), fm(['5', '4', '3']));
      const first = await startDegrees();
      expect(screen.getByText(en['functional.melody.lastSubmits'])).toBeInTheDocument();
      await first.click(button(en['exercise.home']));
      await first.click(headerButton(en['app.settings']));
      await first.click(within(dialog(en['settings.title'])).getByRole('radio', { name: en['settings.melodyCheckOn'] }));
      await first.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.close'] }));
      await first.click(degreesStart());
      expect(screen.queryByText(en['functional.melody.lastSubmits'], { selector: 'p' })).not.toBeInTheDocument();
      await enter(first, ['5', '4', '1']);
      expect(loadFunctional().recent).toEqual([]);
      await first.click(undo());
      expect(screen.queryByRole('button', { name: en['functional.melody.check'] })).not.toBeInTheDocument();
      await enter(first, ['3']);
      await first.dblClick(check());
      expect(visible(en['exercise.correct'])).toBeInTheDocument();
      expect(loadFunctional().recent).toHaveLength(3);
      // The second tap fell on Next, in the same place: it did not skip the answer. A later one moves on.
      mic.advance(COMPARE_GUARD_MS);
      await first.click(next());
      expect(check).toThrow();
      expect(slots().every((s) => s.textContent === en['functional.melody.empty'])).toBe(true);
    });

    it('with every note right says Correct, counts one right melody, and replays the melody with each key lit', async () => {
      const question = fm(['1', '2', '3']);
      functionalQuestions.push(question);
      const user = await startDegrees();
      await enter(user, ['1', '2', '3']);
      expect(visible(en['exercise.correct'])).toBeInTheDocument();
      expect(screen.queryByText(t.plural('functional.melody.right', 3, { n: 3, total: 3 }), { exact: false })).toBeNull();
      expect(sessionScore(1, 1)).toBeInTheDocument();
      // autoPlay: the melody again, its keys lit in turn (the first one once the engine has scheduled it).
      expect(lastSchedule()?.[0]).toEqual(notes.melody(question, settings));
      await waitFor(() => expect(litKeys()).toEqual([degreeKey('1')]));

      const replay = button(new RegExp(`^${escapeRegExp(t('functional.melody.replay', { degrees: '1, 2, 3' }))}`));
      expect(replay).toHaveTextContent('1 2 3');
      mic.advance(COMPARE_GUARD_MS);
      const calls = engine.playSchedule.mock.calls.length;
      await user.click(replay);
      expect(engine.playSchedule).toHaveBeenCalledTimes(calls + 1);
      expect(lastSchedule()?.[0]).toEqual(notes.melody(question, settings));
      expect(loadFunctional().recent).toHaveLength(3);
    });

    it('replays the cadence and the melody freely, recording nothing', async () => {
      const question = fm(['3', '2']);
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(melodyButton());
      expect(lastSchedule()?.[0]).toEqual(notes.note(question, settings));
      await user.click(button(new RegExp(`^${en['functional.cadence']}`)));
      expect(lastSchedule()?.[0]).toEqual(notes.cadence(question, settings));
      expect(loadFunctional().recent).toEqual([]);
    });

    it('Next asks another melody after this one', async () => {
      const first = fm(['5', '4', '3']);
      functionalQuestions.push(first);
      const user = await startDegrees();
      await enter(user, ['5', '4', '3']);
      await user.click(next());
      expect(functionalQuestions.melodyCalls.at(-1)).toMatchObject({ level: 3, melodyLevel: 2, previous: first });
      expect(slots().every((s) => s.textContent === en['functional.melody.empty'])).toBe(true);
    });
  });

  it('offers no level change in a melody round, even with the level mastered', async () => {
    const level1 = FUNCTIONAL_LEVELS[1].degrees;
    const rounds = Math.max(MASTERY_WINDOW, Math.ceil(MASTERY_MIN_ANSWERS / level1.length));
    seedFunctional({ melody: 1, answers: Array.from({ length: rounds }, () => level1.map((d) => rightAnswer(d))).flat() });
    functionalQuestions.push(fm(['1', '3']));
    const user = await startDegrees();
    await enter(user, ['1', '3']);
    expect(visible(en['exercise.correct'])).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps single-degree rounds without a strip when no melody level is chosen', async () => {
    functionalQuestions.push(fq('5'));
    await startDegrees();
    expect(screen.queryByRole('list', { name: en['functional.melody.strip'] })).toBeNull();
    expect(button(new RegExp(`^${en['functional.note']}`))).toBeInTheDocument();
    expect(functionalQuestions.melodyCalls).toEqual([]);
  });

  it('counts a melody once in Stats, as the session does, and shows its notes apart (review #09)', async () => {
    seedFunctional({ melody: 2, level: 3 });
    functionalQuestions.push(fm(['5', '4', '3']), fm(['1', '2', '3']));
    const user = await startDegrees();
    await enter(user, ['5', '3', '3']);
    expect(sessionScore(0, 1)).toBeInTheDocument();
    await user.click(next());
    await enter(user, ['1', '2', '3']);
    expect(sessionScore(1, 2)).toBeInTheDocument();

    await user.click(button(en['exercise.home']));
    await user.click(headerButton(en['stats.open']));
    const stats = within(dialog(en['stats.title']));
    const tile = (label: string) => stats.getByText(label).parentElement as HTMLElement;
    // Two melodies: one right out of two, not the five of six notes the per-note history holds.
    expect(tile(en['stats.answers'])).toHaveTextContent('2');
    expect(tile(en['stats.accuracy'])).toHaveTextContent(formatPercent('en', 50));
    expect(stats.getByLabelText(t('stats.degreeValue', { degree: en['stats.melodyNotes'], correct: '5', n: '6' }))).toBeInTheDocument();
  });
});
