import { intervalsForLevel } from '../src/logic/levels';
import { test, expect } from './fixtures';
import { en, escapeRegExp, t, templatePattern } from './helpers';
import { home } from './pages/home';

test('listening: answer, feedback, next round, streak and statistics @engines', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1 } });
  await page.goto('/');
  const h = home(page);
  await expect(page.getByRole('img', { name: t('app.dayStreak.one', { n: 1 }) })).toHaveCount(0);
  await h.start();

  const answers = page.getByRole('group', { name: en['answers.group'] }).getByRole('button');
  await expect(answers).toHaveCount(intervalsForLevel(1).length);
  await answers.first().click();

  const feedback = page.getByText(templatePattern('exercise.was'));
  await expect(feedback).toBeVisible();
  const [, name] = templatePattern('exercise.was').exec((await feedback.textContent()) ?? '') ?? [];
  const names = intervalsForLevel(1).map((id) => t(`interval.${id}.name`));
  expect(names).toContain(name);
  await expect(page.getByText(new RegExp(`^(${escapeRegExp(en['exercise.correct'])}|${escapeRegExp(en['exercise.wrong'])})`))).toBeVisible();
  await expect(page.getByRole('img', { name: t('app.dayStreak.one', { n: 1 }) })).toContainText('1');

  await page.getByRole('button', { name: en['exercise.next'] }).click();
  await expect(feedback).toHaveCount(0);
  await expect(answers.first()).toBeEnabled();

  await h.headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByRole('listitem', { name: new RegExp(`^${escapeRegExp(name ?? '')}: [01] of 1$`) })).toBeVisible();
  await expect(stats.getByRole('listitem')).toHaveCount(1);
});
