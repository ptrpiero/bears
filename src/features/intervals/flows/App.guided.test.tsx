import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { INTRO_ROUNDS } from '../../../shared/logic/intro';
import { CONFUSED_MIN, practiceTotals, type Attempt } from '../../../core/intervals/logic/stats';
import { ADAPTIVE_KEY, loadSettings, loadStats, STATS_KEY } from '../../../core/storage/storage';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { answerButton, degreesStart, dialog, headerButton, homePage, renderApp, selectDegrees, trainingStart } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, escapeRegExp, t } from '../../../test/i18n';
import { mic } from '../../../test/mic';
import { question, questions } from '../../../test/questions';
import { seedFunctional, seedSettings, seedStats, TEST_NOW } from '../../../test/seed';
import { SET_SIZE } from '../logic/set';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const training = () => within(homePage(en['pager.train']));
const next = () => button(new RegExp(en['exercise.next']));
const startSet = () => button(t('start.set', { n: SET_SIZE }));
const compare = (a: IntervalId, b: IntervalId) => button(t('exercise.comparePair', { a: t(`interval.${a}.name`), b: t(`interval.${b}.name`) }));
const retry = () => button(new RegExp(`^${en['sing.retry']}`));
const listened = () => practiceTotals(loadStats(), 'choose').attempts;
const count = (key: 'set.correct' | 'set.attempted' | 'set.skipped') => screen.getByText(en[key]).parentElement;

async function miss(user: UserEvent, asked: IntervalId, chosen: IntervalId): Promise<void> {
  questions.push(question(asked, 60));
  await user.click(trainingStart());
  await user.click(answerButton(chosen));
}

beforeEach(() => {
  seedSettings({ level: 1 });
});

describe('hearing the level before Start', () => {
  it('plays every interval from one note and asks a short unscored question, storing nothing', async () => {
    const { user } = renderApp();
    await user.click(button(en['start.examples']));
    const sheet = within(dialog(en['start.examples']));
    const row = (id: IntervalId) => sheet.getByRole('button', { name: new RegExp(`^${escapeRegExp(t(`interval.${id}.name`))}`) });
    await user.click(row('M3'));
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, 'ascending', expect.anything());
    await user.click(row('P8'));
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 72, 'ascending', expect.anything());

    questions.push(question('P5', 55));
    await user.click(sheet.getByRole('button', { name: new RegExp(en['placement.start']) }));
    expect(engine.playInterval).toHaveBeenLastCalledWith(55, 62, 'ascending', expect.anything());
    await user.click(row('M3'));
    expect(sheet.getByRole('status')).toHaveTextContent(`${en['exercise.wrong']} ${en['interval.P5.name']}`);
    await user.click(sheet.getByRole('button', { name: en['common.close'] }));
    expect(localStorage.getItem(STATS_KEY)).toBeNull();
    expect(localStorage.getItem(ADAPTIVE_KEY)).toBeNull();
  });

  it('does not cut the first question short when Start replaces the home', async () => {
    const { user } = renderApp();
    await user.click(trainingStart());
    const played = engine.playInterval.mock.invocationCallOrder[0]!;
    expect(engine.stopAll.mock.invocationCallOrder.every((call) => call < played)).toBe(true);
  });
});

describe('after a miss', () => {
  it('compares the two intervals from the same note, the chosen one first', async () => {
    const { user } = renderApp();
    await miss(user, 'M3', 'P8');
    await user.click(compare('P8', 'M3'));
    const notes = engine.playSchedule.mock.calls.at(-1)?.[0] ?? [];
    expect(notes.map((n) => n.midi)).toEqual([60, 72, 60, 64]);
    expect(notes.map((n) => n.at)).toEqual([...notes.map((n) => n.at)].sort((a, b) => a - b));
    expect(listened()).toBe(1);
  });

  it('asks the pair again on another note without scoring it, and keeps the miss', async () => {
    const { user } = renderApp();
    await miss(user, 'M3', 'P8');
    const stats = localStorage.getItem(STATS_KEY);
    const adaptive = localStorage.getItem(ADAPTIVE_KEY);
    questions.push(question('P8', 62));
    await user.click(retry());
    expect(questions.lastCall()).toMatchObject({ intervals: ['M3', 'P8'], previousStart: 60 });
    expect(screen.getByText(en['exercise.unscored'])).toBeInTheDocument();
    await user.click(answerButton('P8'));
    expect(localStorage.getItem(STATS_KEY)).toBe(stats);
    expect(localStorage.getItem(ADAPTIVE_KEY)).toBe(adaptive);
    await user.click(next());
    expect(screen.queryByText(en['exercise.unscored'])).not.toBeInTheDocument();
    expect(screen.getByText('0/1', { exact: false })).toBeInTheDocument();
  });

  it('offers neither after a right answer', async () => {
    const { user } = renderApp();
    await miss(user, 'M3', 'M3');
    expect(retry).toThrow();
    expect(() => compare('M3', 'M3')).toThrow();
  });
});

describe('the first rounds', () => {
  const past = (n: number): Attempt[] => Array.from({ length: n }, () => ({ practice: 'choose', intervalId: 'M3', correct: true, direction: 'ascending', level: 1, date: TEST_NOW }));

  it('say that the question can be replayed, then no more', async () => {
    seedStats(past(INTRO_ROUNDS - 1));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(screen.getByText(en['exercise.replayHint'])).toBeInTheDocument();
    await user.click(answerButton('M3'));
    await user.click(next());
    expect(screen.queryByText(en['exercise.replayHint'])).not.toBeInTheDocument();
  });
});

describe('a set of questions', () => {
  it('counts answers and skips, then offers the pair mixed up, unscored', async () => {
    const { user } = renderApp();
    questions.push(question('M3', 60), question('P5', 61), question('M3', 62), question('M3', 63), question('P8', 64));
    await user.click(startSet());
    expect(screen.getByText(t('placement.ear.progress', { n: 1, total: SET_SIZE }))).toBeInTheDocument();
    await user.click(answerButton('M3'));
    await user.click(next());
    await user.click(button(en['exercise.skip']));
    for (const chosen of ['P8', 'P8', 'M3'] as const) {
      await user.click(answerButton(chosen));
      await user.click(next());
    }
    expect(screen.getByRole('heading', { name: en['set.title'] })).toHaveFocus();
    expect(count('set.correct')).toHaveTextContent('1');
    expect(count('set.attempted')).toHaveTextContent('4');
    expect(count('set.skipped')).toHaveTextContent('1');
    expect(listened()).toBe(4);

    await user.click(button(t('set.review', { a: en['interval.P8.short'], b: en['interval.M3.short'] })));
    expect([...questions.lastCall().intervals].sort()).toEqual(['M3', 'P8']);
    expect(within(screen.getByRole('group', { name: en['answers.group'] })).getAllByRole('button')).toHaveLength(2);
    await user.click(answerButton('M3'));
    expect(listened()).toBe(4);
  });

  it('opens from the pair in Stats, also while a Degrees exercise runs', async () => {
    seedStats(Array.from({ length: CONFUSED_MIN }, () => ({ practice: 'choose', intervalId: 'M3', correct: false, chosen: 'P8', direction: 'ascending', level: 1, date: TEST_NOW })));
    seedFunctional();
    const { user } = renderApp();
    selectDegrees();
    await user.click(degreesStart());
    await user.click(headerButton(en['stats.open']));
    const stats = within(dialog(en['stats.title']));
    await user.click(stats.getByRole('radio', { name: en['stats.section.intervals'] }));
    await user.click(stats.getByRole('button', { name: t('set.review', { a: en['interval.M3.short'], b: en['interval.P8.short'] }) }));
    expect(screen.queryByRole('dialog', { name: en['stats.title'] })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: en['exercise.question'] })).toBeInTheDocument();
    expect([...questions.lastCall().intervals].sort()).toEqual(['M3', 'P8']);
  });
});

describe('the voice', () => {
  it.each(['intervals', 'degrees'] as const)('is asked at the first Start in Sing, not before, and only once (%s)', async (domain) => {
    seedSettings({ practice: 'sing', voiceSet: false, trainingDomain: domain });
    seedFunctional({ practice: 'sing' });
    const { user } = renderApp();
    await user.click(training().getByRole('button', { name: en['start.begin'] }));
    expect(screen.getByRole('heading', { name: en['onboarding.voice'] })).toHaveFocus();
    expect(mic.starts).toBe(0);
    await user.click(screen.getByRole('checkbox', { name: new RegExp(`^${en['voice.A.name']}`) }));
    await user.click(button(en['onboarding.next']));
    expect(loadSettings()).toMatchObject({ voices: ['S', 'A'], voiceSet: true });
    await user.click(training().getByRole('button', { name: en['start.begin'] }));
    expect(mic.starts).toBe(1);
  });
});

it('writes the full interval names when asked to', async () => {
  seedSettings({ level: 4, intervalNames: 'full' });
  const { user } = renderApp();
  await user.click(trainingStart());
  const answers = within(screen.getByRole('group', { name: en['answers.group'] }));
  expect(answers.getAllByText(en['interval.m2.name']).length).toBeGreaterThan(0);
  expect(answers.queryByText(en['interval.m2.short'])).not.toBeInTheDocument();
});
