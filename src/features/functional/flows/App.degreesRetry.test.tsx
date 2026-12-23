import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Settings } from '../../../core/settings/logic/settings';
import { degreeGroup, degreeKey, degreesStart, renderApp, selectDegrees } from '../../../test/app';
import { engine } from '../../../test/audio';
import { FUNCTIONAL_KEY, loadFunctional } from '../../../test/functional';
import { fc, fm, fq, functionalQuestions, scheduledNotes as notes } from '../../../test/functionalQuestions';
import { en } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

const compare = () => screen.queryByRole('button', { name: new RegExp(`^${en['sing.compare']}`) });
const retry = () => screen.queryByRole('button', { name: new RegExp(`^${en['sing.retry']}`) });
const next = () => screen.getByRole('button', { name: en['exercise.next'] });
const litKeys = () => within(degreeGroup()).queryAllByRole('button', { current: true });
const lastNotes = () => engine.playSchedule.mock.calls.at(-1)?.[0];

async function start(): Promise<UserEvent> {
  const { user } = renderApp();
  selectDegrees();
  await user.click(degreesStart());
  return user;
}

describe('In key: practising a miss', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings();
  });

  it('Compare plays the degree chosen, then the right one, lighting their keys, and stores nothing', async () => {
    const question = fq('3', { tonic: 60, midi: 64 });
    functionalQuestions.push(question);
    const user = await start();
    await user.click(degreeKey('5'));
    const stored = localStorage.getItem(FUNCTIONAL_KEY);

    await user.click(compare()!);
    expect(lastNotes()).toEqual(notes.pair(question, '5', settings));
    // 5 nearest to E4 is G4, then E4 itself.
    expect(lastNotes()?.map((n) => n.midi)).toEqual([67, 64]);
    await waitFor(() => expect(litKeys()).toEqual([degreeKey('5')]));
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBe(stored);
  });

  it('Try again asks one of the two degrees in the same key, and its answer counts nowhere', async () => {
    const question = fq('3', { tonic: 62, midi: 66 });
    functionalQuestions.push(question);
    const user = await start();
    await user.click(degreeKey('5'));
    const stored = localStorage.getItem(FUNCTIONAL_KEY);
    const asked = functionalQuestions.calls.length;

    await user.click(retry()!);
    // The same key, not a question of the generator.
    expect(functionalQuestions.calls).toHaveLength(asked);
    expect(screen.getByRole('heading', { name: en['functional.question'] })).toBeInTheDocument();
    expect(screen.getByText(en['exercise.unscored'])).toBeInTheDocument();
    const cadence = notes.round(question, settings).slice(0, -1);
    expect(lastNotes()?.slice(0, -1)).toEqual(cadence);
    // F♯4 (3 of D) again, or A4 (5 of D), the 5 nearest to it.
    expect([66, 69]).toContain(lastNotes()?.at(-1)?.midi);

    await user.click(degreeKey('1'));
    expect(localStorage.getItem(FUNCTIONAL_KEY)).toBe(stored);
    // A miss of the retry can be tried again too.
    expect(retry()).not.toBeNull();

    // The next round is a normal one: a new key, scored.
    functionalQuestions.push(fq('1', { tonic: 65 }));
    await user.click(next());
    expect(screen.queryByText(en['exercise.unscored'])).toBeNull();
    await user.click(degreeKey('1'));
    expect(loadFunctional().recent.map(({ asked: degree, right }) => ({ degree, right }))).toEqual([{ degree: '3', right: false }, { degree: '1', right: true }]);
  });

  it('offers neither after a right answer', async () => {
    functionalQuestions.push(fq('3'));
    const user = await start();
    await user.click(degreeKey('3'));
    expect(compare()).toBeNull();
    expect(retry()).toBeNull();
  });

  it('offers neither after a missed melody', async () => {
    seedFunctional({ melody: 1 });
    functionalQuestions.push(fm(['3', '1']));
    const user = await start();
    await user.click(degreeKey('5'));
    await user.click(degreeKey('3'));
    expect(screen.getByText(en['exercise.wrong'])).toBeInTheDocument();
    expect(compare()).toBeNull();
    expect(retry()).toBeNull();
  });

  it('offers neither after a missed chord', async () => {
    seedFunctional({ chord: 1 });
    functionalQuestions.push(fc('5'));
    const user = await start();
    const keys = within(screen.getByRole('group', { name: en['functional.chord.group'] })).getAllByRole('button');
    await user.click(keys[0]!);
    expect(screen.getByText(en['exercise.wrong'])).toBeInTheDocument();
    expect(compare()).toBeNull();
    expect(retry()).toBeNull();
  });
});
