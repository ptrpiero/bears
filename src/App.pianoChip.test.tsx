import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Settings } from './logic/settings';
import { degreesStart, homePage, renderApp, trainingStart } from './test/app';
import { engine } from './test/audio';
import { fq, functionalQuestions, scheduledNotes } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { question, questions } from './test/questions';
import { seedFeatures, seedSettings } from './test/seed';

const pianoPage = () => within(homePage(en['pager.piano']));
const degreesChip = () => pianoPage().queryByRole('button', { name: t('piano.replayLast', { name: en['pager.degrees'] }) });
/** Every replay chip of the Piano page, whatever the domain. */
const chips = () => pianoPage().queryAllByRole('button', { name: new RegExp(`^${en['piano.replayLast'].split('{name}')[0]}`) });

// happy-dom has no layout: give the pager's scroller a width and scroll it, as a swipe does.
function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

type User = ReturnType<typeof renderApp>['user'];
const home = (user: User) => user.click(screen.getByRole('button', { name: en['exercise.home'] }));
const openPiano = (user: User) => user.click(screen.getByRole('tab', { name: en['pager.piano'] }));

describe('Piano chip replaying the last Degrees question', () => {
  let settings: Settings;
  beforeEach(() => {
    settings = seedSettings({ timbre: 'sine', noteDuration: 1.4, volume: 0.6 });
    seedFeatures({ degrees: true });
  });

  it('is absent before any Degrees exercise', () => {
    renderApp();
    expect(chips()).toHaveLength(0);
  });

  it('after a Degrees exercise replays its cadence and note, in the settings, from the Piano page', async () => {
    const asked = fq('5', { tonic: 62 });
    functionalQuestions.push(asked);
    const { user } = renderApp();
    swipeTo(3);
    await user.click(degreesStart());
    await home(user);
    engine.playSchedule.mockClear();
    await openPiano(user);
    const chip = degreesChip();
    expect(chip).not.toBeNull();
    // The label gives away nothing of the question.
    expect(chip).toHaveTextContent(en['pager.degrees']);
    await user.click(chip!);
    expect(engine.playSchedule).toHaveBeenCalledTimes(1);
    expect(engine.playSchedule.mock.calls[0]![0]).toEqual(scheduledNotes.round(asked, settings));
  });

  it('shows only the chip of the most recent exercise', async () => {
    questions.push(question('M3', 60, 'ascending'));
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(trainingStart());
    await home(user);
    await openPiano(user);
    expect(degreesChip()).toBeNull();
    expect(chips()).toHaveLength(1);
    swipeTo(3);
    await user.click(degreesStart());
    await home(user);
    await openPiano(user);
    expect(degreesChip()).not.toBeNull();
    expect(chips()).toHaveLength(1);
  });

  it('stops when the Piano page leaves the view', async () => {
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    swipeTo(3);
    await user.click(degreesStart());
    await home(user);
    await openPiano(user);
    swipeTo(2);
    await user.click(degreesChip()!);
    engine.stopAll.mockClear();
    swipeTo(1);
    expect(engine.stopAll).toHaveBeenCalled();
  });

  it('is absent with the flag off', async () => {
    seedFeatures({ degrees: false });
    const { user } = renderApp();
    await openPiano(user);
    expect(chips()).toHaveLength(0);
  });
});
