import { createT, LANGUAGES } from '../src/core/i18n/translations';
import { noteName } from '../src/core/i18n/format';
import { writeDegree } from '../src/core/music/logic/notation';
import { VOICE_RANGES } from '../src/core/music/logic/voices';
import { ARPEGGIO_LEVELS, emptyVoiceData, HOLD_GOALS, LEAP_LEVELS, VOICE_PARTS, type ArpeggioLevel, type LeapLevel, type VoiceData, type VoicePart } from '../src/features/voice/logic/data';
import { ARPEGGIOS } from '../src/features/voice/logic/arpeggio';
import { TURNS } from '../src/features/voice/logic/flow';
import { LEAPS } from '../src/features/voice/logic/leaps';
import { patternRoot } from '../src/features/voice/logic/pattern';
import { SCALE } from '../src/features/voice/logic/scale';
import { startNote, holdNote } from '../src/features/voice/logic/notes';
import { warmUpMinutes } from '../src/features/voice/logic/warmUp';
import { saveVoice } from '../src/features/voice/storage';
import { midiToFrequency } from '../src/shared/audio/midi';
import { dayKey } from '../src/shared/logic/days';
import type { Locator } from '@playwright/test';
import { test, expect, type Page } from './fixtures';
import { bringToForeground, en, expectNoHorizontalOverflow, expectNotCovered, sendToBackground, t, templatePattern, waitForAppFont } from './helpers';
import { home } from './pages/home';
import { announced, cueTimeout, exerciseTile, openVoice, PHASE_TIMEOUT, says, singPattern, stepTimeout, WARM_UP } from './pages/voice';

/** A tenor who answered the range question. */
const TENOR = { settings: { voices: ['T' as const], voiceSet: true }, voice: { rangeAnswered: true } };
const NOTE = holdNote(VOICE_RANGES.T);
const GOAL = HOLD_GOALS[0];

/** These parts show whole, every button in `area` can be tapped, and the page does not scroll sideways. */
async function expectFitsIn(area: Page | Locator, page: Page, parts: readonly Locator[]): Promise<void> {
  for (const part of parts) {
    await expect(part).toBeInViewport({ ratio: 1 });
    await expectNotCovered(part);
    // A tight line of text is a little taller than its box, a button never.
    expect(await part.evaluate((el) => el.scrollWidth <= el.clientWidth && (el.tagName !== 'BUTTON' || el.scrollHeight <= el.clientHeight))).toBe(true);
  }
  for (const control of await area.getByRole('button').all()) {
    const box = (await control.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await expectNoHorizontalOverflow(page);
}
/** The words of a button stay on one line. */
async function expectOneLine(button: Locator): Promise<void> {
  const lines = await button.evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(el.lastChild!);
    return new Set([...words.getClientRects()].map(({ top }) => Math.round(top))).size;
  });
  expect(lines, `lines of "${await button.textContent()}"`).toBe(1);
}
const expectFits = (page: Page, ...parts: Locator[]): Promise<void> => expectFitsIn(page, page, parts);

const MAJOR = ARPEGGIOS.major;
/** The 1 of a tenor's first arpeggio, and of the first scale. */
const ROOT = startNote(VOICE_RANGES.T, 0);

/** Voice's data with these parts done today. */
function doneToday(...parts: VoicePart[]): Partial<VoiceData> {
  const today = dayKey(new Date());
  return { ...TENOR.voice, done: Object.fromEntries(parts.map((part) => [part, today])) };
}
/** Starts the app again with other data of Voice's. */
async function reloadWith(page: Page, voice: Partial<VoiceData>): Promise<void> {
  const entries: [string, string][] = [];
  saveVoice({ ...emptyVoiceData(), ...voice }, { getItem: () => null, setItem: (key, value) => void entries.push([key, value]) });
  await page.evaluate((all) => { for (const [key, value] of all) localStorage.setItem(key, value); }, entries);
  await page.reload();
}

const historyLength = (page: Page) => page.evaluate(() => history.length);

test('the range question keeps its actions in view, also while measuring @landscape', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await openVoice(page);
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.next'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.setRange'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['common.close'] }).click();
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
});

test('Back goes from the range question to Voice, then to Training, and adds nothing to the history', async ({ page, seed }) => {
  await seed({ settings: { voices: ['T'] } });
  await page.goto('/');
  const h = home(page);
  const title = page.getByRole('heading', { name: en['onboarding.voice'] });
  const start = await historyLength(page);
  await openVoice(page);
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(title).toBeFocused();
  await page.goBack();
  await expect(h.voice.getByRole('button', { name: en['voice.set'] })).toBeFocused();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');

  // Answered in the app instead: Voice again, and one Back from Training.
  await openVoice(page);
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await page.getByRole('button', { name: en['onboarding.next'] }).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(() => history.state?.bearsAway)).toBe(1);
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  expect(await historyLength(page)).toBeLessThanOrEqual(start + 2);
});

test('Hold a note lands on a real voice, an octave below too, and the day counts at the end', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.hold.title']).click();
  expect(await voice.liveTracks()).toBe(0);
  await page.getByRole('button', { name: en['start.begin'] }).click();
  for (const midi of [NOTE + 0.2, NOTE - 12]) {
    await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
    await voice.sing(midiToFrequency(midi));
    await expect(announced(page)).toContainText(en['voice.hold.steady'], PHASE_TIMEOUT);
    await voice.silence();
    await page.getByRole('button', { name: en['exercise.next'] }).click();
  }
  await page.getByRole('button', { name: en['sing.skip'] }).click();
  await expect(page.getByRole('heading', { name: en['voice.finished'] })).toBeFocused();
  await expect(page.getByText(t.plural('voice.hold.done', 2))).toBeVisible();
  await expect(page.getByText(t.plural('app.dayStreak', 1))).toBeVisible();
  expect(await voice.liveTracks()).toBe(0);
  await page.getByRole('button', { name: en['common.done'] }).click();
  await expect(exerciseTile(page, en['voice.hold.title'])).toBeFocused();
  await expect(home(page).header.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toBeVisible();
});

test('Back leaves Hold a note for the Voice home, with the microphone off', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  const h = home(page);
  await openVoice(page);
  await exerciseTile(page, en['voice.hold.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await page.goBack();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await expect(exerciseTile(page, en['voice.hold.title'])).toBeFocused();
  expect(await voice.liveTracks()).toBe(0);
});

test('a call or another app pauses Hold a note; Resume starts the turn again, and the microphone is only on in between', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.hold.title']).click();
  // The headers of the site allow the lock that keeps the screen on.
  expect(await page.evaluate(() => (document as Document & { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy.allowsFeature('screen-wake-lock'))).toBe(true);
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  expect(await voice.liveTracks()).toBe(1);

  await sendToBackground(page);
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);
  await bringToForeground(page);
  const resume = page.getByRole('button', { name: en['voice.resume'] });
  await expect(resume).toBeFocused();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);

  await resume.click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  await voice.sing(midiToFrequency(NOTE));
  await expect(announced(page)).toContainText(en['voice.hold.steady'], PHASE_TIMEOUT);
});

test('a call that leaves the page visible pauses Hold a note in Listen and in Your turn, and the try costs nothing', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.hold.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await voice.interrupt();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);
  await voice.endInterruption();

  const resume = page.getByRole('button', { name: en['voice.resume'] });
  await resume.click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  const held = page.getByText(t('voice.seconds', { n: 1 }), { exact: true });
  await voice.sing(midiToFrequency(NOTE));
  await expect(held).toBeVisible();
  await voice.interrupt();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  await expect(resume).toBeFocused();
  await voice.silence();
  await voice.endInterruption();

  // The same turn; and a voice that stops by itself still ends it.
  await resume.click();
  await expect(page.getByRole('img', { name: t('placement.voice.progress', { n: 1, total: TURNS }) })).toBeVisible();
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  await voice.sing(midiToFrequency(NOTE));
  await expect(held).toBeVisible();
  await voice.silence();
  await expect(announced(page)).toContainText(t.plural('voice.hold.short', 1), PHASE_TIMEOUT);
});

test('a call during a warm-up without the microphone pauses it: a guide cut short is not passed over', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  const h = home(page);
  await openVoice(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await voice.deny();
  await h.voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await button(en['voice.warmUp.noMic']).click();
  for (let i = 0; i < WARM_UP.findIndex(({ id }) => id === 'scale'); i++) await button(en['sing.skip']).click();
  await expect(says(page, en['voice.listen'])).toBeVisible();
  await voice.interrupt();
  await expect(says(page, en['voice.paused'])).toBeVisible();
  await voice.endInterruption();
  await button(en['voice.resume']).click();
  await expect(says(page, en['voice.listen'])).toBeVisible();
});

test('a permission given after leaving Hold a note leaves the microphone off', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.hold.title']).click();
  await voice.holdPermission();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
  await page.getByRole('button', { name: en['voice.back'] }).click();
  await expect(exerciseTile(page, en['voice.hold.title'])).toBeFocused();
  await expect.poll(() => voice.pendingRequests()).toBe(1);
  await voice.grant();
  await expect.poll(() => voice.liveTracks()).toBe(0);
});

test('an arpeggio sung in tune lands through the real pitch detection, and the next is a semitone higher', async ({ page, seed, voice }) => {
  // Three whole turns, heard and sung.
  test.slow();
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.arpeggio.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await singPattern(page, voice, ROOT, en['voice.turn']);
  await expect(announced(page)).toHaveText(en['voice.pattern.landed']);
  await page.getByRole('button', { name: en['exercise.next'] }).click();
  // The same notes again are now a semitone low, all of them.
  await singPattern(page, voice, ROOT, en['voice.turn']);
  await expect(announced(page)).toHaveText(en['voice.pattern.most']);
  await page.getByRole('button', { name: en['voice.pattern.listenAgain'] }).click();
  await singPattern(page, voice, ROOT + 1, en['voice.turn'], [0, 0, -60]);
  await expect(announced(page)).toContainText(t('voice.pattern.lowAt', { n: 3, total: MAJOR.degrees.length }));
});

test('a scale sung in tune lands through the real pitch detection, a wrong one does not, and the next is a semitone higher', async ({ page, seed, voice }) => {
  // Four whole turns, heard and sung.
  test.slow();
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.scale.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  // The 3 a little low, next to the 4 a semitone above it.
  await singPattern(page, voice, ROOT, en['voice.turn'], [0, 0, -60], SCALE);
  await expect(announced(page)).toContainText(t('voice.pattern.lowAt', { n: 3, total: SCALE.degrees.length }));
  await page.getByRole('button', { name: en['sing.retry'] }).click();
  // Both 4s left out: the 3 and the 5 again in their place.
  await singPattern(page, voice, ROOT, en['voice.turn'], [0, 0, 0, -100, 0, -100], SCALE);
  await expect(announced(page)).toHaveText(en['voice.pattern.most']);
  await page.getByRole('button', { name: en['voice.pattern.listenAgain'] }).click();
  await singPattern(page, voice, ROOT, en['voice.turn'], [], SCALE);
  await expect(announced(page)).toHaveText(en['voice.pattern.landed']);
  await page.getByRole('button', { name: en['exercise.next'] }).click();
  await singPattern(page, voice, ROOT + 1, en['voice.turn'], [], SCALE);
  await expect(announced(page)).toHaveText(en['voice.pattern.landed']);
});

test('minor, chosen in the levels sheet, lands through the real pitch detection, and is still there after a reload', async ({ page, seed, voice }) => {
  test.slow();
  const level = (n: number, mode: 'major' | 'minor') => t('voice.level.name', { n, name: en[`functional.mode.${mode}`] });
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.arpeggio.title']).click();
  await page.getByRole('button', { name: level(1, 'major') }).click();
  await page.getByRole('dialog').getByRole('button', { name: level(2, 'minor') }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: level(2, 'minor') })).toBeFocused();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await singPattern(page, voice, ROOT, en['voice.turn'], [], ARPEGGIOS.minor);
  await expect(announced(page)).toHaveText(en['voice.pattern.landed']);
  await page.reload();
  await openVoice(page);
  await expect(exerciseTile(page, en['voice.arpeggio.title'])).toContainText(t('voice.level.tile', { name: en['functional.mode.minor'], n: 2 }));
});

test('the second inversion, in the narrowest range it fits, is heard over the octave and lands in one lower', async ({ page, seed, voice }) => {
  test.slow();
  const range = { low: 50, high: 58 };
  await seed({ settings: { measuredRange: range }, voice: { ...TENOR.voice, arpeggio: { current: 'minorSecond', successDays: [], stayedOn: null } } });
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.arpeggio.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await singPattern(page, voice, patternRoot(range, ARPEGGIOS.minorSecond, 0) - 12, en['voice.turn'], [], ARPEGGIOS.minorSecond);
  await expect(announced(page)).toContainText(en['voice.pattern.landed']);
  await expect(announced(page)).toContainText(en['voice.octaveBelow']);
});

test('leaps of a fifth land through the real pitch detection, and fourths in their place are heard again', async ({ page, seed, voice }) => {
  test.slow();
  await seed({ ...TENOR, voice: { ...TENOR.voice, leaps: { current: 'fifths', successDays: [], stayedOn: null } } });
  await page.goto('/');
  await openVoice(page);
  await exerciseTile(page, en['voice.leaps.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  // Both leaps a tone short, and the 5 on the way down in tune.
  await singPattern(page, voice, ROOT, en['voice.turn'], [0, -200, 0, -200], LEAPS.fifths);
  await expect(announced(page)).toHaveText(en['voice.pattern.most']);
  await page.getByRole('button', { name: en['voice.pattern.listenAgain'] }).click();
  await singPattern(page, voice, ROOT, en['voice.turn'], [], LEAPS.fifths);
  await expect(announced(page)).toHaveText(en['voice.pattern.landed']);
  await page.getByRole('button', { name: en['exercise.next'] }).click();
  await singPattern(page, voice, ROOT + 1, en['voice.turn'], [0, 0, 0, -60], LEAPS.fifths);
  await expect(announced(page)).toContainText(t('voice.pattern.lowAt', { n: 4, total: LEAPS.fifths.degrees.length }));
});

test('a warm-up runs by itself, hears a real voice and counts for the day, with the steps done so far', async ({ page, seed, voice }) => {
  // The clock is the app's own: Breathe takes its half minute.
  test.setTimeout(90_000);
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  const title = (name: string) => page.getByRole('heading', { name, exact: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await expect(says(page, en['voice.breathe'])).toBeVisible();
  const circle = page.getByRole('img', { name: en['voice.warmUp.breathe.task'] });
  const moving = () => circle.evaluate((el) => el.getAnimations({ subtree: true }).length);
  /** The size of the breath's circle, over the still ring around it. */
  const size = async () => {
    const [ring, breath] = await Promise.all([circle.locator('circle').first().boundingBox(), circle.locator('circle').last().boundingBox()]);
    return breath!.width / ring!.width;
  };
  expect(await moving()).toBe(1);
  const small = await size();
  await expect.poll(size).toBeGreaterThan(small + 0.05);
  await expect(says(page, en['voice.breatheOut'])).toBeVisible();
  // Breathing out it starts whole and gets smaller.
  const whole = await size();
  expect(whole).toBeGreaterThan(0.85);
  await expect.poll(size).toBeLessThan(whole - 0.05);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await moving()).toBe(0);
  const count = (await circle.textContent())!;
  await expect(circle).not.toHaveText(count);

  await expect(title(en['voice.warmUp.hum'])).toBeVisible(stepTimeout('breathe'));
  await expect(says(page, en['voice.takeTime'])).toBeVisible();
  await voice.sing(midiToFrequency(NOTE));
  await expect(page.getByRole('img', { name: en['voice.warmUp.hum.task'] }).locator('path').first()).toHaveAttribute('d', /^M0 /);
  await expect(says(page, en['voice.turn'])).toBeVisible();
  await voice.silence();
  await expect(says(page, en['voice.listen'])).toBeVisible(cueTimeout('hum'));
  await button(en['voice.pause']).click();
  await expect.poll(() => voice.liveTracks()).toBe(0);
  await button(en['voice.warmUp.end']).click();
  await expect(title(en['voice.warmUp.part'])).toBeFocused();
  await expect(page.getByText(t.plural('app.dayStreak', 1))).toBeVisible();
  await button(en['voice.hold.title']).click();
  await expect(title(en['voice.hold.title'])).toBeFocused();
  await expect(button(en['start.begin'])).toBeVisible();
});

for (const [from, answered] of [['its card', true], ['the range question', false]] as const) {
  test(`the warm-up asks for the microphone in the tap that starts it from ${from}, even before its screen is loaded`, async ({ page, seed, voice }) => {
    await seed({ ...TENOR, voice: { rangeAnswered: answered } });
    let load = (): void => undefined;
    const loaded = new Promise<void>((resolve) => { load = resolve; });
    await page.route('**/assets/VoiceScreen-*.js', async (route) => {
      await loaded;
      await route.continue();
    });
    await page.goto('/');
    const h = home(page);
    await openVoice(page);
    await voice.holdPermission();
    await h.voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
    if (!answered) {
      expect(await voice.pendingRequests()).toBe(0);
      await page.getByRole('button', { name: en['onboarding.next'] }).click();
    }
    await expect.poll(() => voice.pendingRequests()).toBe(1);
    load();
    await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
    await voice.grant();
    await expect(says(page, en['voice.breathe'])).toBeVisible();
    expect(await voice.liveTracks()).toBe(1);
    await page.getByRole('button', { name: en['app.homeLabel'] }).click();
    await expect.poll(() => voice.liveTracks()).toBe(0);
  });
}

test('leaving the app while the warm-up asks for the microphone drops the question; Start asks again', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await openVoice(page);
  await voice.holdPermission();
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
  await sendToBackground(page);
  await bringToForeground(page);
  const again = page.getByRole('button', { name: en['start.begin'], exact: true });
  await expect(again).toBeFocused();
  await expect(page.getByRole('button', { name: en['voice.warmUp.noMic'] })).toBeVisible();
  await again.click();
  await voice.grant();
  await expect(says(page, en['voice.breathe'])).toBeVisible();
  expect(await voice.liveTracks()).toBe(1);
});

const VOICE_SIZES = [
  { width: 320, height: 568 }, { width: 390, height: 844 },
  { width: 844, height: 390 }, { width: 667, height: 375 }, { width: 568, height: 320 },
] as const;

for (const { width, height } of VOICE_SIZES) {
  test.describe(`Voice at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    for (const language of LANGUAGES) {
      test(`${language}: the home, a pause, a refused microphone and the range question show whole, with their action in view`, async ({ page, seed, voice }) => {
        const tl = createT(language);
        // A measured range adds the fifth card, the most the question has to fit.
        await seed({ settings: { language, measuredRange: VOICE_RANGES.T } });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        const panel = page.getByRole('tabpanel', { name: tl('pager.voice') });
        const chip = panel.getByRole('button', { name: templatePattern('voice.range', false, language) });
        const tile = exerciseTile(page, tl('voice.hold.title'));
        for (const part of [panel.getByText(tl('voice.rest')), chip, tile]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        await expectNoHorizontalOverflow(page);

        await tile.click();
        const start = page.getByRole('button', { name: tl('start.begin'), exact: true });
        for (const part of [start, page.getByRole('heading', { name: tl('voice.hold.title') }), page.getByText(tl('voice.hold.task')), page.getByRole('button', { name: tl('help.open') })]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        await expectNoHorizontalOverflow(page);

        const button = (name: string) => page.getByRole('button', { name, exact: true });
        await start.click();
        await button(tl('voice.pause')).click();
        await expectFits(page, button(tl('voice.resume')), button(tl('voice.stop')), announced(page));
        await voice.deny();
        await button(tl('voice.resume')).click();
        await expectFits(page, button(tl('sing.retry')), button(tl('voice.back')), page.getByText(tl('sing.micDenied')));
        await button(tl('voice.back')).click();
        await chip.click();

        const next = page.getByRole('button', { name: tl('onboarding.next'), exact: true });
        const controls = [next, page.getByRole('button', { name: tl('onboarding.preview') }), page.getByRole('button', { name: tl('onboarding.measure') }), page.getByRole('button', { name: tl('common.close') })];
        for (const control of controls) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        const cards = page.getByRole('group', { name: tl('onboarding.voice') }).locator('label');
        await expect(cards).toHaveCount(5);
        for (const card of await cards.all()) {
          await expect(card).toBeInViewport({ ratio: 1 });
          expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          expect((await card.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await expectNoHorizontalOverflow(page);
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the next goal and the easy note show whole, and taking the goal moves nothing`, async ({ page, seed }) => {
        const tl = createT(language);
        const goal = HOLD_GOALS[2];
        await seed({
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, hold: { current: HOLD_GOALS[1], successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        await exerciseTile(page, tl('voice.hold.title')).click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const picture = page.getByRole('img', { name: templatePattern('voice.hold.notes', false, language) });
        const showWhole = async (...controls: Locator[]) => {
          for (const control of controls) {
            await expect(control).toBeInViewport({ ratio: 1 });
            await expectNotCovered(control);
            expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            expect(await control.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
          }
          await expectNoHorizontalOverflow(page);
        };

        const chip = page.getByRole('button', { name: templatePattern('voice.note', false, language) });
        const accept = button(tl('voice.hold.tryGoal', { n: goal }));
        await showWhole(chip, accept, button(tl('exercise.suggestionDismiss')));
        await expect(page.getByText(tl('voice.hold.offer', { n: goal }))).toBeInViewport({ ratio: 1 });
        await expect(button(tl('start.begin'))).toHaveCount(0);
        const place = await picture.boundingBox();
        await accept.click();
        await showWhole(button(tl('start.begin')));
        expect(await picture.boundingBox()).toEqual(place);
        const numbers = await Promise.all((await picture.getByText(/^\d+$/).all()).map(async (number) => (await number.boundingBox())!));
        expect(numbers.length).toBeGreaterThan(1);
        numbers.slice(1).forEach((number, i) => expect(number.x).toBeGreaterThan(numbers[i]!.x + numbers[i]!.width));

        await chip.click();
        const sheet = page.getByRole('dialog', { name: tl('voice.easyNote') });
        const inSheet = (name: string) => sheet.getByRole('button', { name, exact: true });
        await showWhole(...(['voice.easyNote.lower', 'voice.easyNote.higher', 'voice.easyNote.listen', 'common.close'] as const).map((key) => inSheet(tl(key))));
        await inSheet(tl('common.close')).click();
        await expect(chip).toBeFocused();
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the offer of minor and the levels sheet show whole, and the choice moves nothing`, async ({ page, seed }) => {
        const tl = createT(language);
        await seed({
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, arpeggio: { current: 'major', successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        const tile = exerciseTile(page, tl('voice.arpeggio.title'));
        await expect(tile).toBeInViewport({ ratio: 1 });
        await expectNotCovered(tile);
        await tile.click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const level = (id: ArpeggioLevel) => tl('voice.level.name', { n: ARPEGGIO_LEVELS.indexOf(id) + 1, name: tl(`functional.mode.${ARPEGGIOS[id].mode}`) });
        const picture = page.getByRole('img', { name: templatePattern('voice.arpeggio.notes', false, language) });

        await expectFits(page, button(level('major')), page.getByText(tl('voice.arpeggio.offer.minor')), button(tl('voice.level.accept', { n: 2 })), button(tl('exercise.suggestionDismiss')));
        await expect(button(tl('start.begin'))).toHaveCount(0);
        const place = await picture.boundingBox();
        await button(level('major')).click();
        const sheet = page.getByRole('dialog', { name: tl('voice.arpeggio.title') });
        const [major, minor] = (['major', 'minor'] as const).map((id) => sheet.getByRole('button', { name: level(id) }));
        // The dialog slides in.
        await expect(minor!).toBeInViewport({ ratio: 1 });
        await expectFits(page, major!, minor!, sheet.getByRole('button', { name: tl('common.close') }));
        await minor!.click();

        await expectFits(page, button(level('minor')), button(tl('start.begin')), page.getByText(tl('voice.pattern.task')));
        expect(await picture.boundingBox()).toEqual(place);
        // The degree of the middle line stays clear of the notes and of the name under the lowest.
        const degree = (await picture.getByText(writeDegree(language, ARPEGGIOS.minor.degrees[1]!), { exact: true }).boundingBox())!;
        expect(degree.x).toBeGreaterThanOrEqual(place!.x);
        const root = (await picture.getByText(noteName(ROOT, language), { exact: true }).boundingBox())!;
        expect(degree.y + degree.height).toBeLessThanOrEqual(root.y);
        await page.getByRole('button', { name: tl('app.homeLabel') }).click();
        await expect(tile).toContainText(tl('voice.level.tile', { name: tl('functional.mode.minor'), n: 2 }));
        await expectNotCovered(tile);
        await expectNoHorizontalOverflow(page);
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the longest offer moves nothing`, async ({ page, seed }) => {
        // In French "1er" is longer than "2e".
        const [from, offer] = language === 'fr' ? ['majorFirst', 'minorFirst'] as const : ['majorSecond', 'minorSecond'] as const;
        const tl = createT(language);
        await seed({
          ...TENOR,
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, arpeggio: { current: from, successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        await exerciseTile(page, tl('voice.arpeggio.title')).click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const picture = page.getByRole('img', { name: templatePattern('voice.arpeggio.notes', false, language) });
        await expectFits(page, page.getByText(tl(`voice.arpeggio.offer.${offer}`)), page.getByRole('group').getByRole('button').first(), button(tl('exercise.suggestionDismiss')));
        const place = await picture.boundingBox();
        await button(tl('exercise.suggestionDismiss')).click();
        await expect(button(tl('start.begin'))).toBeInViewport({ ratio: 1 });
        expect(await picture.boundingBox()).toEqual(place);
      });

      test(`${language}: the sheet shows every level and which are outside the range`, async ({ page, seed }) => {
        const tl = createT(language);
        await seed({
          settings: { measuredRange: { low: 50, high: 58 }, language },
          voice: { ...TENOR.voice, arpeggio: { current: 'majorFirst', successDays: [], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        await exerciseTile(page, tl('voice.arpeggio.title')).click();
        const level = (id: ArpeggioLevel) => tl('voice.level.name', { n: ARPEGGIO_LEVELS.indexOf(id) + 1, name: tl(`functional.mode.${ARPEGGIOS[id].mode}`) });
        await page.getByRole('button', { name: level('majorFirst'), exact: true }).click();
        const sheet = page.getByRole('dialog', { name: tl('voice.arpeggio.title') });
        for (const id of ARPEGGIO_LEVELS) {
          const option = sheet.getByRole('button', { name: level(id) });
          await expect(option).toBeEnabled({ enabled: id !== 'minorFirst' && id !== 'majorSecond' });
          await expectFits(page, option);
        }
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: Leaps, its offer and its levels show whole`, async ({ page, seed }) => {
        const tl = createT(language);
        await seed({
          ...TENOR,
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, leaps: { current: 'fourths', successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        await exerciseTile(page, tl('voice.leaps.title')).click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const level = (id: LeapLevel) => tl('voice.level.name', { n: LEAP_LEVELS.indexOf(id) + 1, name: tl(`voice.leaps.${id}`) });
        const picture = page.getByRole('img', { name: templatePattern('voice.leaps.notes', false, language) });
        await expectFits(page, button(level('fourths')), page.getByText(tl('voice.leaps.offer')), button(tl('voice.level.accept', { n: 2 })), button(tl('exercise.suggestionDismiss')));
        const place = await picture.boundingBox();
        await button(level('fourths')).click();
        const sheet = page.getByRole('dialog', { name: tl('voice.leaps.title') });
        const fifths = sheet.getByRole('button', { name: level('fifths') });
        // The dialog slides in.
        await expect(fifths).toBeInViewport({ ratio: 1 });
        await expectFits(page, sheet.getByRole('button', { name: level('fourths') }), fifths);
        await fifths.click();
        await expectFits(page, button(level('fifths')), button(tl('start.begin')), page.getByText(tl('voice.pattern.task')));
        expect(await picture.boundingBox()).toEqual(place);
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the home shows whole whatever was done today, with its main action in view`, async ({ page, seed }) => {
        const tl = createT(language);
        const done = tl('voice.today.done');
        const panel = page.getByRole('tabpanel', { name: tl('pager.voice') });
        const button = (name: string) => panel.getByRole('button', { name, exact: true });
        const title = (name: string) => panel.getByRole('heading', { name, exact: true });
        const [warmUp, hold, scale, arpeggios, start, again] = [tl('voice.warmUp'), tl('voice.hold.title'), tl('voice.scale.title'), tl('voice.arpeggio.title'), tl('start.begin'), tl('voice.again')];
        const leaps = tl('voice.leaps.title');
        const scaleTile = `${scale} ${tl('voice.scale.tile')}`;
        const arpeggioTile = `${arpeggios} ${tl('voice.level.tile', { name: tl('functional.mode.major'), n: 1 })}`;
        const leapsTile = `${leaps} ${tl('voice.level.tile', { name: tl('voice.leaps.fourths'), n: 1 })}`;
        const states: [VoicePart[], Locator[]][] = [
          [[], [title(warmUp), button(start), button(`${hold} ${tl('voice.hold.tile')}`), button(scaleTile), button(arpeggioTile), button(leapsTile)]],
          [['hold', 'scale', 'arpeggio', 'leaps'], [title(warmUp), button(start), button(`${hold} ${done}`), button(`${scale} ${done}`), button(`${arpeggios} ${done}`), button(`${leaps} ${done}`)]],
          [['warmUp'], [title(warmUp), button(again), title(hold), panel.getByText(tl('voice.hold.task')), button(start), button(scaleTile), button(arpeggioTile), button(leapsTile)]],
          [['warmUp', 'hold'], [title(warmUp), button(again), title(scale), panel.getByText(tl('voice.pattern.task')), button(start), button(`${hold} ${done}`), button(arpeggioTile), button(leapsTile)]],
          [['warmUp', 'hold', 'scale'], [title(warmUp), button(again), title(arpeggios), panel.getByText(tl('voice.pattern.task')), button(start), button(`${hold} ${done}`), button(`${scale} ${done}`), button(leapsTile)]],
          [['warmUp', 'hold', 'scale', 'arpeggio'], [title(warmUp), button(again), title(leaps), panel.getByText(tl('voice.pattern.task')), button(start), button(`${hold} ${done}`), button(`${scale} ${done}`), button(`${arpeggios} ${done}`)]],
          [[...VOICE_PARTS], [title(tl('voice.today.all')), button(again), button(`${hold} ${done}`), button(`${scale} ${done}`), button(`${arpeggios} ${done}`), button(`${leaps} ${done}`)]],
        ];
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        for (const [parts, shown] of states) {
          await reloadWith(page, doneToday(...parts));
          await waitForAppFont(page);
          await openVoice(page, language);
          // The other pages stay mounted: only this one is on screen.
          await expectFitsIn(panel, page, [...shown, panel.getByText(tl('voice.rest')), panel.getByRole('button', { name: templatePattern('voice.range', false, language) })]);
        }
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the warm-up shows whole, from its card to its last step`, async ({ page, seed, voice }) => {
        const tl = createT(language);
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        const card = page.getByRole('region', { name: tl('voice.warmUp') });
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const title = (name: string) => page.getByRole('heading', { name, exact: true });
        const start = card.getByRole('button', { name: tl('start.begin'), exact: true });
        for (const part of [start, title(tl('voice.warmUp')), card.getByText(tl('voice.warmUp.minutes', { n: warmUpMinutes(WARM_UP) })), card.getByText(tl('voice.rest')), ...(await card.getByRole('listitem').all())]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        // The names of the steps stay apart.
        const names = await Promise.all(WARM_UP.map(({ id }) => card.getByText(tl(`voice.warmUp.${id}`), { exact: true }).boundingBox()));
        for (let i = 1; i < names.length; i++) expect(names[i]!.x - (names[i - 1]!.x + names[i - 1]!.width)).toBeGreaterThanOrEqual(4);
        await expectNoHorizontalOverflow(page);
        expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44);

        await voice.deny();
        await start.click();
        await expectFits(page, button(tl('sing.retry')), button(tl('voice.warmUp.noMic')), page.getByText(tl('sing.micDenied')));
        await button(tl('voice.warmUp.noMic')).click();
        for (const [i, { id }] of WARM_UP.entries()) {
          const marks = page.getByRole('img', { name: tl('voice.warmUp.progress', { n: i + 1, total: WARM_UP.length }) });
          const skip = button(tl('sing.skip'));
          await expectFits(page, title(tl(`voice.warmUp.${id}`)), page.getByText(tl(`voice.warmUp.${id}.task`)), marks, skip, button(tl('voice.pause')));
          const [marksBox, skipBox] = [(await marks.boundingBox())!, (await skip.boundingBox())!];
          expect(marksBox.x + marksBox.width).toBeLessThanOrEqual(skipBox.x);
          if (i === 0) {
            await button(tl('voice.pause')).click();
            await expectFits(page, button(tl('voice.resume')), button(tl('voice.warmUp.end')), says(page, tl('voice.paused')));
          }
          await skip.click();
        }
        await expect(start).toBeFocused();

        await start.click();
        await expectFits(page, says(page, tl('voice.breathe')), says(page, tl('voice.warmUp.micReady')));
        await button(tl('sing.skip')).click();
        await expect(says(page, tl('voice.takeTime'))).toBeVisible();
        await expectFits(page, says(page, tl('voice.takeTime')), says(page, tl('voice.closer')));
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: without microphone support the warm-up says so and goes on, its button on one line`, async ({ page, seed }) => {
        await page.addInitScript(() => {
          Object.defineProperty(Navigator.prototype, 'mediaDevices', { configurable: true, get: () => undefined });
        });
        const tl = createT(language);
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        await waitForAppFont(page);
        await openVoice(page, language);
        await page.getByRole('region', { name: tl('voice.warmUp') }).getByRole('button', { name: tl('start.begin'), exact: true }).click();
        const goOn = page.getByRole('button', { name: tl('voice.warmUp.noMic'), exact: true });
        await expectFits(page, page.getByText(tl('sing.micUnsupported')), goOn);
        await expectOneLine(goOn);
        await goOn.click();
        await expect(says(page, tl('voice.breathe'))).toBeVisible();
      });
    }

    // German has the longest words.
    test('Hold a note keeps its picture in place and its actions in view, from Ready to the ending', async ({ page, seed, voice }) => {
      // Three whole turns, heard and sung.
      test.slow();
      const tl = createT('de');
      await seed({ ...TENOR, settings: { ...TENOR.settings, language: 'de' } });
      await page.goto('/');
      await waitForAppFont(page);
      await openVoice(page, 'de');
      await exerciseTile(page, tl('voice.hold.title')).click();
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const picture = page.getByRole('img', { name: templatePattern('voice.hold.notes', false, 'de') });
      const place = await picture.boundingBox();
      const turnMarks = (n: number) => page.getByRole('img', { name: tl('placement.voice.progress', { n, total: TURNS }) });
      const fits = (...parts: Locator[]) => expectFits(page, ...parts);
      const inPlace = async () => expect(await picture.boundingBox()).toEqual(place);

      await button(tl('start.begin')).click();
      await expect(announced(page)).toHaveText(tl('voice.listen'));
      await fits(turnMarks(1), button(tl('sing.skip')), button(tl('voice.pause')));
      const [marks, skip] = [(await turnMarks(1).boundingBox())!, (await button(tl('sing.skip')).boundingBox())!];
      expect(marks.x + marks.width).toBeLessThanOrEqual(skip.x);
      await inPlace();
      const pausePlace = await button(tl('voice.pause')).boundingBox();
      await button(tl('voice.pause')).click();
      await expect(announced(page)).toHaveText(tl('voice.paused'));
      await inPlace();
      await button(tl('voice.resume')).click();
      await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
      expect(await button(tl('voice.pause')).boundingBox()).toEqual(pausePlace);
      await inPlace();
      // A semitone low, up to the goal.
      await voice.sing(midiToFrequency(NOTE - 1));
      await expect(announced(page)).toContainText(tl('voice.hold.low'), PHASE_TIMEOUT);
      await voice.silence();
      await fits(button(tl('sing.retry')), button(tl('sing.compareLabel')), button(tl('exercise.next')), announced(page));
      const inBand = await announced(page).evaluate((el) => el.getBoundingClientRect().height <= el.parentElement!.clientHeight);
      expect(inBand).toBe(true);
      await inPlace();

      await button(tl('exercise.next')).click();
      await expect(announced(page)).toHaveText(tl('sing.noVoice'), PHASE_TIMEOUT);
      await fits(button(tl('sing.retry')), page.getByText(tl('voice.closer')), button(tl('exercise.next')));
      await inPlace();

      // An octave lower: one line, under the numbers of the seconds and over the seconds held.
      await button(tl('exercise.next')).click();
      await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
      await voice.sing(midiToFrequency(NOTE - 12));
      await expect(announced(page)).toContainText(tl('voice.hold.steady'), PHASE_TIMEOUT);
      await voice.silence();
      const octave = picture.getByText(tl('voice.octaveBelow'));
      await expect(octave).toBeInViewport({ ratio: 1 });
      const words = (await octave.boundingBox())!;
      expect(words.height).toBeLessThan(24);
      const number = (await picture.getByText(String(GOAL), { exact: true }).boundingBox())!;
      expect(words.y).toBeGreaterThanOrEqual(number.y + number.height);
      await inPlace();

      await button(tl('exercise.next')).click();
      await fits(button(tl('common.done')), button(tl('voice.again')), page.getByText(tl.plural('app.dayStreak', 1)), page.getByRole('heading', { name: tl('voice.finished') }));
    });
  });
}

// Keep fresh loads at each size above. The three sung attempts take real time, so check each
// result at every size before continuing the same exercise in the languages with the widest buttons.
// The scale and the leaps share every word with Arpeggios but their names, so one language is enough.
test.describe('Arpeggios, Scale and Leaps across screen sizes', () => {
  test.use({ viewport: VOICE_SIZES[0], reducedMotion: 'reduce' });

  for (const [language, id, pattern] of [['de', 'arpeggio', MAJOR], ['it', 'arpeggio', MAJOR], ['pt', 'arpeggio', MAJOR], ['de', 'scale', SCALE], ['de', 'leaps', LEAPS.fourths]] as const) {
    test(`${language}: ${en[`voice.${id}.title`]} shows whole, with its longest results and the way higher`, async ({ page, seed, voice }) => {
      test.slow();
      const tl = createT(language);
      await seed({ ...TENOR, settings: { ...TENOR.settings, language } });
      await page.goto('/');
      await waitForAppFont(page);
      await openVoice(page, language);
      const tile = exerciseTile(page, tl(`voice.${id}.title`));
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const picture = page.getByRole('img', { name: templatePattern(`voice.${id}.notes`, false, language) });
      const turn = tl('voice.turn');
      const landed = tl('voice.pattern.landed');
      const places = new Map<number, Awaited<ReturnType<Locator['boundingBox']>>>();

      async function atEachSize(phase: string, check: (width: number) => Promise<void>) {
        for (const size of VOICE_SIZES) {
          await test.step(`${phase} at ${size.width}×${size.height}`, async () => {
            await page.setViewportSize(size);
            await check(size.width);
          });
        }
      }
      const inPlace = async (width: number) => expect(await picture.boundingBox()).toEqual(places.get(width));

      await atEachSize('Home', async () => {
        await expect(tile).toBeInViewport({ ratio: 1 });
        await expectNotCovered(tile);
      });
      await tile.click();
      await atEachSize('Ready', async width => {
        await expectFits(page, button(tl('start.begin')), page.getByText(tl('voice.pattern.task')));
        places.set(width, await picture.boundingBox());
      });
      await button(tl('start.begin')).click();
      await expect(announced(page)).toHaveText(tl('voice.listen'));
      await atEachSize('Listen', async () => {
        await expectFits(page, page.getByRole('img', { name: tl(`voice.${id}.progress`, { n: 1, total: TURNS }) }), button(tl('sing.skip')), button(tl('voice.pause')));
      });

      // The lowest note a little low: the arrow has the least room.
      await singPattern(page, voice, ROOT, turn, [-70], pattern);
      await expect(announced(page)).toContainText(tl('voice.pattern.lowAt', { n: 1, total: pattern.degrees.length }));
      await atEachSize('Low note', async width => {
        await expectFits(page, button(tl('sing.retry')), button(tl('sing.compareLabel')), button(tl('exercise.next')), announced(page));
        await inPlace(width);
      });
      await button(tl('sing.retry')).click();

      // An octave lower: the sentence is one line, clear of the notes and their names.
      await singPattern(page, voice, ROOT - 12, turn, [], pattern);
      await expect(announced(page)).toContainText(landed);
      const octave = picture.getByText(tl('voice.octaveBelow'));
      await atEachSize('Octave below', async width => {
        await expect(octave).toBeInViewport({ ratio: 1 });
        const box = (await octave.boundingBox())!;
        expect(box.height).toBeLessThan(24);
        const name = (await picture.getByText(noteName(ROOT, language), { exact: true }).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(name.x + name.width);
        await expectFits(page, button(tl('exercise.next')), button(tl('voice.again')), announced(page));
        await inPlace(width);
      });

      await button(tl('exercise.next')).click();
      await button(tl('sing.skip')).click();
      await singPattern(page, voice, ROOT + 1, turn, [], pattern);
      await expect(announced(page)).toHaveText(landed);
      await atEachSize('Higher offer', async width => {
        await expectFits(page, page.getByText(tl('voice.pattern.ask')), page.getByText(tl('voice.pattern.easy')), button(tl('exercise.suggestionDismiss')), button(tl('voice.pattern.higher')), button(tl('common.done')));
        await expectOneLine(button(tl('exercise.suggestionDismiss')));
        await expectOneLine(button(tl('voice.pattern.higher')));
        await inPlace(width);
      });
      await button(tl('exercise.suggestionDismiss')).click();
      await atEachSize('Ending', async () => {
        await expectFits(page, button(tl('common.done')), button(tl('voice.again')), page.getByText(tl.plural(`voice.${id}.done`, 2)));
      });
    });
  }
});
