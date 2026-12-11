import { act, fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { degreeKey, degreesStart, renderApp } from './test/app';
import { engine } from './test/audio';
import { degreeSymbol, FUNCTIONAL_LEVELS, loadFunctional, NARROW_RANGE, resolutionDegrees, resolutionSpoken, voiceCadence } from './test/functional';
import { fq, functionalQuestions, scheduledNotes as notes } from './test/functionalQuestions';
import { degreeName, en, spokenDegree, t } from './test/i18n';
import { seedFeatures, seedFunctional, seedSettings } from './test/seed';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const next = () => button(new RegExp(en['exercise.next']));
const degreeGroup = () => screen.getByRole('group', { name: en['functional.answers.group'] });
const keys = () => within(degreeGroup()).getAllByRole('button');
const visible = (text: string) => screen.getByText(text, { selector: ':not([aria-live])' });
const minorBadge = (level: number) => t('functional.levelBadge', { mode: en['functional.mode.minor'], level: t('level.n', { n: level }) });

// happy-dom has no layout: give the pager's scroller a width and scroll it, as a swipe does.
function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  swipeTo(3);
  await user.click(degreesStart());
  return user;
}

describe('Degrees exercise in minor', () => {
  beforeEach(() => {
    seedSettings({ timbre: 'sine' });
    seedFeatures({ degrees: true });
  });

  it('level 6 shows the eight keys 1 2 ♭3 4 5 ♭6 ♭7 7 in pitch order, the flat ones spelled out in their names', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('b3', { mode: 'minor' }));
    await startDegrees();
    expect(functionalQuestions.lastCall()).toMatchObject({ level: 6, range: NARROW_RANGE });
    expect(keys().map((key) => key.textContent)).toEqual(['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'].map(degreeSymbol));
    expect(keys().map((key) => key.getAttribute('aria-label'))).toEqual(
      ['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'].map(degreeName),
    );
    expect(degreeKey('b3')).toHaveAccessibleName(t('functional.degree.flat', { n: '3' }));
    expect(degreeKey('b7')).toHaveAccessibleName(t('functional.degree.flat', { n: '7' }));
    // The names never use the glyph: screen readers read it unreliably.
    for (const key of keys()) expect(key.getAttribute('aria-label')).not.toMatch(/[♭♯]/);
    // The major-only slots 3 and 6 are empty in minor: no button for them.
    expect(within(degreeGroup()).queryByRole('button', { name: new RegExp(`^${t('functional.degree', { degree: '3' })}`) })).toBeNull();
    expect(within(degreeGroup()).queryByRole('button', { name: new RegExp(`^${t('functional.degree', { degree: '6' })}`) })).toBeNull();
  });

  it('level 5 shows 1 2 ♭3 4 5', async () => {
    seedFunctional({ level: 5 });
    functionalQuestions.push(fq('2', { mode: 'minor' }));
    await startDegrees();
    expect(keys().map((key) => key.textContent)).toEqual(['1', '2', 'b3', '4', '5'].map(degreeSymbol));
  });

  it('badges the mode in minor, and leaves the major levels as they were', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('5', { mode: 'minor' }));
    await startDegrees();
    expect(screen.getByText(minorBadge(6))).toBeInTheDocument();
    expect(screen.queryByText(t('level.n', { n: 6 }))).toBeNull();
  });

  it('shows the plain level in major', async () => {
    seedFunctional({ level: 4 });
    functionalQuestions.push(fq('5'));
    await startDegrees();
    expect(screen.getByText(t('level.n', { n: 4 }))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(en['functional.mode.minor']))).toBeNull();
  });

  it('plays a minor cadence in the minor key, then the note', async () => {
    seedFunctional({ level: 6 });
    const question = fq('b6', { mode: 'minor', tonic: 62, cadenceId: 'm-V7i', position: 'B', midi: 62 + 8 });
    functionalQuestions.push(question);
    await startDegrees();
    const scheduled = engine.playSchedule.mock.calls.at(-1)?.[0];
    const cadence = voiceCadence('m-V7i', 'B', 62).flat();
    expect(scheduled?.slice(0, cadence.length).map((n) => n.midi)).toEqual(cadence);
    expect(scheduled?.at(-1)?.midi).toBe(70);
  });

  it('says it was ♭3 with the flat sign, and what was chosen', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('b3', { mode: 'minor' }), fq('b7', { mode: 'minor' }));
    const user = await startDegrees();
    await user.click(degreeKey('b3'));
    expect(visible(en['exercise.correct'])).toBeInTheDocument();
    expect(visible(t('functional.was', { degree: degreeSymbol('b3') }))).toBeInTheDocument();
    // Screen readers get the spoken form once, and not the glyph.
    expect(screen.getByText(t('functional.was', { degree: spokenDegree('b3') }))).toHaveClass('sr-only');
    expect(visible(t('functional.was', { degree: degreeSymbol('b3') }))).toHaveAttribute('aria-hidden', 'true');
    expect(degreeKey('b3')).toHaveAccessibleName(t('functional.degree.flat', { n: '3' }) + en['answers.correctSuffix']);

    await user.click(next());
    // The raised 7 for the subtonic: the confusion the cadence's leading tone invites.
    await user.click(degreeKey('7'));
    expect(visible(en['exercise.wrong'])).toBeInTheDocument();
    expect(visible(t('functional.was', { degree: degreeSymbol('b7') }))).toBeInTheDocument();
    expect(screen.getByText(t('functional.was', { degree: spokenDegree('b7') }))).toHaveClass('sr-only');
    expect(screen.getByText(t('functional.chosen', { degree: spokenDegree('7') }), { selector: ':not([aria-hidden])' })).toBeInTheDocument();
    expect(visible(t('functional.chosen', { degree: '7' }))).toBeInTheDocument();
    expect(degreeKey('b7')).toHaveAccessibleName(t('functional.degree.flat', { n: '7' }) + en['answers.correctSuffix']);
    expect(degreeKey('7')).toHaveAccessibleName(t('functional.degree', { degree: '7' }) + en['answers.wrongSuffix']);
  });

  it('plays the minor resolution after the answer: b6 falls to 5, then home, over a minor triad; the replay button names it', async () => {
    seedFunctional({ level: 6 });
    const question = fq('b6', { mode: 'minor', tonic: 60, midi: 68 });
    functionalQuestions.push(question);
    const user = await startDegrees();
    await user.click(degreeKey('b3'));
    const scheduled = engine.playSchedule.mock.calls.at(-1)?.[0];
    expect(scheduled).toEqual(notes.resolution(question));
    expect(scheduled?.map((n) => n.midi)).toEqual([68, 67, 72, 60, 63, 67]);
    const replay = button(new RegExp(`^${t('functional.resolution', { path: '' }).trim()} `));
    expect(replay).toHaveTextContent(`${degreeSymbol('b6')}→${degreeSymbol('1')}`);
    expect(replay).toHaveAccessibleName(t('exercise.playing', { label: t('functional.resolution', { path: resolutionSpoken(resolutionDegrees('minor', 'b6'), spokenDegree) }) }));
  });

  it('says the flat degrees in words in the live region, the glyph hidden from screen readers', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('b7', { mode: 'minor' }));
    const user = await startDegrees();
    await user.click(degreeKey('b3'));
    const live = visible(t('functional.was', { degree: degreeSymbol('b7') })).closest('[aria-live]') as HTMLElement;
    expect(live).toHaveTextContent(spokenDegree('b7'));
    expect(live.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2);
  });

  it('records minor answers in the minor bucket, against major, at the level', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('b6', { mode: 'minor', midi: 60 - 4 }));
    const user = await startDegrees();
    await user.click(degreeKey('b6'));
    const [entry] = loadFunctional().recent;
    expect(entry).toMatchObject({ mode: 'minor', kind: 'degree', asked: 'b6', answered: 'b6', right: true, level: 6, position: 'low' });
    expect(Object.values(loadFunctional().history).map((day) => Object.keys(day))).toEqual([['minor']]);
  });

  it('keeps the level data per mode: level 6 is the highest, the stored one beyond runs at it', async () => {
    seedFunctional({ level: 8 });
    await startDegrees();
    expect(functionalQuestions.lastCall().level).toBe(6);
    expect(FUNCTIONAL_LEVELS[6].mode).toBe('minor');
    expect(keys()).toHaveLength(8);
  });
});
