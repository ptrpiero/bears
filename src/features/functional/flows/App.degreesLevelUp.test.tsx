import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { selectDegrees, degreeKey, degreesStart, renderApp } from '../../../test/app';
import { FUNCTIONAL_LEVELS, loadFunctional, MASTERY_MIN_ANSWERS, MASTERY_MIN_PER_POSITION, MASTERY_MIN_RIGHT, MASTERY_WINDOW, rightAnswer, wrongAnswer } from '../../../test/functional';
import { fq, functionalQuestions } from '../../../test/functionalQuestions';
import { en, t } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

const LEVEL_1 = ['1', '3', '5'] as const;
const LEVEL_3 = ['1', '2', '3', '4', '5', '6', '7'] as const;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noteButton = () => button(new RegExp(`^${en['functional.note']}`));
const next = () => button(new RegExp(en['exercise.next']));
const banner = () => screen.queryByRole('status');
const accept = (n: number) => screen.queryByRole('button', { name: t('exercise.suggestionAccept', { n }) });
const stay = () => screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] });

/** Level 1 mastered: enough answers, and enough right ones of every degree of `1 3 5`. */
function seedMasteredLevel1(): void {
  const rounds = Math.max(MASTERY_MIN_RIGHT, Math.ceil(MASTERY_MIN_ANSWERS / LEVEL_1.length));
  seedFunctional({ answers: Array.from({ length: rounds }, () => LEVEL_1.map((d) => rightAnswer(d))).flat() });
}

describe('Degrees level-up suggestion', () => {
  beforeEach(() => {
    seedSettings({});
  });

  it('appears only after the round is answered, in the banner with the next level', async () => {
    seedMasteredLevel1();
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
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
        ...Array.from({ length: MASTERY_WINDOW }, () => [rightAnswer('1'), rightAnswer('5')]).flat(),
        ...Array.from({ length: MASTERY_WINDOW - MASTERY_MIN_RIGHT + 1 }, () => wrongAnswer('3', '1')),
      ],
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toBeNull();
  });

  it('proposes level 4 from a mastered level 3, and accepting asks the wide register', async () => {
    seedFunctional({ level: 3, answers: Array.from({ length: MASTERY_MIN_RIGHT }, () => LEVEL_3.map((d) => rightAnswer(d))).flat() });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 4 }));
    await user.click(accept(4) as HTMLElement);
    expect(loadFunctional().level).toBe(4);
    expect(functionalQuestions.lastCall().level).toBe(4);
  });

  it('proposes the first minor level from a level 4 mastered across both octaves', async () => {
    const positions = ['low', 'high'] as const;
    seedFunctional({
      level: 4,
      answers: positions.flatMap((position) =>
        Array.from({ length: Math.max(MASTERY_MIN_RIGHT, MASTERY_MIN_PER_POSITION) }, () => LEVEL_3.map((d) => ({ ...rightAnswer(d), position }))).flat(),
      ),
    });
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toHaveTextContent(t('exercise.levelUpMode', { n: 5, mode: en['functional.mode.minor'] }));
    await user.click(accept(5) as HTMLElement);
    expect(loadFunctional().level).toBe(5);
    expect(functionalQuestions.lastCall().level).toBe(5);
    expect(screen.getByText(t('functional.levelBadge', { mode: en['functional.mode.minor'], level: t('level.n', { n: 5 }) }))).toBeInTheDocument();
  });

  it('proposes level 6 from a mastered minor level 5, and the major level 7 from level 6, naming the mode', async () => {
    const minor = (degrees: (typeof FUNCTIONAL_LEVELS)[5]['degrees']) =>
      Array.from({ length: MASTERY_MIN_RIGHT }, () => degrees.map((d) => ({ ...rightAnswer(d), mode: 'minor' as const }))).flat();
    seedFunctional({ level: 5, answers: minor(FUNCTIONAL_LEVELS[5].degrees) });
    functionalQuestions.push(fq('5', { mode: 'minor' }));
    const first = renderApp();
    selectDegrees();
    await first.user.click(degreesStart());
    await first.user.click(degreeKey('5'));
    // Same mode: the plain message.
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 6 }));
    first.unmount();

    seedFunctional({ level: 6, answers: minor(FUNCTIONAL_LEVELS[6].degrees) });
    functionalQuestions.push(fq('5', { mode: 'minor' }));
    const second = renderApp();
    selectDegrees();
    await second.user.click(degreesStart());
    await second.user.click(degreeKey('5'));
    // The chromatic levels are major: the mode changes, so the offer names it.
    expect(banner()).toHaveTextContent(t('exercise.levelUpMode', { n: 7, mode: en['functional.mode.major'] }));
  });

  it('does not count major answers towards a minor level', async () => {
    seedFunctional({ level: 5, answers: Array.from({ length: MASTERY_MIN_RIGHT }, () => FUNCTIONAL_LEVELS[5].degrees.map((d) => rightAnswer(d))).flat() });
    functionalQuestions.push(fq('5', { mode: 'minor' }));
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(banner()).toBeNull();
  });

  it('accepting saves the level and starts a new round there, with the focus on Note', async () => {
    seedMasteredLevel1();
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    selectDegrees();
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
    selectDegrees();
    await first.user.click(degreesStart());
    await first.user.click(degreeKey('5'));
    await first.user.click(stay() as HTMLElement);
    expect(banner()).toBeNull();
    expect(next()).toHaveFocus();
    expect(loadFunctional().level).toBe(1);

    await first.user.click(next());
    await first.user.click(degreeKey('3'));
    expect(banner()).toBeNull();
    first.unmount();

    functionalQuestions.push(fq('1'));
    const second = renderApp();
    selectDegrees();
    await second.user.click(degreesStart());
    await second.user.click(degreeKey('1'));
    expect(banner()).toHaveTextContent(t('exercise.levelUp', { n: 2 }));
  });
});
