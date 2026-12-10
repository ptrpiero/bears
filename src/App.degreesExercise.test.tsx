import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cadenceTimbre } from './audio/envelope';
import { dayKey } from './logic/days';
import type { Settings } from './logic/settings';
import { degreeKey, degreesStart, dialog, headerButton, renderApp } from './test/app';
import { engine } from './test/audio';
import {
  FUNCTIONAL_KEY,
  loadFunctional,
  NARROW_RANGE,
  RESOLUTION_TRIAD_OFFSETS,
  resolutionDegrees,
  resolutionSpoken,
  rightAnswer,
  voiceCadence,
  WIDE_RANGE,
  wrongAnswer,
} from './test/functional';
import { fq, functionalQuestions, scheduledNotes as notes } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { pwa } from './test/pwa';
import { seedFeatures, seedFunctional, seedSettings, TEST_NOW } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const cadenceButton = () => button(new RegExp(`^${en['functional.cadence']}`));
const noteButton = () => button(new RegExp(`^${en['functional.note']}`));
const next = () => button(new RegExp(en['exercise.next']));
const skip = () => button(new RegExp(en['exercise.skip']));
const degreeGroup = () => screen.getByRole('group', { name: en['functional.answers.group'] });
/** A visible feedback text (`:not([aria-live])`: never a copy kept only for screen readers). */
const visible = (text: string) => screen.getByText(text, { selector: ':not([aria-live])' });
/** The live region a visible text is announced through. */
const liveRegionOf = (element: HTMLElement) => element.closest('[aria-live]');
const was = (degree: string) => t('functional.was', { degree });
const chosen = (degree: string) => t('functional.chosen', { degree });
const sessionScore = (correct: number, answered: number) =>
  within(screen.getByRole('region', { name: en['functional.question'] })).getByText(`${correct}/${answered}`, { exact: false });

const lastSchedule = () => engine.playSchedule.mock.calls.at(-1);
/** "Resolution 4, 3, 2, 1", whatever the path. */
const resolutionName = new RegExp(`^${t('functional.resolution', { path: '' }).trim()} `);
const resolutionButton = () => button(resolutionName);
/** The resolution button's name for the path of a major `degree`: "Resolution 3, 2, 1". */
const resolutionOf = (degree: Parameters<typeof resolutionDegrees>[1]) =>
  t('functional.resolution', { path: resolutionSpoken(resolutionDegrees('major', degree)) });
/** The key lit as sounding (`aria-current`), if any. */
const litKeys = () => within(degreeGroup()).queryAllByRole('button', { current: true });
/** Waits for the first highlight timer: the key of `degree` lit, alone. */
const expectLit = (degree: string) => waitFor(() => expect(litKeys()).toEqual([degreeKey(degree)]));

// happy-dom has no layout: give the pager's scroller a width and scroll it, as a swipe does.
function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

/** Renders the app with the Degrees page in view and starts its exercise. */
async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  swipeTo(3);
  expect(screen.getByRole('tab', { name: en['pager.degrees'] })).toHaveAttribute('aria-selected', 'true');
  await user.click(degreesStart());
  return user;
}

describe('Degrees exercise', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings({ timbre: 'sine', noteDuration: 1.4, volume: 0.6 });
    seedFeatures({ degrees: true });
  });

  it('Start plays the cadence, the gap and the note, then focuses Note', async () => {
    const question = fq('5', { tonic: 62, cadenceId: 'M-V7I', position: 'B' });
    functionalQuestions.push(question);
    await startDegrees();

    expect(engine.unlockAudio).toHaveBeenCalled();
    expect(engine.playSchedule).toHaveBeenCalledTimes(1);
    const [scheduled, options] = lastSchedule() ?? [];
    expect(options).toEqual({ volume: 0.6, timbre: 'sine' });
    expect(scheduled).toEqual(notes.round(question, settings));
    // The cadence's chords in the cadence timbre (sine plays as triangle), then the note in the user's timbre and length.
    const cadenceMidis = voiceCadence(question.cadenceId, question.position, question.tonic).flat();
    expect(scheduled?.slice(0, cadenceMidis.length).map((n) => n.midi)).toEqual(cadenceMidis);
    expect(scheduled?.slice(0, cadenceMidis.length).every((n) => n.timbre === cadenceTimbre('sine'))).toBe(true);
    expect(scheduled?.at(-1)).toMatchObject({ midi: question.midi, duration: 1.4 });
    expect(scheduled?.at(-1)?.timbre).toBeUndefined();

    expect(functionalQuestions.lastCall()).toMatchObject({ level: 1, previous: null, recent: [], range: NARROW_RANGE });
    expect(screen.getByRole('heading', { name: en['functional.question'] })).toBeInTheDocument();
    expect(screen.getByText(t('level.n', { n: 1 }))).toBeInTheDocument();
    expect(noteButton()).toHaveFocus();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('shows fixed slots 1–7: degrees outside the level are not in the accessibility tree', async () => {
    functionalQuestions.push(fq('3'));
    await startDegrees();
    const keys = within(degreeGroup()).getAllByRole('button');
    expect(keys.map((key) => key.textContent)).toEqual(['1', '3', '5']);
    expect(keys.map((key) => key.getAttribute('aria-label'))).toEqual(
      ['1', '3', '5'].map((degree) => t('functional.degree', { degree })),
    );
    // Of the seven slots, the four degrees outside level 1 are empty: no button, nothing for screen readers.
    expect(7 - keys.length).toBe(4);
    for (const degree of ['2', '4', '6', '7']) {
      expect(within(degreeGroup()).queryByRole('button', { name: new RegExp(t('functional.degree', { degree })) })).toBeNull();
      expect(within(degreeGroup()).queryByText(degree)).toBeNull();
    }
  });

  it('asks the saved level, with all seven keys at level 3', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('7'));
    await startDegrees();
    expect(functionalQuestions.lastCall().level).toBe(3);
    expect(within(degreeGroup()).getAllByRole('button').map((key) => key.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('asks level 4 in the wide band and logs whether the note lay below or at or above the tonic', async () => {
    seedFunctional({ level: 4 });
    functionalQuestions.push(fq('5', { tonic: 60, midi: 79 }), fq('3', { tonic: 62, midi: 52 }));
    const user = await startDegrees();
    expect(functionalQuestions.lastCall()).toMatchObject({ level: 4, range: WIDE_RANGE });
    await user.click(degreeKey('5'));
    await user.click(next());
    await user.click(degreeKey('3'));
    expect(loadFunctional().recent.map(({ asked, level, position }) => ({ asked, level, position }))).toEqual([
      { asked: '5', level: 4, position: 'high' },
      { asked: '3', level: 4, position: 'low' },
    ]);
  });

  it('records a right answer once, with today’s day key, and locks the keys', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));

    expect(visible(en['exercise.correct'])).toBeInTheDocument();
    expect(screen.getAllByText(was('5'))).toEqual([visible(was('5'))]);
    expect(liveRegionOf(visible(was('5')))).toHaveAttribute('aria-live', 'polite');
    expect(liveRegionOf(visible(was('5')))).toHaveAttribute('aria-atomic', 'true');
    expect(screen.queryByText(chosen('5'))).toBeNull();
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.correctSuffix']);
    for (const key of within(degreeGroup()).getAllByRole('button')) expect(key).toBeDisabled();
    expect(next()).toHaveFocus();
    expect(sessionScore(1, 1)).toBeInTheDocument();

    await user.click(degreeKey('3'));
    const data = loadFunctional();
    expect(data.history[dayKey(TEST_NOW)]).toEqual({ major: { degree: { 5: { right: 1, total: 1 } } } });
    expect(data.recent).toEqual([{ asked: '5', answered: '5', right: true, mode: 'major', kind: 'degree', day: dayKey(TEST_NOW), level: 1, position: 'low' }]);
  });

  it('records a wrong answer once and says which degree it was and which was chosen', async () => {
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));

    expect(visible(en['exercise.wrong'])).toBeInTheDocument();
    expect(visible(was('3'))).toBeInTheDocument();
    expect(liveRegionOf(visible(chosen('5')))).toHaveAttribute('aria-live', 'polite');
    expect(degreeKey('3')).toHaveAccessibleName(t('functional.degree', { degree: '3' }) + en['answers.correctSuffix']);
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.wrongSuffix']);
    expect(sessionScore(0, 1)).toBeInTheDocument();
    const data = loadFunctional();
    expect(data.history[dayKey(TEST_NOW)]).toEqual({ major: { degree: { 3: { right: 0, total: 1 } } } });
    expect(data.recent).toHaveLength(1);
  });

  it('Next starts a new round in a new key, with the previous question and the degrees asked', async () => {
    const first = fq('5', { tonic: 60 });
    const second = fq('1', { tonic: 63 });
    functionalQuestions.push(first, second);
    const user = await startDegrees();
    await user.click(degreeKey('3'));
    await user.click(next());

    expect(functionalQuestions.lastCall()).toMatchObject({ previous: first, recent: ['5'] });
    expect(lastSchedule()?.[0]).toEqual(notes.round(second, settings));
    // The first round, the resolution after the answer, the second round.
    expect(engine.playSchedule).toHaveBeenCalledTimes(3);
    expect(screen.queryByText(was('5'))).toBeNull();
    for (const key of within(degreeGroup()).getAllByRole('button')) expect(key).toBeEnabled();
    expect(skip()).toBeInTheDocument();
    expect(noteButton()).toHaveFocus();
    expect(sessionScore(0, 1)).toBeInTheDocument();
  });

  it('passes the degrees of the saved recent log to the first question', async () => {
    seedFunctional({ answers: [rightAnswer('1'), wrongAnswer('5', '3'), rightAnswer('5')] });
    await startDegrees();
    expect(functionalQuestions.lastCall().recent).toEqual(['5', '5']);
  });

  it('Skip records nothing and starts a new round', async () => {
    const second = fq('3', { tonic: 65 });
    functionalQuestions.push(fq('5'), second);
    const user = await startDegrees();
    await user.click(skip());

    expect(lastSchedule()?.[0]).toEqual(notes.round(second, settings));
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();
    expect(sessionScore(0, 0)).toBeInTheDocument();
    expect(functionalQuestions.lastCall().recent).toEqual(['5']);
  });

  it('replays change nothing: Cadence plays the cadence only, Note the note only, before and after the answer', async () => {
    const question = fq('5');
    functionalQuestions.push(question);
    const user = await startDegrees();

    await user.click(cadenceButton());
    expect(lastSchedule()?.[0]).toEqual(notes.cadence(question, settings));
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.note(question, settings));
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();

    await user.click(degreeKey('5'));
    const saved = localStorage.getItem(FUNCTIONAL_KEY);
    const calls = engine.playSchedule.mock.calls.length;
    await user.click(cadenceButton());
    await user.click(noteButton());
    expect(engine.playSchedule).toHaveBeenCalledTimes(calls + 2);
    expect(lastSchedule()?.[0]).toEqual(notes.note(question, settings));
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBe(saved);
    expect(sessionScore(1, 1)).toBeInTheDocument();
    expect(functionalQuestions.calls).toHaveLength(1);
  });

  it('with autoPlay off plays nothing on Start; the first Note plays the cadence first, then the note alone', async () => {
    settings = seedSettings({ autoPlay: false });
    const question = fq('3');
    functionalQuestions.push(question);
    const user = await startDegrees();
    expect(engine.playSchedule).not.toHaveBeenCalled();
    expect(noteButton()).toHaveFocus();

    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.note(question, settings));
  });

  it('an audio error shows the "tap Note" alert, and Note then plays the cadence first', async () => {
    const question = fq('5');
    functionalQuestions.push(question);
    engine.playSchedule.mockRejectedValueOnce(new Error('no audio'));
    const user = await startDegrees();

    expect(await screen.findByRole('alert')).toHaveTextContent(t('exercise.audioError', { label: en['functional.note'] }));
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('answering stops what is playing; a cadence cut short plays again before the note', async () => {
    const question = fq('5');
    functionalQuestions.push(question);
    const user = await startDegrees();
    engine.stopAll.mockClear();
    await user.click(degreeKey('3'));
    expect(engine.stopAll).toHaveBeenCalled();
    expect(cadenceButton()).toHaveAccessibleName(en['functional.cadence']);
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
  });

  it('going to the background stops the audio; Note then plays the cadence again before the note', async () => {
    const question = fq('3');
    functionalQuestions.push(question);
    const user = await startDegrees();
    expect(cadenceButton()).toHaveAccessibleName(t('exercise.playing', { label: en['functional.cadence'] }));
    engine.stopAll.mockClear();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(engine.stopAll).toHaveBeenCalled();
    expect(cadenceButton()).toHaveAccessibleName(en['functional.cadence']);

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.round(question, settings));
    await user.click(noteButton());
    expect(lastSchedule()?.[0]).toEqual(notes.note(question, settings));
  });

  it('an audio error does not outlive the exercise', async () => {
    seedSettings({ autoPlay: false });
    functionalQuestions.push(fq('5'), fq('3'));
    engine.playSchedule.mockRejectedValueOnce(new Error('no audio'));
    const user = await startDegrees();
    await user.click(noteButton());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(button(en['exercise.home']));
    await user.click(degreesStart());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Home stops the audio, records nothing for the round in progress and returns to the Degrees page', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    engine.stopAll.mockClear();
    await user.click(button(en['exercise.home']));

    expect(engine.stopAll).toHaveBeenCalled();
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBeNull();
    expect(screen.getByRole('tab', { name: en['pager.degrees'] })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('heading', { name: en['functional.question'] })).toBeNull();
  });

  it('the header logo is a Home button during the exercise', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    await user.click(button(en['app.homeLabel']));
    expect(screen.getByRole('tab', { name: en['pager.degrees'] })).toHaveAttribute('aria-selected', 'true');
    expect(loadFunctional().recent).toHaveLength(1);
  });

  it('starts a new session with empty totals', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    await user.click(button(en['exercise.home']));
    await user.click(degreesStart());
    expect(sessionScore(0, 0)).toBeInTheDocument();
  });

  it('keeps the update notice hidden until the exercise is left', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    pwa.newVersion();
    expect(screen.queryByRole('button', { name: en['update.reload'] })).toBeNull();
    await user.click(button(en['exercise.home']));
    expect(screen.getByRole('button', { name: en['update.reload'] })).toBeInTheDocument();
  });

  it('Stats opens on Degrees during the exercise', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    await user.click(headerButton(en['stats.open']));
    const stats = within(dialog(en['stats.title']));
    expect(stats.getByRole('radio', { name: en['stats.section.degrees'] })).toBeChecked();
    expect(stats.getByText(en['stats.byDegree'])).toBeInTheDocument();
  });

  it('a stored level that does not exist yet runs at the highest level', async () => {
    seedFunctional({ level: 8 });
    await startDegrees();
    expect(functionalQuestions.lastCall().level).toBe(6);
    expect(within(degreeGroup()).getAllByRole('button')).toHaveLength(8);
  });

  describe('resolution (D10)', () => {
    it('after a right answer plays the note, then its path home over the soft tonic triad, lighting its steps', async () => {
      const question = fq('3', { tonic: 60, midi: 64 });
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(degreeKey('3'));

      const [scheduled, options] = lastSchedule() ?? [];
      expect(options).toEqual({ volume: 0.6, timbre: 'sine' });
      expect(scheduled).toEqual(notes.resolution(question));
      // 3 → 2 → 1 from the question note, and the triad under the arrival tonic.
      const triad = RESOLUTION_TRIAD_OFFSETS.major!.map((offset) => 60 + offset);
      expect(scheduled?.map((n) => n.midi)).toEqual([64, 62, 60, ...triad]);
      await expectLit('3');
      expect(cadenceButton()).toHaveAccessibleName(en['functional.cadence']);
      expect(noteButton()).toHaveAccessibleName(en['functional.note']);

      expect(resolutionButton()).toHaveAccessibleName(t('exercise.playing', { label: resolutionOf('3') }));
      expect(resolutionButton()).toHaveTextContent('3→1');
      // The button is not part of the announced feedback.
      expect(liveRegionOf(visible(was('3')))).not.toContainElement(resolutionButton());
    });

    it('shows the playing state at once but lights no key before the first step reaches the speaker', async () => {
      functionalQuestions.push(fq('3'));
      const user = await startDegrees();
      let resolve: (result: { total: number; startsInMs: number }) => void = () => {};
      engine.playSchedule.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
      await user.click(degreeKey('3'));

      expect(resolutionButton()).toHaveAccessibleName(t('exercise.playing', { label: resolutionOf('3') }));
      expect(litKeys()).toEqual([]);
      // The engine has scheduled the notes; the first one sounds `startsInMs` later.
      await act(async () => resolve({ total: 1.4, startsInMs: 50 }));
      expect(litKeys()).toEqual([]);
      await expectLit('3');
    });

    it('after a wrong answer plays only the correct note’s path, never the chosen one’s', async () => {
      const question = fq('5', { tonic: 60, midi: 67 });
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(degreeKey('3'));

      expect(lastSchedule()?.[0]).toEqual(notes.resolution(question));
      expect(lastSchedule()?.[0].slice(0, 4).map((n) => n.midi)).toEqual([67, 69, 71, 72]);
      await expectLit('5');
      expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.correctSuffix']);
      expect(degreeKey('3')).toHaveAccessibleName(t('functional.degree', { degree: '3' }) + en['answers.wrongSuffix']);
      expect(resolutionButton()).toHaveAccessibleName(t('exercise.playing', { label: resolutionOf('5') }));
      expect(resolutionButton()).toHaveTextContent('5→1');
    });

    it('the tonic resolves to itself: the button shows 1 alone', async () => {
      seedSettings({ autoPlay: false });
      functionalQuestions.push(fq('1'));
      const user = await startDegrees();
      await user.click(degreeKey('1'));
      expect(resolutionButton()).toHaveAccessibleName(resolutionOf('1'));
      expect(resolutionButton()).toHaveTextContent(/^1$/);
    });

    it('with autoPlay off nothing plays by itself; the button plays the resolution, with its playing state', async () => {
      settings = seedSettings({ autoPlay: false });
      const question = fq('3');
      functionalQuestions.push(question);
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      expect(engine.playSchedule).not.toHaveBeenCalled();
      expect(litKeys()).toEqual([]);
      expect(resolutionButton()).toHaveAccessibleName(resolutionOf('3'));

      await user.click(resolutionButton());
      expect(engine.playSchedule).toHaveBeenCalledTimes(1);
      expect(lastSchedule()?.[0]).toEqual(notes.resolution(question));
      expect(resolutionButton()).toHaveAccessibleName(t('exercise.playing', { label: resolutionOf('3') }));
      await expectLit('3');
      // A replay changes nothing.
      expect(loadFunctional().recent).toHaveLength(1);
      expect(sessionScore(0, 1)).toBeInTheDocument();
    });

    it('Cadence, Note, the background and Next stop it and clear the lit key and the playing state', async () => {
      const question = fq('3');
      functionalQuestions.push(question, fq('5', { tonic: 63 }));
      const user = await startDegrees();
      await user.click(degreeKey('3'));
      await expectLit('3');

      await user.click(cadenceButton());
      expect(lastSchedule()?.[0]).toEqual(notes.cadence(question, settings));
      expect(litKeys()).toEqual([]);
      expect(resolutionButton()).toHaveAccessibleName(resolutionOf('3'));

      await user.click(resolutionButton());
      await expectLit('3');
      await user.click(noteButton());
      expect(litKeys()).toEqual([]);
      expect(resolutionButton()).toHaveAccessibleName(resolutionOf('3'));

      await user.click(resolutionButton());
      engine.stopAll.mockClear();
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(engine.stopAll).toHaveBeenCalled();
      expect(litKeys()).toEqual([]);
      expect(resolutionButton()).toHaveAccessibleName(resolutionOf('3'));
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

      await user.click(resolutionButton());
      await expectLit('3');
      await user.click(next());
      expect(litKeys()).toEqual([]);
      expect(screen.queryByRole('button', { name: resolutionName })).toBeNull();
    });

    it('Home stops it', async () => {
      functionalQuestions.push(fq('3'));
      const user = await startDegrees();
      await user.click(degreeKey('3'));
      engine.stopAll.mockClear();
      await user.click(button(en['exercise.home']));
      expect(engine.stopAll).toHaveBeenCalled();
    });
  });
});
