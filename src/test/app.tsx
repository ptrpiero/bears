import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { preloadViews } from '../shared/app/deferredViews';
import type { IntervalId } from '../core/intervals/logic/intervals';
import { degreeName, en, escapeRegExp, t } from './i18n';

// Most component tests start at a ready screen. The deferred-view tests cover the cold path.
await preloadViews();

/** Renders the whole app (settings and stats must be seeded before). */
export function renderApp() {
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, ...view };
}

/** The name of the setup chip of a Start screen when it says `value` ("Exercise: Single note · Major · Level 2"). */
export const chipName = (value: string) => new RegExp(`^${escapeRegExp(en['functional.exercise'])}: (.* · )?${escapeRegExp(value)}( ·|$)`);

/** A list of the open setup sheet, by its title ("Level", "Direction"…). */
export function setupList(title: string) {
  return within(within(dialog(en['functional.exercise'])).getByRole('radiogroup', { name: title }));
}

/** A page of the home pager, by its tab label. */
export function homePage(label: string): HTMLElement {
  return screen.getByRole('tabpanel', { name: label });
}

/** The big Start button of the Training page. */
export function trainingStart(): HTMLElement {
  return within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] });
}

/** The Start button of the Degrees page. */
export function degreesStart(): HTMLElement {
  return within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] });
}

/** The degree row's group: "Choose the degree" until the answer, "Listen to the degrees" after it. */
export function degreeGroup(): HTMLElement {
  return screen.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['functional.answers.group'])}|${escapeRegExp(en['functional.answers.compare'])})$`) });
}

/**
 * A key of the degree row, by its degree: its name is "Degree N", followed after the answer by the correct /
 * your-answer suffix. Empty slots are not in the accessibility tree, so they are never found.
 */
export function degreeKey(degree: string): HTMLElement {
  return within(degreeGroup()).getByRole('button', {
    name: new RegExp(`^${degreeName(degree)}(\\b|$)`),
  });
}

const ANSWER_GROUPS = ['functional.answers.group', 'functional.answers.compare', 'functional.chord.group', 'functional.chord.compare'] as const;

/** What the keys of the degree row show, without the words under the numerals ("home", "you", "it was"). */
export function keyNumerals(): (string | null | undefined)[] {
  return within(screen.getByRole('group', { name: new RegExp(`^(${ANSWER_GROUPS.map((key) => escapeRegExp(en[key])).join('|')})$`) }))
    .getAllByRole('button')
    .map((key) => key.firstElementChild?.textContent);
}

/** The button that plays the way home after an answer ("Hear 5 return home"), also while it plays. */
export function resolutionButton(): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^(${escapeRegExp(en['functional.resolution']).replace('\\{degree\\}', '.+')}|${escapeRegExp(en['functional.resolution.home'])})`) });
}

/** The banner of a level offer, or null. */
export function levelOffer(): HTMLElement | null {
  return screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] })?.closest<HTMLElement>('[role="status"]') ?? null;
}

/** A header button (statistics, settings). */
export function headerButton(label: string): HTMLElement {
  return within(screen.getByRole('banner')).getByRole('button', { name: label });
}

/** An open modal dialog, by its title. */
export function dialog(title: string): HTMLElement {
  return screen.getByRole('dialog', { name: title });
}

/** The listening answers: "Choose the interval" until the answer, "Listen to the intervals" after it. */
export function answerGroup(): HTMLElement {
  return screen.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['answers.group'])}|${escapeRegExp(en['answers.compare'])})$`) });
}

/** A listening answer button, by the full interval name, which is unique among the answers and always in its name. */
export function answerButton(id: IntervalId): HTMLElement {
  return within(answerGroup()).getByRole('button', {
    name: new RegExp(t(`interval.${id}.name`)),
  });
}

/** Scrolls the home pager to page `index`, as a swipe does (happy-dom has no layout: the scroller gets a width). `train`: the first tab, in another language. */
export function swipeTo(index: number, train: string = en['pager.train']): void {
  const scroller = screen.getByRole('tabpanel', { name: train, hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

export function selectDegrees(): void {
  fireEvent.click(screen.getByRole('radio', { name: en['pager.degrees'] }));
}
