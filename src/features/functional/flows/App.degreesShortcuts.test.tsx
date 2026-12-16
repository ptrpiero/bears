import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { degreeGroup, degreeKey, degreesStart, headerButton, dialog, renderApp, selectDegrees } from '../../../test/app';
import { engine } from '../../../test/audio';
import { COMPARE_GUARD_MS } from '../../../test/functional';
import { mic } from '../../../test/mic';
import { fc, fm, fq, functionalQuestions } from '../../../test/functionalQuestions';
import { en, t } from '../../../test/i18n';
import { seedFunctional, seedSettings } from '../../../test/seed';

const answeredGroup = () => expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.compare']);
const openGroup = () => expect(degreeGroup()).toHaveAccessibleName(en['functional.answers.group']);

async function startDegrees(): Promise<UserEvent> {
  const { user } = renderApp();
  selectDegrees();
  await user.click(degreesStart());
  return user;
}

describe('Degrees digit shortcuts (#139)', () => {
  beforeEach(() => {
    seedSettings({ timbre: 'sine' });
  });

  it('a digit answers like a tap on that key, then compares like a tap', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    openGroup();
    await user.keyboard('5');
    answeredGroup();
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.wrongSuffix']);
    expect(degreeKey('3')).toHaveAccessibleName(t('functional.degree', { degree: '3' }) + en['answers.correctSuffix']);

    mic.advance(COMPARE_GUARD_MS);
    const calls = engine.playSchedule.mock.calls.length;
    await user.keyboard('1');
    expect(engine.playSchedule).toHaveBeenCalledTimes(calls + 1);
    // Still the first answer: the compare changed nothing.
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.wrongSuffix']);
  });

  it('maps the digits through a custom set: 3 is the flat third of 1 ♭3 5, and 2 means nothing', async () => {
    seedFunctional({ level: 4, custom: ['1', 'b3', '5'] });
    functionalQuestions.push(fq('5', { mode: 'minor' }));
    const user = await startDegrees();
    await user.keyboard('2');
    openGroup();
    await user.keyboard('3');
    answeredGroup();
    expect(degreeKey('b3')).toHaveAccessibleName(t('functional.degree.flat', { n: '3' }) + en['answers.wrongSuffix']);
    expect(degreeKey('5')).toHaveAccessibleName(t('functional.degree', { degree: '5' }) + en['answers.correctSuffix']);
  });

  it('ignores a digit that no key of the level answers', async () => {
    seedFunctional({ level: 1 });
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.keyboard('2');
    await user.keyboard('9');
    openGroup();
  });

  it('maps 3 and 6 to the flat degrees of a minor level', async () => {
    seedFunctional({ level: 6 });
    functionalQuestions.push(fq('b3', { mode: 'minor' }));
    const user = await startDegrees();
    await user.keyboard('3');
    answeredGroup();
    expect(degreeKey('b3')).toHaveAccessibleName(t('functional.degree.flat', { n: '3' }) + en['answers.correctSuffix']);
  });

  it('enters the notes of a melody one by one', async () => {
    seedFunctional({ level: 3, melody: 2 });
    functionalQuestions.push(fm(['5', '4', '3']));
    const user = await startDegrees();
    await user.keyboard('54');
    openGroup();
    await user.keyboard('3');
    answeredGroup();
  });

  it('answers a chord round with the root digit', async () => {
    seedFunctional({ level: 3, chord: 2 });
    functionalQuestions.push(fc('5'));
    const user = await startDegrees();
    await user.keyboard('5');
    expect(screen.getByText(en['exercise.correct'])).toBeInTheDocument();
  });

  it('does nothing with a modifier, or while the focus is outside the exercise', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.keyboard('{Control>}5{/Control}{Alt>}5{/Alt}{Meta>}5{/Meta}');
    openGroup();
    (document.activeElement as HTMLElement).blur();
    await user.keyboard('5');
    openGroup();
  });

  it('does nothing while a sheet is open', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.click(headerButton(en['app.settings']));
    expect(dialog(en['settings.title'])).toBeInTheDocument();
    await user.keyboard('5');
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.close'] }));
    await waitFor(() => openGroup());
  });

  it('ignores a repeated key press and a key typed in an editable element inside the exercise', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('3'));
    await startDegrees();
    const focused = document.activeElement as HTMLElement;
    fireEvent.keyDown(focused, { key: '5', repeat: true });
    openGroup();
    const section = focused.closest('section') as HTMLElement;
    const input = section.appendChild(document.createElement('input'));
    const editable = section.appendChild(document.createElement('div'));
    editable.setAttribute('contenteditable', 'true');
    fireEvent.keyDown(input, { key: '5' });
    fireEvent.keyDown(editable, { key: '5' });
    openGroup();
  });

  it('answers with Shift held, which AZERTY layouts need to type a digit', async () => {
    seedFunctional({ level: 3 });
    functionalQuestions.push(fq('3'));
    const user = await startDegrees();
    await user.keyboard('{Shift>}5{/Shift}');
    answeredGroup();
  });
});
