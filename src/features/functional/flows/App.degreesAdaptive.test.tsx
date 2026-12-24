import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seededRng } from '../../../test/rng';
import { selectDegrees, degreeKey, degreesStart, dialog, headerButton, renderApp } from '../../../test/app';
import {
  ADAPTIVE_ALPHA,
  ADAPTIVE_PRIOR,
  adaptiveKey,
  adaptiveScoreOf,
  CONFUSION_LAST,
  FUNCTIONAL_LEVELS,
  loadFunctional,
  MAX_DEGREE_REPEATS,
  rightAnswer,
  wrongAnswer,
} from '../../../test/functional';
import { fq, functionalQuestions } from '../../../test/functionalQuestions';
import { en } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

/** Next once answered, Skip before. */
const next = () => screen.queryByRole('button', { name: en['exercise.next'] }) ?? screen.getByRole('button', { name: en['exercise.skip'] });
/** The degrees the app asked the generator to bring back for its latest question. */
const forced = () => functionalQuestions.lastCall().selection?.forced ?? [];

const LEVEL = 2;
const LEVEL_DEGREES: readonly string[] = FUNCTIONAL_LEVELS[LEVEL].degrees;

describe('Degrees adaptive selection', () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    seedSettings({});
  });

  it('stores the error score and the confusion of an answer in the functional key', async () => {
    seedFunctional({ level: LEVEL });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    expect(loadFunctional().adaptive).toBeUndefined();

    await user.click(degreeKey('5'));
    const adaptive = loadFunctional().adaptive;
    expect(adaptive?.scores[adaptiveKey('major', '3')]).toBeCloseTo((1 - ADAPTIVE_ALPHA) * ADAPTIVE_PRIOR + ADAPTIVE_ALPHA);
    expect(Object.values(adaptive?.confusion ?? {})).toHaveLength(1);
  });

  it('starts from the recent log when the stored data has no adaptive field', async () => {
    seedFunctional({ level: LEVEL, answers: [wrongAnswer('3', '5'), wrongAnswer('3', '5')], adaptive: false });
    expect(loadFunctional().adaptive).toBeUndefined();
    functionalQuestions.push(fq('1'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    const adaptive = loadFunctional().adaptive;
    expect(adaptive).toBeDefined();
    // Two misses from the log, kept by the new answer.
    expect(adaptiveScoreOf(adaptive!, 'major', '3')).toBeGreaterThan(ADAPTIVE_PRIOR);
  });

  it.each(Array.from({ length: 15 }, (_, i) => i + 1))('brings back the degree answered, then the one asked, within a few rounds, inside the level (seed %i)', async (seed) => {
    vi.spyOn(Math, 'random').mockImplementation(seededRng(seed));
    seedFunctional({ level: LEVEL });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    let backY = 0;
    let backX = 0;
    for (let round = 1; round <= CONFUSION_LAST && !backX; round++) {
      await user.click(next());
      const [first] = forced();
      // The generator honours the first forced degree unless it was just asked the most times in a row (that round
      // is skipped: the entry stays planned, and the degree has just come back by chance); answering it right settles its entry.
      const lately = functionalQuestions.lastCall().recent.slice(-MAX_DEGREE_REPEATS);
      if (lately.length === MAX_DEGREE_REPEATS && lately.every((d) => d === first)) {
        if (first === '3' && backY) backX = round;
        continue;
      }
      if (first === '5' && !backY) {
        backY = round;
        await user.click(degreeKey('5'));
      } else if (first === '3' && backY) {
        backX = round;
        await user.click(degreeKey('3'));
      }
    }
    expect(backY).toBeGreaterThan(0);
    expect(backX).toBeGreaterThan(backY);
    for (const call of functionalQuestions.calls) {
      expect(call.level).toBe(LEVEL);
      for (const degree of call.selection?.forced ?? []) expect(LEVEL_DEGREES).toContain(degree);
    }
  });

  it.each([1, 2, 3, 4, 5, 6])('consumes a scheduled degree when its round is skipped: it is not forced again (seed %i)', async (seed) => {
    vi.spyOn(Math, 'random').mockImplementation(seededRng(seed));
    seedFunctional({ level: LEVEL });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    for (let round = 1; round <= CONFUSION_LAST && !forced().includes('5'); round++) await user.click(next());
    expect(forced()[0]).toBe('5');
    // The generator could not ask it twice more in a row: the entry then stays planned.
    const lately = functionalQuestions.lastCall().recent.slice(-MAX_DEGREE_REPEATS);
    if (lately.length === MAX_DEGREE_REPEATS && lately.every((d) => d === '5')) return;
    await user.click(next());
    expect(forced()).not.toContain('5');
  });

  it('forgets the planned confusions when the statistics are reset after the exercise', async () => {
    seedFunctional({ level: LEVEL });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));

    await user.click(headerButton(en['stats.open']));
    await user.click(screen.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    await user.click(screen.getByRole('button', { name: en['stats.close'] }));
    expect(loadFunctional().adaptive).toBeUndefined();

    const callsBefore = functionalQuestions.calls.length;
    await user.click(degreesStart());
    for (let round = 1; round <= CONFUSION_LAST; round++) {
      await user.click(next());
      expect(forced()).toEqual([]);
    }
    expect(functionalQuestions.calls.length).toBeGreaterThan(callsBefore);
  });

  it('is cleared by the statistics reset, which keeps the level', async () => {
    seedFunctional({ level: 3, answers: [rightAnswer('5'), wrongAnswer('4', '5')] });
    expect(loadFunctional().adaptive).toBeDefined();
    const { user } = renderApp();
    selectDegrees();
    await user.click(headerButton(en['stats.open']));
    await user.click(screen.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    const after = loadFunctional();
    expect(after.adaptive).toBeUndefined();
    expect(after.level).toBe(3);
  });
});
