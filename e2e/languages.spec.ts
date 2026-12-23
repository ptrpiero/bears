import { createT, LANGUAGES } from '../src/core/i18n/translations';
import { DICTIONARIES } from '../src/test/dictionaries';
import { intervalsForLevel, LEVEL_NUMBERS, MAX_LEVEL } from '../src/core/intervals/logic/levels';
import { effectiveTolerance, TOLERANCE_DEFAULT, TOLERANCE_MAX } from '../src/core/singing/logic/singing';
import { test, expect } from './fixtures';
import { escapeRegExp, waitForAppFont } from './helpers';

test.describe('home tabs in every language on a narrow phone (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const language of LANGUAGES) {
    test(`${language}: every tab label fits without being truncated`, async ({ page, seed }) => {
      await seed({ settings: { language } });
      await page.goto('/');
      await waitForAppFont(page);
      const tabs = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] }).getByRole('tab');
      await expect(tabs).toHaveCount(3);
      // The label is `truncate`d: wider text would end in an ellipsis.
      await expect
        .poll(() =>
          tabs.evaluateAll((els) =>
            els.flatMap((el) =>
              [...el.querySelectorAll('span')]
                .filter((span) => span.getClientRects().length > 0 && span.scrollWidth > span.clientWidth)
                .map((span) => span.textContent),
            ),
          ),
        )
        .toEqual([]);
      // Content-sized columns never shrink below their label: if they did not fit, the list itself would overflow.
      const list = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] });
      await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    });

    test(`${language}: three equal tab columns, the bar floats above the bottom of the screen and below the page`, async ({
      page,
      seed,
    }) => {
      await seed({ settings: { language } });
      await page.goto('/');
      await waitForAppFont(page);
      const list = page.getByRole('tablist', { name: DICTIONARIES[language]['pager.label'] });
      const tabs = list.getByRole('tab');
      await expect(tabs).toHaveCount(3);
      await expect
        .poll(() => tabs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width)).then((w) => Math.max(...w) - Math.min(...w)))
        .toBeLessThanOrEqual(1);
      // No safe area in the test browser: the floating bar sits 0.75 rem (12 px) above the bottom of the viewport
      // and 8 px in from each side below 360 px (the wrapper's padding).
      await expect.poll(() => list.evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(11);
      await expect.poll(() => list.evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(13);
      await expect.poll(() => list.evaluate((el) => el.getBoundingClientRect().left)).toBeGreaterThanOrEqual(7);
      await expect.poll(() => list.evaluate((el) => window.innerWidth - el.getBoundingClientRect().right)).toBeGreaterThanOrEqual(7);
      // Scrolled to the end of the page, the pages end where the bar's wrapper starts (the wrapper is sticky
      // and in flow: at the top the page content scrolls under it).
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect
        .poll(() =>
          list.evaluate((el) => {
            const wrapper = el.parentElement as HTMLElement;
            const scroller = wrapper.previousElementSibling as HTMLElement;
            return scroller.getBoundingClientRect().bottom - wrapper.getBoundingClientRect().top;
          }),
        )
        .toBeLessThanOrEqual(1);
    });
  }
});

test.describe('listening levels at 320 px @layout', () => {
  test.use({ viewport: { width: 320, height: 720 }, reducedMotion: 'reduce' });

  for (const language of LANGUAGES) {
    test(`${language}: level hints fit and the four-column grid stays tappable`, async ({ page, seed }) => {
      const t = createT(language);
      await seed({ settings: { language, autoPlay: false } });
      await page.goto('/');
      await waitForAppFont(page);
      const start = page.getByRole('tabpanel', { name: t('pager.train') });
      await start.getByRole('button', { name: new RegExp(escapeRegExp(t('level.n', { n: 1 }))) }).click();
      const sheet = page.getByRole('dialog', { name: t('functional.exercise') });
      const options = sheet.getByRole('radio');
      await expect(options).toHaveCount(LEVEL_NUMBERS.length + 1);
      expect(await options.evaluateAll(els => els.flatMap(el =>
        [...el.closest('label')!.querySelectorAll('span:not(.sr-only)')]
          .filter(span => span.clientWidth > 0 && span.scrollWidth > span.clientWidth)
          .map(span => span.textContent),
      ))).toEqual([]);

      const last = sheet.getByRole('radio', { name: new RegExp(`^${escapeRegExp(t('level.n', { n: MAX_LEVEL }))}\\s*,`) });
      await expect(last).toHaveAccessibleName(new RegExp(escapeRegExp(t('interval.P12.name'))));
      await sheet.getByText(t('level.n', { n: MAX_LEVEL }), { exact: true }).click();
      await sheet.getByRole('button', { name: t('common.close') }).click();
      await start.getByRole('button', { name: t('start.begin') }).click();
      const answers = page.getByRole('group', { name: t('answers.group') }).getByRole('button');
      await expect(answers).toHaveCount(intervalsForLevel(MAX_LEVEL).length);
      const boxes = await answers.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().toJSON()));
      expect(new Set(boxes.map(box => box.x)).size).toBe(4);
      expect(new Set(boxes.map(box => box.y)).size).toBe(4);
      for (const box of boxes) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await answers.last().click();
      await expect(page.getByRole('button', { name: t('exercise.next') })).toBeFocused();
    });
  }
});

test.describe('note spelling and singing tolerance in Settings at 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const language of LANGUAGES) {
    test(`${language}: spelling and singing controls fit and work by keyboard`, async ({ page, seed }) => {
      const t = createT(language);
      const singLevel = language === 'it' ? 'custom' : 1;
      await seed({ settings: { language, practice: 'sing', singLevel } });
      await page.goto('/');
      await waitForAppFont(page);
      await page.getByRole('button', { name: t('app.settings'), exact: true }).click();
      const sheet = page.getByRole('dialog', { name: t('settings.title') });
      const group = sheet.getByRole('radiogroup', { name: t('settings.noteNames') });
      const standard = group.getByRole('radio', { name: t('settings.accidentalsAuto') });
      const sharp = group.getByRole('radio', { name: t('settings.sharps') });
      const flat = group.getByRole('radio', { name: t('settings.flats') });
      await expect(group.getByRole('radio')).toHaveCount(3);
      await expect(group).toHaveAccessibleDescription(t('settings.noteNamesHelp'));
      await expect(standard).toBeChecked();
      await standard.focus();
      await page.keyboard.press('ArrowRight');
      await expect(sharp).toBeFocused();
      await expect(sharp).toBeChecked();
      await page.keyboard.press('ArrowRight');
      await expect(flat).toBeFocused();
      await expect(flat).toBeChecked();
      await group.getByText(t('settings.accidentalsAuto'), { exact: true }).click();
      await expect(standard).toBeChecked();

      const modes = sheet.getByRole('radiogroup', { name: t('settings.tolerance') });
      const automatic = modes.getByRole('radio', { name: t('settings.toleranceAuto') });
      const manual = modes.getByRole('radio', { name: t('settings.toleranceManual') });
      const slider = sheet.getByRole('slider', { name: t('settings.tolerance') });
      const autoValue = effectiveTolerance('auto', singLevel);
      await expect(modes).toHaveAccessibleDescription(t('settings.toleranceHelp', { n: TOLERANCE_DEFAULT }));
      await expect(automatic).toBeChecked();
      await expect(slider).toBeDisabled();
      await expect(slider).toHaveValue(String(autoValue));
      await automatic.focus();
      await page.keyboard.press('ArrowRight');
      await expect(manual).toBeFocused();
      await expect(manual).toBeChecked();
      await expect(manual.locator('..')).toHaveCSS('outline-width', '3px');
      await page.keyboard.press('Tab');
      await expect(slider).toBeFocused();
      await expect(slider).toBeEnabled();
      await page.keyboard.press('End');
      await expect(slider).toHaveValue(String(TOLERANCE_MAX));

      await modes.getByText(t('settings.toleranceAuto'), { exact: true }).click();
      await expect(automatic).toBeChecked();
      await expect(slider).toBeDisabled();
      await expect(slider).toHaveValue(String(autoValue));

      for (const control of [group, modes]) {
        const overflow = await control.evaluate(el => [...el.querySelectorAll('label')].map(label => label.scrollWidth - label.clientWidth));
        expect(overflow).toEqual(control === group ? [0, 0, 0] : [0, 0]);
      }
      expect(await sheet.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    });
  }
});
