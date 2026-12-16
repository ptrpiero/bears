import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import { degreesStart, renderApp, selectDegrees } from '../../../test/app';
import { loadFunctional, SING_MASTERY_ROUNDS, SING_MASTERY_SHARE, type SeedSung } from '../../../test/functional';
import { fq, functionalQuestions } from '../../../test/functionalQuestions';
import { en, t } from '../../../test/i18n';
import { singAttempt } from '../../../test/mic';
import { seedFunctional, seedSettings } from '../../../test/seed';

/** The fewest stars a round may average for the degree to count as mastered. */
const PASS = Math.ceil(SING_MASTERY_SHARE * MAX_POINTS);
/** `n` sung rounds of `degree`, each with `points` stars. */
const rounds = (degree: SeedSung['degree'], n: number, points: SeedSung['points'], extra: Partial<SeedSung> = {}): SeedSung[] =>
  Array.from({ length: n }, () => ({ degree, points, ...extra }));
const offer = (n: number) => screen.queryByText(t('exercise.levelUp', { n }));

/** Starts singing at the seeded level, asked `degree` first (in C). */
async function sing(sung: SeedSung[], degree: '1' | '3' | '5' = '5', level = 1) {
  seedFunctional({ practice: 'sing', level, sung });
  const q = fq(degree, { tonic: 60 });
  functionalQuestions.push(q);
  const { user } = renderApp();
  selectDegrees();
  await user.click(degreesStart());
  return { user, q };
}

describe('Degrees: Sing mastery offers the next level', () => {
  beforeEach(() => {
    seedSettings({ voices: ['A'] });
  });

  it('the hit that completes the last degree offers level 2; accepting sets the shared level and sings there', async () => {
    const { user, q } = await sing([
      ...rounds('1', SING_MASTERY_ROUNDS, PASS as SeedSung['points']),
      ...rounds('3', SING_MASTERY_ROUNDS, PASS as SeedSung['points']),
      ...rounds('5', SING_MASTERY_ROUNDS - 1, PASS as SeedSung['points']),
    ]);
    expect(offer(2)).not.toBeInTheDocument();
    await singAttempt(user, q.midi);
    expect(offer(2)).toBeInTheDocument();

    functionalQuestions.push(fq('2', { tonic: 62 }));
    await user.click(screen.getByRole('button', { name: t('exercise.suggestionAccept', { n: 2 }) }));
    expect(loadFunctional().level).toBe(2);
    expect(functionalQuestions.lastCall().level).toBe(2);
    expect(offer(2)).not.toBeInTheDocument();
  });

  it('a degree below two thirds of the stars, or with fewer rounds, masters nothing', async () => {
    const { user, q } = await sing([
      ...rounds('1', SING_MASTERY_ROUNDS, MAX_POINTS),
      ...rounds('3', SING_MASTERY_ROUNDS, MAX_POINTS),
      // Five rounds with one star less than the pass mark: the hit's three stars cannot carry them.
      ...rounds('5', SING_MASTERY_ROUNDS - 1, (PASS - 1) as SeedSung['points']),
    ]);
    await singAttempt(user, q.midi);
    expect(screen.getByText(en['sing.hit'], { selector: ':not([aria-live])' })).toBeInTheDocument();
    expect(offer(2)).not.toBeInTheDocument();
  });

  it('rounds sung at another level do not count', async () => {
    const { user, q } = await sing([
      ...rounds('1', SING_MASTERY_ROUNDS, MAX_POINTS, { level: 2 }),
      ...rounds('3', SING_MASTERY_ROUNDS, MAX_POINTS),
      ...rounds('5', SING_MASTERY_ROUNDS, MAX_POINTS),
    ]);
    await singAttempt(user, q.midi);
    expect(offer(2)).not.toBeInTheDocument();
  });

  it('"Stay here" hides the offer for the rest of the session', async () => {
    const mastered = [...rounds('1', SING_MASTERY_ROUNDS, MAX_POINTS), ...rounds('3', SING_MASTERY_ROUNDS, MAX_POINTS), ...rounds('5', SING_MASTERY_ROUNDS, MAX_POINTS)];
    const { user, q } = await sing(mastered);
    // Never in the middle of a round.
    expect(offer(2)).not.toBeInTheDocument();
    await singAttempt(user, q.midi);
    expect(offer(2)).toBeInTheDocument();
    functionalQuestions.push(fq('3', { tonic: 62 }));
    await user.click(screen.getByRole('button', { name: en['exercise.suggestionDismiss'] }));
    expect(offer(2)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: new RegExp(en['exercise.next']) }));
    await singAttempt(user, fq('3', { tonic: 62 }).midi);
    expect(offer(2)).not.toBeInTheDocument();
    expect(loadFunctional().level).toBe(1);
  });

  it('level 6 (minor) offers level 7 naming the mode', async () => {
    const minor = (['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'] as const).flatMap((d) => rounds(d, SING_MASTERY_ROUNDS, MAX_POINTS, { mode: 'minor' }));
    seedFunctional({ practice: 'sing', level: 6, sung: minor });
    const q = fq('b3', { tonic: 57, mode: 'minor' });
    functionalQuestions.push(q);
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await singAttempt(user, q.midi);
    expect(screen.getByText(t('exercise.levelUpMode', { n: 7, mode: en['functional.mode.major'] }))).toBeInTheDocument();
  });
});
