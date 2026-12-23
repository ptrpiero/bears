import { AUDIBLE_MIN_MIDI } from '../src/core/audio/envelope';
import { midiToFrequency } from '../src/shared/audio/midi';
import { START_MIN } from '../src/core/intervals/logic/question';
import { intervalsForLevel } from '../src/core/intervals/logic/levels';
import { test, expect } from './fixtures';
import { en, escapeRegExp, t, templatePattern } from './helpers';
import { home } from './pages/home';

test('listening: answer, feedback, next round, streak and statistics @engines', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1 } });
  await page.goto('/');
  const h = home(page);
  await expect(page.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toHaveCount(0);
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

  await page.getByRole('button', { name: en['exercise.next'] }).click();
  await expect(feedback).toHaveCount(0);
  await expect(answers.first()).toBeEnabled();

  await page.getByRole('button', { name: en['app.homeLabel'], exact: true }).click();
  await expect(page.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toContainText('1');
  await h.headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await expect(stats.getByRole('listitem', { name: new RegExp(`^${escapeRegExp(name ?? '')}: [01] of 1$`) })).toBeVisible();
  await expect(stats.getByRole('listitem')).toHaveCount(1);
});

test('a low interval plays both notes with triangle on the real engine', async ({ page, seed }) => {
  await seed({ settings: { practice: 'choose', level: 1, mode: 'ascending', timbre: 'sine', autoPlay: true } });
  await page.goto('/');
  const oscillators = await page.evaluateHandle(() => {
    // Pick the lowest eligible root and observe the scheduled oscillators without replacing playback.
    Math.random = () => 0;
    const played: { frequency: number; type: OscillatorType }[] = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      played.push({ frequency: this.frequency.value, type: this.type });
      start.call(this, when);
    };
    return played;
  });
  await home(page).start();
  await expect.poll(() => oscillators.jsonValue()).toEqual([
    { frequency: Math.fround(midiToFrequency(START_MIN)), type: 'triangle' },
    { frequency: expect.any(Number), type: 'triangle' },
  ]);
  const [, upper] = await oscillators.jsonValue();
  expect(upper?.frequency).toBeGreaterThan(midiToFrequency(START_MIN));
  expect(upper?.frequency).toBeLessThan(midiToFrequency(AUDIBLE_MIN_MIDI));
  await expect(page.getByRole('group', { name: en['answers.group'] })).toBeVisible();
});
