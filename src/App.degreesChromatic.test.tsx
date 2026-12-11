import { act, fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { degreeGroup, degreeKey, degreesStart, renderApp } from './test/app';
import { engine } from './test/audio';
import { COMPARE_GUARD_MS, degreeSymbol, FUNCTIONAL_LEVELS, loadFunctional, resolutionDegrees, resolutionSpoken, voiceCadence, WIDE_RANGE } from './test/functional';
import { fq, functionalQuestions, scheduledNotes as notes } from './test/functionalQuestions';
import { degreeName, en, spokenDegree, t } from './test/i18n';
import { mic } from './test/mic';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const keys = () => within(degreeGroup()).getAllByRole('button');
const visible = (text: string) => screen.getByText(text, { selector: ':not([aria-live])' });

// happy-dom has no layout: give the pager's scroller a width and scroll it, as a swipe does.
function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  swipeTo(3);
  await user.click(degreesStart());
  return user;
}

describe('Degrees exercise at the chromatic levels', () => {
  beforeEach(() => {
    seedSettings({ timbre: 'sine' });
    seedFeatures({ degrees: true });
  });

  it('level 7 shows 1–7 with ♯4 and ♭7 in pitch order, a major key in the wide register, the accidentals spelled out in the names', async () => {
    seedFunctional({ level: 7 });
    functionalQuestions.push(fq('#4'));
    await startDegrees();
    expect(functionalQuestions.lastCall()).toMatchObject({ level: 7, range: WIDE_RANGE });
    const degrees = ['1', '2', '3', '4', '#4', '5', '6', 'b7', '7'];
    expect(keys().map((key) => key.textContent)).toEqual(degrees.map(degreeSymbol));
    expect(keys().map((key) => key.getAttribute('aria-label'))).toEqual(degrees.map(degreeName));
    expect(degreeKey('#4')).toHaveAccessibleName(t('functional.degree.sharp', { n: '4' }));
    expect(degreeKey('b7')).toHaveAccessibleName(t('functional.degree.flat', { n: '7' }));
    for (const key of keys()) expect(key.getAttribute('aria-label')).not.toMatch(/[♭♯]/);
    // A major level: the badge has no mode word.
    expect(screen.getByText(t('level.n', { n: 7 }))).toBeInTheDocument();
  });

  it('level 8 shows all twelve degrees, and the tab order walks them in pitch order from Note to Skip', async () => {
    seedFunctional({ level: 8 });
    functionalQuestions.push(fq('b2'));
    const user = await startDegrees();
    expect(FUNCTIONAL_LEVELS[8].degrees).toHaveLength(12);
    expect(keys().map((key) => key.getAttribute('aria-label'))).toEqual(FUNCTIONAL_LEVELS[8].degrees.map(degreeName));
    expect(button(en['functional.note'])).toHaveFocus();
    for (const degree of FUNCTIONAL_LEVELS[8].degrees) {
      await user.tab();
      expect(degreeKey(degree)).toHaveFocus();
    }
    await user.tab();
    expect(button(en['exercise.skip'])).toHaveFocus();
  });

  it('plays a major cadence, then the chromatic note', async () => {
    seedFunctional({ level: 7 });
    functionalQuestions.push(fq('b7', { tonic: 62, cadenceId: 'M-V7I', position: 'B', midi: 62 - 2 }));
    await startDegrees();
    const scheduled = engine.playSchedule.mock.calls.at(-1)?.[0];
    const cadence = voiceCadence('M-V7I', 'B', 62).flat();
    expect(scheduled?.slice(0, cadence.length).map((n) => n.midi)).toEqual(cadence);
    expect(scheduled?.at(-1)?.midi).toBe(60);
  });

  it('says it was ♯4 with the sharp sign, and in words to screen readers; names the keys after the answer', async () => {
    seedFunctional({ level: 7 });
    functionalQuestions.push(fq('#4'));
    const user = await startDegrees();
    await user.click(degreeKey('4'));
    expect(visible(en['exercise.wrong'])).toBeInTheDocument();
    expect(visible(t('functional.was', { degree: degreeSymbol('#4') }))).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(t('functional.was', { degree: spokenDegree('#4') }))).toHaveClass('sr-only');
    expect(spokenDegree('#4')).toBe(t('functional.sharp', { n: '4' }));
    expect(degreeKey('#4')).toHaveAccessibleName(t('functional.degree.sharp', { n: '4' }) + en['answers.correctSuffix']);
    expect(degreeKey('4')).toHaveAccessibleName(t('functional.degree', { degree: '4' }) + en['answers.wrongSuffix']);
  });

  it('resolves ♯4 up a half step to 5, then home, over a major triad; the replay button shows ♯4→1 and names every step', async () => {
    seedFunctional({ level: 7 });
    const question = fq('#4', { tonic: 60, midi: 66 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('#4'));
    const scheduled = engine.playSchedule.mock.calls.at(-1)?.[0];
    expect(scheduled).toEqual(notes.resolution(question));
    expect(scheduled?.slice(0, 3).map((n) => n.midi)).toEqual([66, 67, 72]);
    const replay = button(new RegExp(`^${t('functional.resolution', { path: '' }).trim()} `));
    expect(replay).toHaveTextContent(`${degreeSymbol('#4')}→${degreeSymbol('1')}`);
    expect(replay).toHaveAccessibleName(
      t('exercise.playing', { label: t('functional.resolution', { path: resolutionSpoken(resolutionDegrees('major', '#4'), spokenDegree) }) }),
    );
  });

  it('plays a tapped ♭2 and its path after the answer (compare)', async () => {
    seedFunctional({ level: 8 });
    const question = fq('5', { tonic: 60, midi: 67 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    // Past the guard against a double tap (the explicit clock of `performance.now()`).
    mic.advance(COMPARE_GUARD_MS);
    await user.click(degreeKey('b2'));
    expect(engine.playSchedule.mock.calls.at(-1)?.[0]).toEqual(notes.compare(question, 'b2'));
  });

  it('records a chromatic answer in the major bucket, at the level, with its position', async () => {
    seedFunctional({ level: 7 });
    functionalQuestions.push(fq('b7', { midi: 60 - 2 }));
    const user = await startDegrees();
    await user.click(degreeKey('b7'));
    const [entry] = loadFunctional().recent;
    expect(entry).toMatchObject({ mode: 'major', kind: 'degree', asked: 'b7', answered: 'b7', right: true, level: 7, position: 'low' });
    expect(Object.values(loadFunctional().history).map((day) => Object.keys(day))).toEqual([['major']]);
  });
});
