import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { degreeKey, degreesStart, dialog, headerButton, renderApp } from './test/app';
import {
  ADAPTIVE_ALPHA,
  ADAPTIVE_PRIOR,
  adaptiveKey,
  adaptiveScoreOf,
  CONFUSION_LAST,
  FUNCTIONAL_KEY,
  loadFunctional,
  rightAnswer,
  wrongAnswer,
} from './test/functional';
import { fq, functionalQuestions } from './test/functionalQuestions';
import { en } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const next = () => screen.getByRole('button', { name: new RegExp(`${en['exercise.next']}|${en['exercise.skip']}`) });

/** Removes the adaptive field from the stored data, as a file saved before the field existed lacks it. */
function dropStoredAdaptive(): void {
  const stored = JSON.parse(window.localStorage.getItem(FUNCTIONAL_KEY) as string) as { data: Record<string, unknown> };
  delete stored.data.adaptive;
  window.localStorage.setItem(FUNCTIONAL_KEY, JSON.stringify(stored));
}

describe('Degrees adaptive selection', () => {
  beforeEach(() => {
    seedSettings({});
    seedFeatures({ degrees: true });
  });

  it('stores the error score and the confusion of an answer in the functional key', async () => {
    seedFunctional({ level: 2 });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    expect(loadFunctional().adaptive).toBeUndefined();

    await user.click(degreeKey('5'));
    const adaptive = loadFunctional().adaptive;
    expect(adaptive?.scores[adaptiveKey('major', '3')]).toBeCloseTo((1 - ADAPTIVE_ALPHA) * ADAPTIVE_PRIOR + ADAPTIVE_ALPHA);
    expect(Object.values(adaptive?.confusion ?? {})).toHaveLength(1);
  });

  it('starts from the recent log when the stored data has no adaptive field', async () => {
    seedFunctional({ level: 2, answers: [wrongAnswer('3', '5'), wrongAnswer('3', '5')] });
    dropStoredAdaptive();
    expect(loadFunctional().adaptive).toBeUndefined();
    functionalQuestions.push(fq('1'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    const adaptive = loadFunctional().adaptive;
    expect(adaptive).toBeDefined();
    // Two misses from the log, kept by the new answer.
    expect(adaptiveScoreOf(adaptive!, 'major', '3')).toBeGreaterThan(ADAPTIVE_PRIOR);
  });

  it('brings back the degree answered and the one asked within a few rounds, inside the level', async () => {
    seedFunctional({ level: 2 });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    // Skip through the next rounds: the call of round k + 1 carries round k's question as `previous`.
    for (let i = 0; i < CONFUSION_LAST + 1; i++) await user.click(next());
    const calls = functionalQuestions.calls;
    const asked = calls.slice(2, 2 + CONFUSION_LAST).map((call) => call.previous?.degree);
    expect(asked).toContain('5');
    expect(asked).toContain('3');
    for (const call of calls) expect(call.level).toBe(2);
    for (const degree of asked) expect(['1', '2', '3', '4', '5']).toContain(degree);
  });

  it('is cleared by the statistics reset, which keeps the level', async () => {
    seedFunctional({ level: 3, answers: [rightAnswer('5'), wrongAnswer('4', '5')] });
    expect(loadFunctional().adaptive).toBeDefined();
    const { user } = renderApp();
    await user.click(headerButton(en['stats.open']));
    await user.click(screen.getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    const after = loadFunctional();
    expect(after.adaptive).toBeUndefined();
    expect(after.level).toBe(3);
  });
});
