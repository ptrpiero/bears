import { expect, type Locator, type Page } from '@playwright/test';
import { en, escapeRegExp } from '../helpers';

/** The home pager: tabs and their pages. */
export function home(page: Page) {
  const tab = (label: string) => page.getByRole('tab', { name: label });
  const panel = (label: string) => page.getByRole('tabpanel', { name: label });
  return {
    tab,
    panel,
    training: panel(en['pager.train']),
    voice: panel(en['pager.voice']),
    tuner: panel(en['pager.tuner']),
    piano: panel(en['pager.piano']),
    degrees: panel(en['pager.train']),
    degreesChoice: page.getByRole('radio', { name: en['pager.degrees'], exact: true }),
    /** The Listen / Sing switch of either domain: click its label (`locator('..')`), the radio itself is visually hidden. */
    practice: (key: 'practice.choose' | 'practice.sing') => panel(en['pager.train']).getByRole('radio', { name: en[key], exact: true }),
    /** The setup chip of either domain when it says `value` ("Exercise: Single note · Major · Level 2"). */
    setupChip: (value: string) => panel(en['pager.train']).getByRole('button', { name: new RegExp(`^${escapeRegExp(en['functional.exercise'])}: .*${escapeRegExp(value)}( ·|$)`) }),
    /** The setup sheet it opens, and one of its lists by title ("Level"). */
    setup: page.getByRole('dialog', { name: en['functional.exercise'] }),
    setupList: (title: string) => page.getByRole('dialog', { name: en['functional.exercise'] }).getByRole('radiogroup', { name: title, exact: true }),
    /** The setup sheet stays open after a choice: closes it. */
    async closeSetup(): Promise<void> {
      await page.getByRole('dialog', { name: en['functional.exercise'] }).getByRole('button', { name: en['common.close'] }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    },
    startButton: panel(en['pager.train']).getByRole('button', { name: en['start.begin'] }),
    header: page.getByRole('banner'),
    headerButton: (label: string) => page.getByRole('banner').getByRole('button', { name: label }),
    /** Starts the exercise of the selected practice. */
    async start(): Promise<void> {
      await panel(en['pager.train']).getByRole('button', { name: en['start.begin'] }).click();
    },
  };
}

/**
 * Checks that the filled shape of the current tab covers the tab at `position` of the bar, left edge and width. A
 * fractional position is a swipe on its way: the shape is that far between the two tabs, in place and in width.
 */
export async function expectShapeAt(tablist: Locator, position: number): Promise<void> {
  await expect
    .poll(
      () =>
        tablist.evaluate((list, position) => {
          const shape = list.querySelector(':scope > [aria-hidden]')!.getBoundingClientRect();
          const tabs = [...list.querySelectorAll('[role="tab"]')].map((tab) => tab.getBoundingClientRect());
          const from = tabs[Math.floor(position)]!;
          const to = tabs[Math.ceil(position)]!;
          const between = (a: number, b: number) => a + (b - a) * (position % 1);
          return Math.max(
            Math.abs(shape.left - between(from.left, to.left)),
            Math.abs(shape.width - between(from.width, to.width)),
          );
        }, position),
      { message: `distance in px between the shape and position ${position}` },
    )
    .toBeLessThanOrEqual(1);
}
