import type { Page } from '@playwright/test';
import { en } from '../helpers';

/** The home pager: tabs and their pages. */
export function home(page: Page) {
  const tab = (label: string) => page.getByRole('tab', { name: label });
  const panel = (label: string) => page.getByRole('tabpanel', { name: label });
  return {
    tab,
    panel,
    training: panel(en['pager.train']),
    tuner: panel(en['pager.tuner']),
    piano: panel(en['pager.piano']),
    degrees: panel(en['pager.train']),
    degreesChoice: page.getByRole('radio', { name: en['pager.degrees'], exact: true }),
    /** The Listen / Sing switch of either domain: click its label (`locator('..')`), the radio itself is visually hidden. */
    practice: (key: 'practice.choose' | 'practice.sing') => panel(en['pager.train']).getByRole('radio', { name: en[key], exact: true }),
    startButton: panel(en['pager.train']).getByRole('button', { name: en['start.begin'] }),
    header: page.getByRole('banner'),
    headerButton: (label: string) => page.getByRole('banner').getByRole('button', { name: label }),
    /** Starts the exercise of the selected practice. */
    async start(): Promise<void> {
      await panel(en['pager.train']).getByRole('button', { name: en['start.begin'] }).click();
    },
  };
}
