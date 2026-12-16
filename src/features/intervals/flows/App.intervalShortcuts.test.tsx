import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { intervalsForLevel } from '../../../core/intervals/logic/levels';
import { loadAdaptive, loadStats } from '../../../core/storage/storage';
import { headerButton, renderApp, trainingStart } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en } from '../../../test/i18n';
import { question, questions } from '../../../test/questions';
import { seedSettings } from '../../../test/seed';

const button = (name: string) => screen.getByRole('button', { name: new RegExp(name) });
const choices = () => within(screen.getByRole('group', { name: en['answers.group'] })).getAllByRole('button');

it.each([true, false])('focus follows Start, answer, Next and Skip with autoPlay %s', async (autoPlay) => {
  seedSettings({ autoPlay, level: 1 });
  questions.push(question('P5', 60), question('M3', 55));
  const { user } = renderApp();
  await user.click(trainingStart());
  const play = button(autoPlay ? en['exercise.replay'] : en['exercise.play']);
  expect(play).toHaveFocus();
  expect(play).toHaveAttribute('aria-keyshortcuts', 'R');
  expect(button(en['exercise.skip'])).toHaveAttribute('aria-keyshortcuts', 'N');
  await user.keyboard('02');
  expect(screen.getByText(en['exercise.correct'])).toBeInTheDocument();
  expect(button(en['exercise.next'])).toHaveFocus();
  expect(button(en['exercise.next'])).toHaveAttribute('aria-keyshortcuts', 'N');
  await user.keyboard('{Enter}');
  expect(play).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(questions.calls).toHaveLength(2);
  expect(engine.playInterval).toHaveBeenLastCalledWith(55, 59, 'ascending', expect.anything());
  await user.keyboard('N');
  expect(questions.calls).toHaveLength(3);
  expect(play).toHaveFocus();
});

it('answers in display order, then compares without changing the verdict or scores', async () => {
  seedSettings({ level: 1, autoPlay: true });
  questions.push(question('P5', 60, 'descending'));
  const { user } = renderApp();
  await user.click(trainingStart());
  const buttons = choices();
  const play = button(en['exercise.replay']);
  fireEvent.keyDown(play, { key: '&', code: 'Digit1' });
  expect(screen.getByText(en['exercise.wrong'])).toBeInTheDocument();
  expect(screen.getByRole('group', { name: en['answers.compare'] })).toBeInTheDocument();
  expect(engine.playInterval).toHaveBeenCalledTimes(2);
  expect(engine.playInterval).toHaveBeenLastCalledWith(60, 53, 'descending', expect.anything());
  fireEvent.click(buttons[0]!, { detail: 2 });
  expect(engine.playInterval).toHaveBeenCalledTimes(2);
  const saved = [loadStats(), loadAdaptive()];
  await user.keyboard('3');
  expect(engine.playInterval).toHaveBeenLastCalledWith(60, 48, 'descending', expect.anything());
  expect(button(en['exercise.next'])).toHaveFocus();
  await user.keyboard('R');
  expect(engine.playInterval).toHaveBeenLastCalledWith(60, 53, 'descending', expect.anything());
  await user.click(buttons[0]!);
  expect(engine.playInterval).toHaveBeenLastCalledWith(60, 56, 'descending', expect.anything());
  expect([loadStats(), loadAdaptive()]).toEqual(saved);
});

it('0 picks the tenth answer and further buttons stay reachable by Tab', async () => {
  seedSettings({ level: 4, autoPlay: false });
  questions.push(question(intervalsForLevel(4)[9]!, 60));
  const { user } = renderApp();
  await user.click(trainingStart());
  const buttons = choices();
  expect(buttons[9]).toHaveAttribute('aria-keyshortcuts', '0');
  expect(buttons[10]).not.toHaveAttribute('aria-keyshortcuts');
  await user.keyboard('0');
  expect(screen.getByText(en['exercise.correct'])).toBeInTheDocument();
  await user.tab({ shift: true });
  expect(buttons.at(-1)).toHaveFocus();
});

it('leaves modified, held, cancelled, field, dialog and outside keys alone', async () => {
  seedSettings({ autoPlay: false });
  const { user } = renderApp();
  await user.click(trainingStart());
  const play = button(en['exercise.play']);
  await user.keyboard('{Control>}r{/Control}{Alt>}1{/Alt}{Meta>}n{/Meta}');
  fireEvent.keyDown(play, { key: '1', repeat: true });
  const cancelled = new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true });
  cancelled.preventDefault();
  fireEvent(play, cancelled);
  for (const tag of ['input', 'textarea', 'select', 'div', 'dialog']) {
    const field = document.createElement(tag);
    if (tag === 'div') field.setAttribute('contenteditable', 'true');
    play.parentElement!.append(field);
    expect(fireEvent.keyDown(field, { key: '1' })).toBe(true);
    field.remove();
  }
  play.blur();
  await user.keyboard('1rn');
  const settings = headerButton(en['app.settings']);
  settings.focus();
  await user.keyboard('1rn');
  await user.click(settings);
  expect(fireEvent.keyDown(play, { key: '1' })).toBe(true);
  expect(engine.playInterval).not.toHaveBeenCalled();
  expect(questions.calls).toHaveLength(1);
  expect(loadStats().days).toEqual({});
});
