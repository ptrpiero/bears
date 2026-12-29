import { test, expect } from './fixtures';
import { en, t } from './helpers';
import { CHOOSE_INTERVAL_IDS } from '../src/core/intervals/logic/intervals';
import { home } from './pages/home';

test('reset dialog padding and a drag starting inside do not dismiss it @layout', async ({ page, seed }) => {
  await seed({ stats: [{ practice: 'choose', date: new Date(), intervalId: 'M3', correct: true }] });
  await page.goto('/');
  await home(page).headerButton(en['stats.open']).click();
  const stats = page.getByRole('dialog', { name: en['stats.title'] });
  await stats.getByRole('button', { name: en['stats.reset'] }).click();
  const confirm = page.getByRole('dialog', { name: en['stats.resetConfirm'] });
  await expect(confirm).toBeVisible();
  const box = await confirm.boundingBox();
  if (!box) throw new Error('The confirmation dialog has no bounds');
  const inset = { x: box.x + 8, y: box.y + box.height / 2 };
  const backdrop = { x: 5, y: 5 };
  await page.mouse.click(inset.x, inset.y);
  await expect(confirm).toBeVisible();
  await page.mouse.move(inset.x, inset.y);
  await page.mouse.down();
  await page.mouse.move(backdrop.x, backdrop.y);
  await page.mouse.up();
  await expect(confirm).toBeVisible();
  await page.mouse.click(backdrop.x, backdrop.y);
  await expect(confirm).toBeHidden();
  await expect(stats).toBeVisible();
});

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [844, 390], [667, 375]] as const) {
  test(`home panels keep document scroll at zero at ${width}×${height} @layout`, async ({ page, seed }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed();
    await page.goto('/');
    const h = home(page);
    for (const name of [en['pager.train'], en['pager.degrees'], en['pager.voice'], en['pager.piano'], en['pager.tuner']]) {
      const degrees = name === en['pager.degrees'];
      const label = degrees ? en['pager.train'] : name;
      const tab = h.tab(label);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      if (degrees) await h.degreesChoice.locator('..').click();
      const panel = h.panel(label);
      for (const practice of name === en['pager.train'] || name === en['pager.degrees']
        ? [en['practice.choose'], en['practice.sing']] : [null]) {
        if (practice) await panel.getByRole('radio', { name: practice, exact: true }).locator('..').click();
        if (width === 320 && practice) {
          await expect(panel.getByRole('button', { name: en['start.begin'] })).toBeInViewport({ ratio: 1 });
        }
        if (width === 320 && name === en['pager.tuner']) {
          await expect(panel.getByRole('button', { name: en['tuner.startLabel'] })).toBeInViewport({ ratio: 1 });
        }
        const overflow = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        expect(await overflow(), name + ' ' + (practice ?? '')).toBeLessThanOrEqual(0);
        await panel.hover();
        await page.mouse.wheel(0, 300);
        await page.evaluate(() => new Promise(requestAnimationFrame));
        expect(await page.evaluate(() => scrollY)).toBe(0);
      }
    }
  });
}

test('an oversized home panel scrolls internally on a short phone @layout', async ({ page, seed }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seed();
  await page.goto('/');
  const panel = home(page).training;
  await panel.locator('section').first().evaluate(element => { element.style.minHeight = '900px'; });
  await panel.hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => panel.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a vertical touch drag beginning on the growth chart scrolls statistics', async ({ page, seed }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seed({
    stats: CHOOSE_INTERVAL_IDS.map((intervalId, index) => ({
      // Two days: the chart needs more than one.
      intervalId, practice: 'choose', date: new Date(Date.now() - (index < 3 ? 86_400_000 : 0)), correct: true,
      direction: (['ascending', 'descending', 'harmonic'] as const)[index % 3]!,
    })),
  });
  await page.goto('/');
  await home(page).headerButton(en['stats.open']).click();
  const sheet = page.getByRole('dialog', { name: en['stats.title'] });
  const growth = sheet.getByRole('heading', { name: en['stats.month'] }).locator('..');
  const chart = growth.locator('div:has(>svg)');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart).toHaveCSS('touch-action', 'pan-y');
  const before = await sheet.evaluate(el => el.scrollTop);
  const box = await chart.boundingBox();
  if (!box) throw new Error('The chart has no bounds');
  const point = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height * 0.3) };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: Math.round(box.x + box.width - 2) }] });
  await expect(growth.locator('p').getByText(en['stats.today'], { exact: true })).toBeVisible();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await sheet.evaluate(el => el.scrollTop)).toBe(before);

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  for (const dy of [8, 20, 40, 65, 90, 115]) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y + dy }] });
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // The chart is the last card: the sheet is at its end and scrolls back up.
  await expect.poll(() => sheet.evaluate(el => el.scrollTop)).toBeLessThan(before);

  const directions = sheet.getByRole('radiogroup', { name: en['start.direction'] });
  const radioLabels = [en['stats.direction.all'], en['mode.ascending'], en['mode.descending'], en['mode.harmonic']];
  for (const label of radioLabels) {
    const control = directions.getByRole('radio', { name: label });
    await expect(control).toBeVisible();
    const segment = await control.locator('..').boundingBox();
    expect(segment?.width).toBeGreaterThanOrEqual(45);
    expect(segment?.width).toBeLessThanOrEqual(80);
  }
  await directions.getByRole('radio', { name: en['mode.descending'] }).locator('..').click();
  await expect(directions.getByRole('radio', { name: en['mode.descending'] })).toBeChecked();
  const intervals = sheet.getByRole('heading', { name: en['stats.byInterval'] }).locator('..');
  await expect(intervals.getByText(t(`interval.${CHOOSE_INTERVAL_IDS[1]!}.short`), { exact: true })).toBeVisible();
  await expect(intervals.getByText(t(`interval.${CHOOSE_INTERVAL_IDS[0]!}.short`), { exact: true })).toHaveCount(0);
});
