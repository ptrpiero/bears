import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { selectDegrees, degreeKey, degreesStart, renderApp } from '../../../test/app';
import {
  LEVEL_DOWN_MIN_WRONG,
  LEVEL_DOWN_WINDOW,
  loadFunctional,
  MASTERY_MIN_RIGHT,
  rightAnswer,
  wrongAnswer,
} from '../../../test/functional';
import { fq, functionalQuestions } from '../../../test/functionalQuestions';
import { en, t } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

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
  });

  it('names the mode when the lower level is of the other mode (5 offers 4, major)', async () => {
    seedFunctional({
      level: 5,
      answers: [
        ...Array.from({ length: LEVEL_DOWN_WINDOW - LEVEL_DOWN_MIN_WRONG + 1 }, () => ({ ...rightAnswer('5'), mode: 'minor' as const })),
        ...Array.from({ length: LEVEL_DOWN_MIN_WRONG - 1 }, () => ({ ...wrongAnswer('2', '1'), mode: 'minor' as const })),
      ],
    });
    functionalQuestions.push(fq('2', { mode: 'minor' }));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestionMode', { n: 4, mode: en['functional.mode.major'] }));
    expect(accept(4)).toBeInTheDocument();
  });

  for (const [level, lower] of [
    [7, 4],
    [8, 7],
  ] as const) {
    it(`offers the major level ${lower} from the chromatic level ${level}, without a mode word, never the minor level 6`, async () => {
      seedFunctional({
        level,
        answers: [
          ...Array.from({ length: LEVEL_DOWN_WINDOW - LEVEL_DOWN_MIN_WRONG + 1 }, () => rightAnswer('5')),
          ...Array.from({ length: LEVEL_DOWN_MIN_WRONG - 1 }, () => wrongAnswer('#4', '4')),
        ],
      });
      functionalQuestions.push(fq('#4'));
      const { user } = renderApp();
      selectDegrees();
      await user.click(degreesStart());
      await user.click(degreeKey('4'));
      expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: lower }));
      expect(accept(6)).toBeNull();
      await user.click(accept(lower) as HTMLElement);
      expect(loadFunctional().level).toBe(lower);
    });
  }

  it('appears after the answer that makes the minimum number of wrong ones, not before', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'), fq('3'));
    const { user } = renderApp();
    selectDegrees();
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
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    expect(banner()).toBeNull();
  });

  it('accepting saves the lower level and starts a new round there', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    selectDegrees();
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
    selectDegrees();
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
    selectDegrees();
    await second.user.click(degreesStart());
    await second.user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
  });

  it('is not offered at level 1, nor for errors made at another level', async () => {
    seedFunctional({ level: 1, answers: Array.from({ length: LEVEL_DOWN_WINDOW }, () => wrongAnswer('3', '1')) });
    functionalQuestions.push(fq('3'));
    const one = renderApp();
    selectDegrees();
    await one.user.click(degreesStart());
    await one.user.click(degreeKey('1'));
    expect(banner()).toBeNull();
    one.unmount();

    seedFunctional({ level: 2, answers: Array.from({ length: LEVEL_DOWN_WINDOW }, () => ({ ...wrongAnswer('3', '1'), level: 1 })) });
    functionalQuestions.push(fq('3'));
    const two = renderApp();
    selectDegrees();
    await two.user.click(degreesStart());
    await two.user.click(degreeKey('1'));
    expect(banner()).toBeNull();
  });

  it('accepting and answering a round at the lower level offers nothing, and old errors at the higher level stay out of sight', async () => {
    seedStruggling(LEVEL_DOWN_MIN_WRONG - 1);
    functionalQuestions.push(fq('3'), fq('3'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    await user.click(accept(1) as HTMLElement);
    await user.click(degreeKey('1'));
    expect(banner()).toBeNull();
  });

  it('wins over a pending level-up and never shows together with it', async () => {
    // Level 2 mastered (every degree right, then one miss each on four degrees) and the 5th miss of the last 8 is the live one.
    const degrees = ['1', '2', '3', '4', '5'] as const;
    seedFunctional({
      level: 2,
      answers: [
        ...Array.from({ length: Math.max(MASTERY_MIN_RIGHT, LEVEL_DOWN_WINDOW) }, () => degrees.map((d) => rightAnswer(d))).flat(),
        ...degrees.slice(0, LEVEL_DOWN_MIN_WRONG - 1).map((d, i) => wrongAnswer(d, degrees[i + 1] as (typeof degrees)[number])),
      ],
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(accept(3)).toBeNull();
  });

  it('"Stay here" on the lower level does not hide a later level-up at that level', async () => {
    const degrees = ['1', '2', '3', '4', '5'] as const;
    seedFunctional({
      level: 2,
      answers: [
        ...Array.from({ length: Math.max(MASTERY_MIN_RIGHT, LEVEL_DOWN_WINDOW) }, () => degrees.map((d) => rightAnswer(d))).flat(),
        ...degrees.slice(0, LEVEL_DOWN_MIN_WRONG - 1).map((d, i) => wrongAnswer(d, degrees[i + 1] as (typeof degrees)[number])),
      ],
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('1'));
    await user.click(stay() as HTMLElement);
    // The lower level is declined; the level-up it was hiding is now on offer, for it was never declined.
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 3 }));
  });

  it('"Stay here" on the level-up does not hide a later lower-level offer', async () => {
    const degrees = ['1', '2', '3', '4', '5'] as const;
    seedFunctional({
      level: 2,
      answers: Array.from({ length: Math.max(MASTERY_MIN_RIGHT, LEVEL_DOWN_WINDOW) }, () => degrees.map((d) => rightAnswer(d))).flat(),
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 3 }));
    await user.click(stay() as HTMLElement);
    expect(banner()).toBeNull();

    for (let i = 0; i < LEVEL_DOWN_MIN_WRONG; i++) {
      functionalQuestions.push(fq('3'));
      await user.click(next());
      await user.click(degreeKey('1'));
    }
    expect(banner()).toHaveTextContent(t('exercise.suggestion', { n: 1 }));
  });
});
