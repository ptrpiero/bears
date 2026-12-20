import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { chipName, degreeKey, degreesStart, dialog, homePage, renderApp, selectDegrees } from '../../../test/app';
import { customSpec, listeningRange, degreeSymbol, FUNCTIONAL_LEVELS, loadFunctional, MIN_CUSTOM_DEGREES, rightAnswer, MASTERY_MIN_ANSWERS, MASTERY_MIN_RIGHT, type DegreeId } from '../../../test/functional';
import { rangeForVoices } from '../../../core/music/logic/voices';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import { mic, singAttempt } from '../../../test/mic';
import { fm, fq, functionalQuestions } from '../../../test/functionalQuestions';
import { degreeName, en, spokenDegree, t } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

const degreesPage = () => homePage(en['pager.train']);
const levelChip = (name: string) => within(degreesPage()).getByRole('button', { name: chipName(name) });
const levelSheet = () => within(dialog(en['start.level']));
const customRadio = () => levelSheet().getByRole('radio', { name: new RegExp(`^${en['level.custom']}`) });
const customSheetTitle = () => en['functional.custom.title'];
/** The sheet's count, in its polite live region. */
const count = (n: number) => within(dialog(customSheetTitle())).getByRole('status').textContent === t.plural('functional.custom.count', n, { n });
const customSheet = () => within(dialog(customSheetTitle()));
const checkbox = (degree: DegreeId) => customSheet().getByRole('checkbox', { name: degreeName(degree) });
const keys = () => within(screen.getByRole('group', { name: en['functional.answers.group'] })).getAllByRole('button');

function openDegrees(): UserEvent {
  const { user } = renderApp();
  selectDegrees();
  return user;
}

describe('Degrees: custom degree set (#139)', () => {
  beforeEach(() => {
    seedSettings({ timbre: 'sine' });
  });

  it('ends the level list with Custom, hinting the degrees of the level it starts from', async () => {
    seedFunctional({ level: 2 });
    const user = openDegrees();
    await user.click(levelChip(t('level.n', { n: 2 })));
    const radios = levelSheet().getAllByRole('radio');
    expect(radios).toHaveLength(Object.keys(FUNCTIONAL_LEVELS).length + 1);
    expect(radios.at(-1)).toBe(customRadio());
    expect(customRadio()).toHaveAccessibleName(new RegExp(`^${en['level.custom']} ?, 1 2 3 4 5$`));
    expect(customRadio().parentElement).toHaveTextContent('1 2 3 4 5');
    expect(customRadio()).not.toBeChecked();
  });

  it('opens the degrees sheet when picked, again when already picked, and never switches to a numbered level', async () => {
    seedFunctional({ level: 1 });
    const user = openDegrees();
    await user.click(levelChip(t('level.n', { n: 1 })));
    await user.click(customRadio());
    expect(customSheet().getAllByRole('checkbox')).toHaveLength(12);
    expect(loadFunctional().custom).toEqual({ degrees: ['1', '3', '5'], active: true });
    await user.click(checkbox('2'));
    await user.click(checkbox('4'));
    expect(screen.getByRole('dialog', { name: customSheetTitle() })).toBeInTheDocument();
    await user.click(within(dialog(customSheetTitle())).getByRole('button', { name: en['common.close'] }));
    expect(screen.queryByRole('dialog', { name: customSheetTitle() })).toBeNull();
    // The chip says Custom, not a level, and the stored level stays the numbered one it came from.
    expect(levelChip(en['level.custom'])).toBeInTheDocument();
    expect(loadFunctional()).toMatchObject({ level: 1, custom: { degrees: ['1', '2', '3', '4', '5'], active: true } });
    await user.click(levelChip(en['level.custom']));
    expect(customRadio()).toBeChecked();
    expect(customRadio().parentElement).toHaveTextContent('1 2 3 4 5');
    await user.click(customRadio());
    expect(screen.getByRole('dialog', { name: customSheetTitle() })).toBeInTheDocument();
  });

  it('names the degrees as the keys do, the flat ones in words, and shows them as symbols', async () => {
    seedFunctional({ custom: ['1', 'b3', '5'] });
    const user = openDegrees();
    await user.click(levelChip(en['level.custom']));
    await user.click(customRadio());
    expect(checkbox('b3')).toHaveAccessibleName(t('functional.degree.flat', { n: '3' }));
    expect(checkbox('#4')).toHaveAccessibleName(t('functional.degree.sharp', { n: '4' }));
    for (const degree of ['b2', '#4']) expect(checkbox(degree as DegreeId).parentElement).toHaveTextContent(degreeSymbol(degree));
  });

  it(`locks the last ${MIN_CUSTOM_DEGREES} degrees, so the set never goes below the minimum`, async () => {
    seedFunctional({ custom: ['1', '3', '5'] });
    const user = openDegrees();
    await user.click(levelChip(en['level.custom']));
    await user.click(customRadio());
    await user.click(checkbox('3'));
    expect(count(2)).toBe(true);
    // Locked, not disabled: still focusable, and a tap changes nothing.
    for (const degree of ['1', '5'] as const) {
      expect(checkbox(degree)).toHaveAttribute('aria-disabled', 'true');
      expect(checkbox(degree)).not.toBeDisabled();
    }
    expect(checkbox('2')).not.toHaveAttribute('aria-disabled');
    checkbox('1').focus();
    expect(checkbox('1')).toHaveFocus();
    await user.click(checkbox('1'));
    expect(checkbox('1')).toBeChecked();
    expect(loadFunctional().custom?.degrees).toEqual(['1', '5']);
    // Adding one frees the others again.
    await user.click(checkbox('4'));
    expect(checkbox('1')).not.toHaveAttribute('aria-disabled');
    expect(count(3)).toBe(true);
  });

  it('hints its mode and register like a level: the minor word for a minor set, "Wide" for a chromatic major one', async () => {
    seedFunctional({ custom: ['1', 'b3', '5'] });
    const user = openDegrees();
    await user.click(levelChip(en['level.custom']));
    const minorHint = t('functional.levelHint', { degrees: `1 ${degreeSymbol('b3')} 5`, word: en['functional.mode.minor'] });
    expect(customRadio().parentElement).toHaveTextContent(minorHint);
    expect(customRadio()).toHaveAccessibleName(new RegExp(`^${en['level.custom']} ?, ${t('functional.levelHint', { degrees: `1, ${spokenDegree('b3')}, 5`, word: en['functional.mode.minor'] })}$`));
    await user.click(customRadio());
    // Adds b7 and takes b3 out: 1 5 ♭7 is major, and wide with its altered degree.
    await user.click(checkbox('b7'));
    await user.click(checkbox('b3'));
    await user.click(within(dialog(customSheetTitle())).getByRole('button', { name: en['common.close'] }));
    await user.click(levelChip(en['level.custom']));
    expect(customRadio().parentElement).toHaveTextContent(t('functional.levelHint', { degrees: `1 5 ${degreeSymbol('b7')}`, word: en['functional.level.wide'] }));
  });

  it('a numbered level switches it off but keeps the degrees for the next time', async () => {
    seedFunctional({ level: 3, custom: ['2', '4', '6'] });
    const user = openDegrees();
    await user.click(levelChip(en['level.custom']));
    await user.click(levelSheet().getByRole('radio', { name: new RegExp(`^${t('level.n', { n: 3 })}`) }));
    expect(levelChip(t('level.n', { n: 3 }))).toBeInTheDocument();
    expect(loadFunctional()).toMatchObject({ level: 3, custom: { degrees: ['2', '4', '6'], active: false } });
    await user.click(levelChip(t('level.n', { n: 3 })));
    await user.click(customRadio());
    expect(checkbox('6')).toBeChecked();
    expect(loadFunctional().custom).toEqual({ degrees: ['2', '4', '6'], active: true });
  });

  it('asks the set: its degrees as the keys, its mode and register to the generator, "Custom" as the badge', async () => {
    seedFunctional({ level: 4, custom: ['1', 'b3', '5'] });
    functionalQuestions.push(fq('b3', { mode: 'minor' }));
    const user = openDegrees();
    await user.click(degreesStart());
    expect(functionalQuestions.lastCall()?.level).toEqual(customSpec(['1', 'b3', '5']));
    expect(keys().map((key) => key.textContent)).toEqual(['1', 'b3', '5'].map(degreeSymbol));
    expect(screen.getByText(t('functional.levelBadge', { mode: en['functional.mode.minor'], level: en['level.custom'] }))).toBeInTheDocument();
    expect(customSpec(['1', 'b3', '5']).register).toBe('narrow');
    expect(functionalQuestions.lastCall()?.range).toEqual(listeningRange(customSpec(['1', 'b3', '5']).register));
  });

  it('logs an answer without a level, so it joins no level\'s stint, and offers no level change', async () => {
    seedFunctional({ level: 1, custom: ['1', '3', '5'] });
    functionalQuestions.push(fq('3'));
    const user = openDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    const { recent } = loadFunctional();
    expect(recent).toHaveLength(1);
    expect(recent[0]).toMatchObject({ asked: '3', answered: '5', mode: 'major' });
    expect(recent[0]).not.toHaveProperty('level');
    expect(screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] })).toBeNull();
  });

  it('offers no next level even when the level it came from is mastered', async () => {
    const level1 = ['1', '3', '5'] as const;
    const rounds = Math.max(MASTERY_MIN_RIGHT, Math.ceil(MASTERY_MIN_ANSWERS / level1.length));
    seedFunctional({ custom: ['1', '3', '5'], answers: Array.from({ length: rounds }, () => level1.map((d) => rightAnswer(d))).flat() });
    functionalQuestions.push(fq('5'));
    const user = openDegrees();
    await user.click(degreesStart());
    await user.click(degreeKey('5'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: en['exercise.suggestionDismiss'] })).toBeNull();
  });

  it('runs melodies on its degrees', async () => {
    seedFunctional({ custom: ['1', '3', '5'], melody: 2 });
    functionalQuestions.push(fm(['1', '3', '5']));
    const user = openDegrees();
    await user.click(degreesStart());
    expect(functionalQuestions.melodyCalls.at(-1)?.level).toEqual(customSpec(['1', '3', '5']));
    expect(keys().map((key) => key.textContent)).toEqual(['1', '3', '5'].map(degreeSymbol));
  });

  it('is sung too: rounds at the set, stored without a level, with no next level on offer', async () => {
    seedSettings({ voices: ['A'] });
    seedFunctional({ practice: 'sing', custom: ['1', '3', '5'], level: 2 });
    const q = fq('5', { tonic: 60 });
    functionalQuestions.push(q);
    const user = openDegrees();
    await user.click(degreesStart());
    expect(functionalQuestions.lastCall()).toMatchObject({ level: customSpec(['1', '3', '5']), range: rangeForVoices(['A']), singing: true });
    expect(screen.getByText(en['level.custom'])).toBeInTheDocument();
    await singAttempt(user, q.midi + 12);
    const { sung } = loadFunctional();
    expect(sung?.recent).toHaveLength(1);
    expect(sung?.recent[0]).toMatchObject({ degree: '5', points: MAX_POINTS });
    expect(sung?.recent[0]).not.toHaveProperty('level');
    expect(mic.starts).toBe(1);
  });
});
