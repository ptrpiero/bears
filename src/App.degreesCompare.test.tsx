import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { degreeGroup, degreeKey, degreesStart, renderApp } from './test/app';
import { engine } from './test/audio';
import { FUNCTIONAL_KEY, loadFunctional, resolutionDegrees, resolutionSpoken, RESOLUTION_TRIAD_OFFSETS } from './test/functional';
import { fq, functionalQuestions, scheduledNotes as notes } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const next = () => button(new RegExp(en['exercise.next']));
const cadenceButton = () => button(new RegExp(`^${en['functional.cadence']}`));
const resolutionButton = () => button(new RegExp(`^${t('functional.resolution', { path: '' }).trim()} `));
const litKeys = () => within(degreeGroup()).queryAllByRole('button', { current: true });
const lastSchedule = () => engine.playSchedule.mock.calls.at(-1);
const sessionScore = (correct: number, answered: number) =>
  within(screen.getByRole('region', { name: en['functional.question'] })).getByText(`${correct}/${answered}`, { exact: false });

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

describe('Degrees compare after the answer', () => {
  beforeEach(() => {
    seedSettings({ timbre: 'sine', volume: 0.6 });
    seedFeatures({ degrees: true });
  });

  it('renames the group, keeps every key enabled without opacity, and moves the focus to Next', async () => {
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.group']);
    await user.click(degreeKey('5'));

    expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.compare']);
    expect(next()).toHaveFocus();
    const keys = within(degreeGroup()).getAllByRole('button');
    expect(keys).toHaveLength(3);
    for (const key of keys) {
      expect(key).toBeEnabled();
      expect(key.className).not.toMatch(/opacity/);
    }
    // The outcome of the answer stays in the names.
    expect(degreeKey('3')).toHaveAccessibleName(t('functional.degree', { degree: '3' }) + en['answers.correctSuffix']);
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.wrongSuffix']);
  });

  it('plays the tapped degree and its path home, lighting its steps, and changes nothing that is stored or counted', async () => {
    const question = fq('3', { tonic: 60, midi: 64 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    const stored = localStorage.getItem(FUNCTIONAL_KEY);
    const logged = loadFunctional();
    const calls = engine.playSchedule.mock.calls.length;

    await user.click(degreeKey('1'));
    expect(engine.playSchedule).toHaveBeenCalledTimes(calls + 1);
    const [scheduled, options] = lastSchedule() ?? [];
    expect(options).toEqual({ volume: 0.6, timbre: 'sine' });
    expect(scheduled).toEqual(notes.compare(question, '1'));
    // The tonic nearest the question note E4: C4, over its triad.
    expect(scheduled?.map((n) => n.midi)).toEqual([60, ...RESOLUTION_TRIAD_OFFSETS.major!.map((offset) => 60 + offset)]);
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('1')]));
    // Not the resolution: its button does not show the playing state.
    expect(resolutionButton()).toHaveAccessibleName(t('functional.resolution', { path: resolutionSpoken(resolutionDegrees('major', '3')) }));

    await user.click(degreeKey('3'));
    expect(lastSchedule()?.[0]).toEqual(notes.compare(question, '3'));
    expect(lastSchedule()?.[0].map((n) => n.midi).slice(0, 3)).toEqual([64, 62, 60]);

    expect(loadFunctional()).toEqual(logged);
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBe(stored);
    expect(sessionScore(0, 1)).toBeInTheDocument();
    expect(next()).toBeInTheDocument();
  });

  it('records nothing in the adaptive data either, whatever the answer', async () => {
    functionalQuestions.push(fq('5'));
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    const after = loadFunctional();
    await user.click(degreeKey('3'));
    await user.click(degreeKey('1'));
    expect(loadFunctional()).toEqual(after);
    expect(after.recent).toHaveLength(1);
  });

  it('plays in the register nearest the question note, also in the wide register', async () => {
    seedFunctional({ level: 4 });
    // G3 in C: the 4 nearest to it is F3, below, not F4.
    const question = fq('5', { tonic: 60, midi: 55 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('5'));
    await user.click(degreeKey('4'));
    expect(lastSchedule()?.[0]).toEqual(notes.compare(question, '4'));
    expect(lastSchedule()?.[0].map((n) => n.midi).slice(0, 4)).toEqual([53, 52, 50, 48]);
  });

  it('plays the flat degrees of a minor level', async () => {
    seedFunctional({ level: 6 });
    const question = fq('b3', { mode: 'minor', tonic: 60, midi: 63 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('b3'));
    await user.click(degreeKey('b7'));
    expect(lastSchedule()?.[0]).toEqual(notes.compare(question, 'b7'));
    // The subtonic nearest E♭4 is B♭3; its path goes up to the tonic.
    expect(lastSchedule()?.[0].map((n) => n.midi).slice(0, 2)).toEqual([58, 60]);
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('b7')]));
  });

  it('takes the place of the resolution that plays by itself', async () => {
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.click(degreeKey('3'));
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('3')]));
    await user.click(degreeKey('1'));
    // The resolution's key is no longer lit; the compare's is.
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('1')]));
  });

  it('is stopped by Cadence, the resolution button, Next, Home and the background', async () => {
    const settings = seedSettings({ timbre: 'sine', volume: 0.6 });
    const question = fq('3');
    functionalQuestions.push(question, fq('5', { tonic: 63 }));
    const user = await startDegrees();
    await user.click(degreeKey('3'));
    const compare = async () => {
      await user.click(degreeKey('1'));
      await waitFor(() => expect(litKeys()).toEqual([degreeKey('1')]));
    };

    await compare();
    await user.click(cadenceButton());
    expect(lastSchedule()?.[0]).toEqual(notes.cadence(question, settings));
    expect(litKeys()).toEqual([]);

    await compare();
    await user.click(resolutionButton());
    expect(lastSchedule()?.[0]).toEqual(notes.resolution(question));
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('3')]));

    await compare();
    engine.stopAll.mockClear();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(engine.stopAll).toHaveBeenCalled();
    expect(litKeys()).toEqual([]);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

    await compare();
    await user.click(next());
    expect(litKeys()).toEqual([]);
    expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.group']);

    await user.click(degreeKey('5'));
    await compare();
    engine.stopAll.mockClear();
    await user.click(button(en['exercise.home']));
    expect(engine.stopAll).toHaveBeenCalled();
  });
});
