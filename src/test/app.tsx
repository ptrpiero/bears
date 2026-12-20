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

/** The name of a setup chip: its value, then what it holds ("Level 1 · 3 intervals"); `label`: the setting it names. */
export const chipName = (value: string, label?: string) => new RegExp(`^${label ? `${escapeRegExp(label)}: ` : ''}${escapeRegExp(value)}( |$)`);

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

/** A header button (statistics, themes, settings). */
export function headerButton(label: string): HTMLElement {
  return within(screen.getByRole('banner')).getByRole('button', { name: label });
}

/** An open modal dialog, by its title. */
export function dialog(title: string): HTMLElement {
  return screen.getByRole('dialog', { name: title });
}

/**
 * A listening answer button. Its name is the visible text (short label, semitones) followed by the
 * full interval name, which is unique among the answers.
 */
export function answerButton(id: IntervalId): HTMLElement {
  return within(screen.getByRole('group', { name: en['answers.group'] })).getByRole('button', {
    name: new RegExp(t(`interval.${id}.name`)),
  });
}

/** Scrolls the home pager to page `index`, as a swipe does (happy-dom has no layout: the scroller gets a width). */
export function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

export function selectDegrees(): void {
  fireEvent.click(screen.getByRole('radio', { name: en['pager.degrees'] }));
}
