import { INTRO_ROUNDS } from '../../../shared/logic/intro';
import { act, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { Settings } from '../../../core/settings/logic/settings';
import { beforeEach, describe, expect, it } from 'vitest';
import { LANGUAGES, createT, type Language } from '../../../core/i18n/translations';
import { DICTIONARIES } from '../../../test/dictionaries';
import { degreeGroup, degreeKey, renderApp, resolutionButton } from '../../../test/app';
import { engine } from '../../../test/audio';
import { degreeFunction, MASTERY_MIN_ANSWERS, MASTERY_MIN_RIGHT, rightAnswer } from '../../../test/functional';
import { fq, functionalQuestions, scheduledNotes as notes } from '../../../test/functionalQuestions';
import { en, escapeRegExp, keyNames, t } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

/**
 * Degrees with a screen reader and with `autoPlay` off (story #131, designer §10): names, focus, one announcement
 * of the result, the playing state in the buttons' names. happy-dom has no layout: sizes are in the E2E suite.
 */

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const cadenceButton = () => button(new RegExp(`^${en['functional.cadence']}`));
const noteButton = () => button(new RegExp(`^${en['functional.note']}`));
const next = () => button(new RegExp(en['exercise.next']));
const skip = () => button(new RegExp(en['exercise.skip']));
const lastSchedule = () => engine.playSchedule.mock.calls.at(-1)?.[0];

/** Every live region currently in the document. */
const liveRegions = () => Array.from(document.querySelectorAll('[aria-live], [role="status"], [role="alert"]'));
/** The live regions whose text carries the result ("It was …"). */
const resultRegions = (wasText: string) => liveRegions().filter((region) => region.textContent?.includes(wasText));

const LEVEL_1 = ['1', '3', '5'] as const;
function seedMasteredLevel1(): void {
  const rounds = Math.max(MASTERY_MIN_RIGHT, Math.ceil(MASTERY_MIN_ANSWERS / LEVEL_1.length));
  seedFunctional({ answers: Array.from({ length: rounds }, () => LEVEL_1.map((d) => rightAnswer(d))).flat() });
}

/** Renders the app, brings the Degrees page into view and starts its exercise (the page's names in `language`). */
async function startDegrees(language: Language = 'en'): Promise<UserEvent> {
  const tl = createT(language);
  const { user } = renderApp();
  await user.click(screen.getByRole('radio', { name: tl('pager.degrees') }));
  const page = screen.getByRole('tabpanel', { name: tl('pager.train') });
  await user.click(within(page).getByRole('button', { name: tl('start.begin') }));
  return user;
}

/** `a` comes before `b` in the document (the tab order of buttons without tabindex). */
const before = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

/** Past the rounds that add a line of help. */
const seedPastIntro = () => seedFunctional({ answers: Array.from({ length: INTRO_ROUNDS }, () => rightAnswer('1')) });

describe('Degrees with a screen reader', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings({ autoPlay: false });
  });

  describe('autoPlay off', () => {
    it('Next plays nothing and moves the focus to Note; Note plays the cadence, then the note alone', async () => {
      const second = fq('3');
      functionalQuestions.push(fq('5'), second);
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      expect(next()).toHaveFocus();
      await user.click(next());

      expect(engine.playSchedule).not.toHaveBeenCalled();
      expect(noteButton()).toHaveFocus();
      await user.click(noteButton());
      expect(lastSchedule()).toEqual(notes.round(second, settings));
      await user.click(noteButton());
      expect(lastSchedule()).toEqual(notes.note(second, settings));
    });

    it('Skip also plays nothing and focuses Note of the new round', async () => {
      functionalQuestions.push(fq('5'), fq('3'));
      const user = await startDegrees();
      await user.click(skip());
      expect(engine.playSchedule).not.toHaveBeenCalled();
      expect(noteButton()).toHaveFocus();
    });

    it('announces nothing by itself: no live region has text before the answer', async () => {
      functionalQuestions.push(fq('5'));
      await startDegrees();
      for (const region of liveRegions()) expect(region).toBeEmptyDOMElement();
    });
  });

  describe('focus', () => {
    it('with autoPlay on, Start, Next and Skip focus Note too', async () => {
      seedSettings({ autoPlay: true });
      functionalQuestions.push(fq('5'), fq('3'), fq('1'));
      const user = await startDegrees();
      expect(noteButton()).toHaveFocus();
      await user.click(degreeKey('5'));
      expect(next()).toHaveFocus();
      await user.click(next());
      expect(noteButton()).toHaveFocus();
      await user.click(skip());
      expect(noteButton()).toHaveFocus();
    });

    it('goes Skip, Cadence, Replay, the help, Note, then the degree keys, in the tab order', async () => {
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      expect(noteButton()).toHaveFocus();
      for (const degree of LEVEL_1) {
        await user.tab();
        expect(degreeKey(degree)).toHaveFocus();
      }
      const ordered = [button(en['app.homeLabel']), skip(), cadenceButton(), button(en['exercise.replay']), button(en['help.open']), noteButton(), degreeKey('1')];
      for (let i = 1; i < ordered.length; i++) expect(before(ordered[i - 1] as HTMLElement, ordered[i] as HTMLElement)).toBe(true);
    });

    it('after a miss the order is the offer, the keys, the way home, Compare, Try again, Next', async () => {
      seedMasteredLevel1();
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      await user.click(degreeKey('3'));
      const accept = button(t('exercise.suggestionAccept', { n: 2 }));
      const stay = button(en['exercise.suggestionDismiss']);
      const ordered = [accept, stay, ...within(degreeGroup()).getAllByRole('button'), resolutionButton(), button(en['sing.compare']), button(new RegExp(`^${en['sing.retry']}`)), next()];
      for (let i = 1; i < ordered.length; i++) expect(before(ordered[i - 1] as HTMLElement, ordered[i] as HTMLElement)).toBe(true);
    });

    it('"Stay here" focuses Next; accepting focuses Note of the new round', async () => {
      seedMasteredLevel1();
      functionalQuestions.push(fq('5'), fq('3'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      await user.click(button(en['exercise.suggestionDismiss']));
      expect(next()).toHaveFocus();
      await user.click(next());
      expect(noteButton()).toHaveFocus();
    });

    it('accepting the offer moves the focus to Note, with autoPlay off and nothing played', async () => {
      seedMasteredLevel1();
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      await user.click(button(t('exercise.suggestionAccept', { n: 2 })));
      expect(noteButton()).toHaveFocus();
      expect(engine.playSchedule).not.toHaveBeenCalled();
    });
  });

  describe('names', () => {
    it('the group and the keys are named from the dictionary; empty slots are not in the accessibility tree', async () => {
      functionalQuestions.push(fq('5'));
      await startDegrees();
      expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.group']);
      const keys = within(degreeGroup()).getAllByRole('button');
      expect(keys.map((key) => key.getAttribute('aria-label'))).toEqual(keyNames(LEVEL_1));
      // The seven slots hold three buttons; the four empty ones are hidden from assistive technology.
      const hidden = Array.from(degreeGroup().children).filter((slot) => slot.getAttribute('aria-hidden') === 'true');
      expect(degreeGroup().children).toHaveLength(7);
      expect(hidden).toHaveLength(4);
    });

    it('the Cadence and Note buttons carry the playing state in their names', async () => {
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      let resolveFirst: (result: { total: number; startsInMs: number }) => void = () => {};
      engine.playSchedule.mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)));
      await user.click(noteButton());
      // The first Note plays the cadence first: the Cadence button shows its playing state.
      expect(cadenceButton()).toHaveAccessibleName(new RegExp(`^${escapeRegExp(en['functional.cadence'])}: .+${escapeRegExp(t('exercise.playing', { label: '' }))}$`));
      await act(async () => resolveFirst({ total: 0.05, startsInMs: 0 }));
    });
  });

  describe('the result is announced once', () => {
    it('is in one polite atomic live region, whatever plays or lights afterwards', async () => {
      settings = seedSettings({ autoPlay: true });
      functionalQuestions.push(fq('3'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));

      const was = t('functional.was', { degree: '3' });
      const regions = resultRegions(was);
      expect(regions).toHaveLength(1);
      expect(regions[0]).toHaveAttribute('aria-live', 'polite');
      expect(regions[0]).toHaveAttribute('aria-atomic', 'true');
      const text = regions[0]?.textContent;
      expect(text).toContain(en['exercise.wrong']);
      expect(text).toContain(t('functional.chosen', { degree: '5' }));

      // The resolution plays and lights keys, a replay is asked: the announced text does not change.
      await user.click(resolutionButton());
      expect(resolutionButton()).toHaveAccessibleName(
        t('exercise.playing', { label: t('functional.resolution', { degree: '3' }) }),
      );
      expect(resultRegions(was)).toEqual(regions);
      expect(regions[0]?.textContent).toBe(text);
      // The keys carry their state in `aria-current`, never in a live region.
      expect(within(degreeGroup()).queryByRole('status')).toBeNull();
      expect(degreeGroup().closest('[aria-live]')).toBeNull();
    });

    it('the level offer is its own status and never repeats the result', async () => {
      seedMasteredLevel1();
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      const banner = screen.getByRole('status');
      expect(banner).toHaveTextContent(t('exercise.levelUp', { n: 2 }));
      expect(banner).not.toHaveTextContent(t('functional.was', { degree: '5' }));
      expect(resultRegions(t('functional.was', { degree: '5' }))).toHaveLength(1);
      expect(banner.contains(button(t('exercise.suggestionAccept', { n: 2 })))).toBe(true);
    });

    it('the first rounds add where home is, degrees in words', async () => {
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      expect(resultRegions(t('functional.was', { degree: '5' }))[0]).toHaveTextContent(t('functional.homeward', { home: '1', degree: '5' }));
    });

    it('a right answer says only "Correct! It was 5", with no second sentence', async () => {
      seedPastIntro();
      functionalQuestions.push(fq('5'));
      const user = await startDegrees();
      await user.click(degreeKey('5'));
      const region = resultRegions(t('functional.was', { degree: '5' }))[0];
      expect(region?.textContent?.trim()).toBe(`${en['exercise.correct']} ${t('functional.was', { degree: '5' })}`);
    });

    it('Italian writes the degrees in Roman numerals and says what the right one does in the key', async () => {
      seedSettings({ autoPlay: false, language: 'it' });
      seedPastIntro();
      const it = createT('it');
      functionalQuestions.push(fq('5'));
      const user = await startDegrees('it');
      const keys = within(screen.getByRole('group', { name: it('functional.answers.group') }));
      const key = (degree: string) => keys.getByRole('button', { name: new RegExp(`^${it('functional.degree', { degree })}`) });
      expect(key('1')).toHaveTextContent(/^I(?!I|V)/);
      expect(key('5')).toHaveTextContent(/^V(?!I)/);
      expect(keys.queryByText('5')).not.toBeInTheDocument();
      await user.click(key('1'));
      expect(screen.getByText(it('functional.was', { degree: `V, ${degreeFunction('it', 'major', '5')}` }))).toBeInTheDocument();
    });

    it.each(LANGUAGES)('a wrong answer reads as two separate sentences in %s', async (language) => {
      seedSettings({ autoPlay: false, language });
      seedPastIntro();
      const tl = createT(language);
      expect(DICTIONARIES[language]['exercise.wrong']).toMatch(/[.!?]$/);
      functionalQuestions.push(fq('3'));
      const user = await startDegrees(language);
      await user.click(
        within(screen.getByRole('group', { name: tl('functional.answers.group') })).getByRole('button', { name: new RegExp(`^${tl('functional.degree', { degree: '5' })}`) }),
      );
      // Italian adds what the degree does in the key.
      const role = degreeFunction(language, 'major', '3');
      const was = tl('functional.was', { degree: role ? `3, ${role}` : '3' });
      const region = resultRegions(was)[0]?.cloneNode(true) as HTMLElement;
      for (const written of region.querySelectorAll('[aria-hidden="true"]')) written.remove();
      expect(region.textContent?.replace(/\s+/g, ' ').trim()).toBe(
        `${tl('exercise.wrong')} ${was} ${tl('functional.chosen', { degree: '5' })}`.replace(/\s+/g, ' '),
      );
    });
  });
});
