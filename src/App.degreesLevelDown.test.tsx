import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { degreeKey, degreesStart, renderApp } from './test/app';
import {
  LEVEL_DOWN_MIN_WRONG,
  LEVEL_DOWN_WINDOW,
  loadFunctional,
  MASTERY_MIN_ANSWERS,
  MASTERY_MIN_RIGHT,
  rightAnswer,
  wrongAnswer,
} from './test/functional';
import { fq, functionalQuestions } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noteButton = () => button(new RegExp(`^${en['functional.note']}`));
const next = () => button(new RegExp(en['exercise.next']));
const banner = () => screen.queryByRole('status');
const accept = (n: number) => screen.queryByRole('button', { name: t('exercise.suggestionAccept', { n }) });
const stay = () => screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] });

/** Level 2 with a full window of answers, the last `wrongBefore` of them wrong (asked 3, answered 1). */
function seedStruggling(wrongBefore: number): void {
  seedFunctional({
    level: 2,
    answers: [
      ...Array.from({ length: LEVEL_DOWN_WINDOW - wrongBefore }, () => rightAnswer('5')),
      ...Array.from({ length: wrongBefore }, () => wrongAnswer('3', '1')),
    ],
  });
}

describe('Degrees level-down suggestion', () => {
  beforeEach(() => {
    seedSettings({});
    seedFeatures({ degrees: true });
  });

  it('appears after the answer that makes the minimum number of wrong ones, not before', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'), fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    expect(banner()).toBeNull();

    await user.click(degreeKey('3'));
    expect(banner()).toBeNull();
    await user.click(next());
    await user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
    expect(accept(1)).toBeInTheDocument();
    expect(stay()).toBeInTheDocument();

    await user.click(next());
    expect(banner()).toBeNull();
  });

  it('does not show with one error short of the minimum', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 2);
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    expect(banner()).toBeNull();
  });

  it('accepting saves the lower level and starts a new round there', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    await user.click(accept(1) as HTMLElement);

    expect(loadFunctional().level).toBe(1);
    expect(functionalQuestions.lastCall().level).toBe(1);
    expect(screen.getByText(t('level.n', { n: 1 }))).toBeInTheDocument();
    expect(banner()).toBeNull();
    expect(noteButton()).toHaveFocus();
    expect(degreeKey('3')).toBeEnabled();
    expect(screen.queryByRole('button', { name: new RegExp(`^${t('functional.degree', { degree: '2' })}`) })).toBeNull();
  });

  it('"Stay here" hides it for that level until reload, and the focus stays in the exercise', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'), fq('3'));
    const first = renderApp();
    await first.user.click(degreesStart());
    await first.user.click(degreeKey('1'));
    await first.user.click(stay() as HTMLElement);
    expect(banner()).toBeNull();
    expect(next()).toHaveFocus();
    expect(loadFunctional().level).toBe(2);

    await first.user.click(next());
    await first.user.click(degreeKey('1'));
    expect(banner()).toBeNull();
    first.unmount();

    functionalQuestions.push(fq('3'));
    const second = renderApp();
    await second.user.click(degreesStart());
    await second.user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
  });

  it('is not offered at level 1, nor for errors made at another level', async () => {
    seedFunctional({ level: 1, answers: Array.from({ length: LEVEL_DOWN_WINDOW }, () => wrongAnswer('3', '1')) });
    functionalQuestions.push(fq('3'));
    const one = renderApp();
    await one.user.click(degreesStart());
    await one.user.click(degreeKey('1'));
    expect(banner()).toBeNull();
    one.unmount();

    seedFunctional({ level: 2, answers: Array.from({ length: LEVEL_DOWN_WINDOW }, () => ({ ...wrongAnswer('3', '1'), level: 1 })) });
    functionalQuestions.push(fq('3'));
    const two = renderApp();
    await two.user.click(degreesStart());
    await two.user.click(degreeKey('1'));
    expect(banner()).toBeNull();
  });

  it('wins over the level-up and never shows together with it', async () => {
    // Level 1 mastered and level 2 struggling, both at once: only the lower level is offered.
    const rounds = Math.max(MASTERY_MIN_RIGHT, Math.ceil(MASTERY_MIN_ANSWERS / 3));
    seedFunctional({
      level: 2,
      answers: [
        ...Array.from({ length: rounds }, () => (['1', '3', '5'] as const).map((d) => rightAnswer(d))).flat(),
        ...Array.from({ length: LEVEL_DOWN_MIN_WRONG - 1 }, () => wrongAnswer('3', '1')),
      ],
    });
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(accept(3)).toBeNull();
  });
});
