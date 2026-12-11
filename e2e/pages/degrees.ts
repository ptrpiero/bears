import type { Page } from '@playwright/test';
import { degreeName } from '../../src/test/i18n';
import { escapeRegExp, en, t, templatePattern } from '../helpers';
import { expect } from '../fixtures';
import { home } from './home';

/** Opens the Degrees page by its tab and waits until it is the selected one (the pager follows the scroll). */
export async function openDegrees(page: Page) {
  const h = home(page);
  await h.tab(en['pager.degrees']).click();
  await expect(h.tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
  return {
    start: h.degrees.getByRole('button', { name: en['start.begin'] }),
    chip: (n: number) => h.degrees.getByRole('button', { name: t('level.n', { n }) }),
  };
}

/** A play button by its fixed label, also while it shows the playing state ("Note (playing)"). */
const playButton = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}( |$)`) });

/** The Degrees exercise: play buttons, degree keys, feedback and Skip / Next. */
export function degreesExercise(page: Page) {
  // "Choose the degree" until the answer, "Listen to the degrees" after it.
  const row = page.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['functional.answers.group'])}|${escapeRegExp(en['functional.answers.compare'])})$`) });
  // The visible feedback line ("Not quite. It was 3 / You chose 5"), found by its text.
  const feedback = page.getByText(templatePattern('functional.was')).and(page.locator(':not([aria-live]):not(.sr-only)'));
  return {
    heading: page.getByRole('heading', { name: en['functional.question'] }),
    cadence: playButton(page, en['functional.cadence']),
    note: playButton(page, en['functional.note']),
    /** A play button while its part sounds. */
    playing: (label: string) => page.getByRole('button', { name: t('exercise.playing', { label }) }),
    row,
    keys: row.getByRole('button'),
    /** The key of a degree ("Degree 5", plus the correct / your-answer suffix after the answer). */
    key: (degree: string) => row.getByRole('button', { name: new RegExp(`^${escapeRegExp(degreeName(degree))}(?!\\d)`) }),
    /** The resolution replay in the feedback card ("Resolution 4, 3, 2, 1"). */
    resolution: page.getByRole('button', { name: templatePattern('functional.resolution', true) }),
    skip: page.getByRole('button', { name: en['exercise.skip'] }),
    next: page.getByRole('button', { name: en['exercise.next'] }),
    home: page.getByRole('button', { name: en['exercise.home'], exact: true }),
    feedback,

    /**
     * Starts recording the degrees whose key lights up as sounding (`aria-current`), in order: `read()` gives them so
     * far, `clear()` starts over. A `MutationObserver` in the page sees every change, however short the step.
     */
    async recordLit() {
      const lit = await row.evaluateHandle((group) => {
        const seen: string[] = [];
        new MutationObserver((records) => {
          for (const { target } of records) {
            if (target instanceof HTMLElement && target.getAttribute('aria-current') === 'true') seen.push(target.textContent ?? '');
          }
        }).observe(group, { subtree: true, attributeFilter: ['aria-current'] });
        return seen;
      });
      return {
        read: () => lit.evaluate((seen) => [...seen]),
        clear: () => lit.evaluate((seen) => void seen.splice(0)),
      };
    },
    /** The keys lit as sounding now. */
    lit: row.locator('[aria-current="true"]'),

    /** The degree asked, read from the feedback once answered ("It was 3", "It was ♭3" for the id `b3`, "It was ♯4" for `#4`). */
    async answer(): Promise<string> {
      await expect(feedback).toBeVisible();
      // One digit, with the flat or sharp sign of an altered degree before it.
      const was = new RegExp(escapeRegExp(en['functional.was']).replace(escapeRegExp('{degree}'), '([♭♯]?\\d)'));
      const degree = was.exec((await feedback.textContent()) ?? '')?.[1];
      if (!degree) throw new Error(`No degree in the feedback: ${await feedback.textContent()}`);
      return degree.replace('♭', 'b').replace('♯', '#');
    },
  };
}
