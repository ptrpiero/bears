import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MASTERY_MIN_ANSWERS } from './functional/logic/mastery';
import { degreeKey, degreesStart, renderApp } from './test/app';
import { loadFunctional, rightAnswer, wrongAnswer } from './test/functional';
import { fq, functionalQuestions } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noteButton = () => button(new RegExp(`^${en['functional.note']}`));
const next = () => button(new RegExp(en['exercise.next']));
const banner = () => screen.queryByRole('status');
const accept = (n: number) => screen.queryByRole('button', { name: t('exercise.suggestionAccept', { n }) });
const stay = () => screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] });

/** Level 1 mastered: enough answers, every degree of `1 3 5` right (the 20th is right too). */
function seedMasteredLevel1(): void {
  const rounds = Math.ceil(MASTERY_MIN_ANSWERS / 3);
  seedFunctional({ answers: Array.from({ length: rounds }, () => (['1', '3', '5'] as const).map((d) => rightAnswer(d))).flat() });
}

describe('Degrees level-up suggestion', () => {
  beforeEach(() => {
    seedSettings({});
    seedFeatures({ degrees: true });
  });

  it('appears only after the round is answered, in the banner with the next level', async () => {
    seedMasteredLevel1();
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    await user.click(degreesStart());
    expect(banner()).toBeNull();

    await user.click(degreeKey('5'));
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 2 }));
    expect(accept(2)).toBeInTheDocument();
    expect(stay()).toBeInTheDocument();

    await user.click(next());
    expect(banner()).toBeNull();
  });

  it('is not offered while the level is not mastered, nor when a degree keeps being missed', async () => {
    seedFunctional({
      answers: [
        ...Array.from({ length: 10 }, () => [rightAnswer('1'), rightAnswer('5')]).flat(),
        ...Array.from({ length: 4 }, () => wrongAnswer('3', '1')),
      ],
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toBeNull();
  });

  it('is never offered at the last level', async () => {
    const all = ['1', '2', '3', '4', '5', '6', '7'] as const;
    seedFunctional({ level: 3, answers: Array.from({ length: 6 }, () => all.map((d) => rightAnswer(d))).flat() });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toBeNull();
  });

  it('accepting saves the level and starts a new round there, with the focus on Note', async () => {
    seedMasteredLevel1();
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    await user.click(accept(2) as HTMLElement);

    expect(loadFunctional().level).toBe(2);
    expect(functionalQuestions.lastCall().level).toBe(2);
    expect(screen.getByText(t('level.n', { n: 2 }))).toBeInTheDocument();
    expect(banner()).toBeNull();
    expect(noteButton()).toHaveFocus();
    expect(degreeKey('2')).toBeEnabled();
    expect(degreeKey('4')).toBeEnabled();
  });

  it('"Stay here" hides it for that level until the page is reloaded', async () => {
    seedMasteredLevel1();
    functionalQuestions.push(fq('5'), fq('3'));
    const first = renderApp();
    await first.user.click(degreesStart());
    await first.user.click(degreeKey('5'));
    await first.user.click(stay() as HTMLElement);
    expect(banner()).toBeNull();
    expect(loadFunctional().level).toBe(1);

    await first.user.click(next());
    await first.user.click(degreeKey('3'));
    expect(banner()).toBeNull();
    first.unmount();

    functionalQuestions.push(fq('1'));
    const second = renderApp();
    await second.user.click(degreesStart());
    await second.user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 2 }));
  });
});
