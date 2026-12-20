import { intervalNotes, scheduleTotal } from '../../../core/audio/envelope';
import { NOTE_DURATION_MIN } from '../../../core/settings/logic/settings';
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { getInterval, type IntervalId } from '../../../core/intervals/logic/intervals';
import { createT, LANGUAGES } from '../../../core/i18n/translations';
import { intervalName, intervalShort, semitoneLabel } from '../../../core/i18n/labels';
import { dayKey, practiceTotals, type Attempt } from '../../../core/intervals/logic/stats';
import { intervalsForLevel, LISTEN_LEVELS, MAX_LEVEL, SEMITONE_LABEL_LIMIT, type LevelNumber } from '../../../core/intervals/logic/levels';
import { masteryWindow, levelDownWindow } from '../../../core/intervals/logic/mastery';
import { emptyScores, updateScore } from '../../../core/intervals/logic/adaptive';
import { loadAdaptive, loadSettings, loadStats } from '../../../core/storage/storage';
import { answerButton, homePage, renderApp, trainingStart, headerButton, dialog } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { question, questions } from '../../../test/questions';
import { seedAdaptive, seedSettings, seedStats, TEST_NOW } from '../../../test/seed';

const answer = (user: UserEvent, id: IntervalId) => user.click(answerButton(id));
const next = (user: UserEvent) => user.click(screen.getByRole('button', { name: new RegExp(en['exercise.next']) }));
const lowerLevelText = (n: number) => t('exercise.suggestion', { n });
const levelUpText = (n: number) => t('exercise.levelUp', { n });

/** Any interval of the pool other than `id`, to answer wrong. */
const wrongFor = (id: IntervalId, level: LevelNumber): IntervalId =>
  intervalsForLevel(level).find((other) => other !== id) as IntervalId;

const downWindow = levelDownWindow(intervalsForLevel(2).length);

function masteredStats(level: LevelNumber): Attempt[] {
  const ids = intervalsForLevel(level);
  const { directions } = LISTEN_LEVELS[level];
  return Array.from({ length: masteryWindow('choose', ids.length) }, (_, i) => ({
    practice: 'choose', intervalId: ids[i % ids.length]!, direction: directions[i % directions.length]!,
    level, date: TEST_NOW, correct: true,
  }));
}

describe('listening flow', () => {
  it.each(LANGUAGES)('announces complete feedback sentences in %s', async (language) => {
    const translate = createT(language);
    seedSettings({ language, practice: 'choose', level: 1 });
    questions.push(question('M3', 60, 'ascending'));
    const { user, container } = renderApp();
    const page = within(screen.getByRole('tabpanel', { name: translate('pager.train') }));
    await user.click(page.getByRole('button', { name: translate('start.begin') }));
    const group = screen.getByRole('group', { name: translate('answers.group') });
    expect(group).toHaveClass('short-landscape:grid-cols-4');
    const live = container.querySelector('section [aria-live="polite"][aria-atomic="true"]');
    expect(live?.parentElement).toHaveClass('min-h-28', 'max-[360px]:min-h-34', 'short-landscape:min-h-22.5');
    expect(live).toBeEmptyDOMElement();
    await user.click(within(group).getByRole('button', { name: new RegExp(translate('interval.P8.name')) }));
    const was = translate('exercise.was', {
      name: translate('interval.M3.name'),
      direction: translate('direction.ascending'),
    });
    const chosen = translate('exercise.chosen', { name: translate('interval.P8.name') });
    for (const sentence of [was, chosen]) {
      expect(live).toHaveTextContent(sentence.replace(/\s/g, ' '));
    }
  });

  it('plays the queued interval and records a right answer', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('P5', 60, 'ascending'));
    const { user } = renderApp();
    expect(screen.queryByRole('img', { name: t.plural('app.dayStreak', 1) })).not.toBeInTheDocument();

    await user.click(trainingStart());
    expect(engine.playInterval).toHaveBeenCalledTimes(1);
    expect(engine.playInterval).toHaveBeenCalledWith(60, 67, 'ascending', expect.anything());

    await answer(user, 'P5');
    expect(screen.getByText(en['exercise.correct'])).toBeInTheDocument();
    expect(
      screen.getByText(
        t('exercise.was', { name: t('interval.P5.name'), direction: t('direction.ascending') }),
        { exact: false },
      ),
    ).toBeInTheDocument();
    const stats = loadStats();
    expect(stats.days[dayKey(TEST_NOW)]?.choose).toEqual({ P5: { ascending: [1, 1] } });
    expect(screen.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toHaveTextContent('1');
  });

  it('names every answer by its visible label first, then the full interval name', async () => {
    seedSettings({ practice: 'choose', level: 2 });
    const { user } = renderApp();
    await user.click(trainingStart());

    for (const id of intervalsForLevel(2)) {
      const visible = `${intervalShort(t, id)}\\s*${semitoneLabel(t, getInterval(id).semitones)}`;
      const full = intervalName(t, id);
      expect(answerButton(id)).toHaveAccessibleName(
        new RegExp(full === intervalShort(t, id) ? `^${visible}$` : `^${visible}\\s*, ${full}$`),
      );
    }
  });

  it('names the right interval and the chosen one after a wrong answer', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('M3', 60, 'ascending'));
    const { user } = renderApp();
    await user.click(trainingStart());

    await answer(user, 'P8');
    expect(screen.getByText(en['exercise.wrong'])).toBeInTheDocument();
    expect(
      screen.getByText(t('exercise.was', { name: t('interval.M3.name'), direction: t('direction.ascending') }), {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(t('exercise.chosen', { name: t('interval.P8.name') }))).toBeInTheDocument();
    const history = loadStats();
    expect(practiceTotals(history, 'choose')).toMatchObject({ attempts: 1, correct: 0 });
    expect(history.days[dayKey(TEST_NOW)]?.confused).toEqual({ M3: { P8: 1 } });
    expect(history.recent).toMatchObject([{ id: 'M3', chosen: 'P8', level: 1, direction: 'ascending' }]);
    expect(loadAdaptive().confusion?.['choose:ascending:M3:P8']).toBeGreaterThan(0);
    questions.push(question('P5', 61), question('P5', 62), question('P5', 63));
    await next(user);
    expect(questions.lastCall().due).toEqual([]);
    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    expect(questions.lastCall().due).toContainEqual({ intervalId: 'P8', direction: 'ascending' });
  });

  it('says how far apart the two intervals are where the answers do not', async () => {
    seedSettings({ practice: 'choose', level: 4 });
    questions.push(question('M3', 60, 'ascending'));
    const { user } = renderApp();
    await user.click(trainingStart());
    await answer(user, 'P5');
    expect(screen.getByText(t.plural('exercise.gap', 4, { chosen: 7 }), { exact: false })).toBeInTheDocument();
  });

  it(`suggests the lower level after ${downWindow} wrong answers in a row; accepting switches level`, async () => {
    seedSettings({ practice: 'choose', level: 2 });
    questions.push(...Array.from({ length: downWindow }, () => question('m3', 60)), question('M3', 57));
    const { user } = renderApp();
    await user.click(trainingStart());

    for (let i = 0; i < downWindow; i++) {
      expect(screen.queryByText(lowerLevelText(1))).not.toBeInTheDocument();
      const asked = questions.calls.length;
      await answer(user, wrongFor('m3', 2));
      if (i < downWindow - 1) {
        await next(user);
        expect(questions.calls).toHaveLength(asked + 1);
      }
    }
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent(lowerLevelText(1));

    const plays = engine.playInterval.mock.calls.length;
    await user.click(within(banner).getByRole('button', { name: t('exercise.suggestionAccept', { n: 1 }) }));
    expect(loadSettings().level).toBe(1);
    expect(questions.lastCall().intervals).toEqual(intervalsForLevel(1));
    expect(questions.lastCall().due).toEqual([]);
    expect(engine.playInterval).toHaveBeenCalledTimes(plays + 1);
    expect(engine.playInterval).toHaveBeenLastCalledWith(57, 61, 'ascending', expect.anything());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('dismissing the lower-level suggestion lasts until reload', async () => {
    seedSettings({ practice: 'choose', level: 2 });
    const { user } = renderApp();
    const miss = async () => {
      questions.push(question('m3', 60));
      await next(user);
      await answer(user, 'P4');
    };
    questions.push(question('m3', 60));
    await user.click(trainingStart());
    await answer(user, 'P4');
    for (let i = 1; i < downWindow; i++) await miss();
    await user.click(within(screen.getByRole('status')).getByRole('button', { name: en['exercise.suggestionDismiss'] }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await miss();
    await miss();
    expect(screen.queryByText(lowerLevelText(1))).not.toBeInTheDocument();
    await miss();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(loadSettings().level).toBe(2);
  });

  it('never suggests a lower level at level 1', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    const { user } = renderApp();
    questions.push(question('M3', 60));
    await user.click(trainingStart());
    for (let i = 0; i < downWindow * 2; i++) {
      await answer(user, 'P5');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      questions.push(question('M3', 60));
      await next(user);
    }
  });

  it('offers the next level only once the round is answered, and "Stay here" hides it', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    seedStats(masteredStats(1));
    questions.push(question('M3', 60), question('P5', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await answer(user, 'M3');
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent(levelUpText(2));
    await user.click(within(banner).getByRole('button', { name: en['exercise.suggestionDismiss'] }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await next(user);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await answer(user, 'P5');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('requires both melodic directions for a level 6 offer', async () => {
    const level = 6;
    seedSettings({ practice: 'choose', level, mode: 'ascending' });
    seedStats(masteredStats(level).map(a => ({ ...a, direction: 'ascending' })));
    questions.push(question('M3', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(questions.lastCall().directions).toEqual(['ascending', 'descending']);
    await answer(user, 'M3');
    expect(screen.queryByText(levelUpText(7))).not.toBeInTheDocument();
  });

  it('offers level 5 from 4 and starts a descending question when accepted', async () => {
    seedSettings({ practice: 'choose', level: 4, mode: 'harmonic' });
    seedStats(masteredStats(4));
    questions.push(question('M3', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(screen.getByText(t('level.n', { n: 4 }))).toBeInTheDocument();
    expect(screen.queryByText(en['mode.harmonic'])).not.toBeInTheDocument();
    expect(questions.lastCall().mode).toBe('ascending');
    await answer(user, 'M3');
    await user.click(screen.getByRole('button', { name: t('exercise.suggestionAccept', { n: 5 }) }));
    expect(loadSettings()).toMatchObject({ level: 5, mode: 'harmonic' });
    expect(questions.lastCall()).toMatchObject({ mode: 'descending', directions: ['descending'], previousStart: null });
  });

  it('keeps the short labels in pitch order at the top level, with no semitones or higher offer', async () => {
    seedSettings({ practice: 'choose', level: MAX_LEVEL });
    seedStats(masteredStats(MAX_LEVEL));
    questions.push(question('P12', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    const ids = [...intervalsForLevel(MAX_LEVEL)].sort((a, b) => getInterval(a).semitones - getInterval(b).semitones);
    const buttons = within(screen.getByRole('group', { name: en['answers.group'] })).getAllByRole('button');
    expect(buttons).toEqual(ids.map(answerButton));
    for (const id of ids) {
      expect(answerButton(id)).toHaveTextContent(intervalShort(t, id));
      expect(answerButton(id)).not.toHaveAccessibleName(new RegExp(semitoneLabel(t, getInterval(id).semitones)));
    }
    await answer(user, 'P12');
    expect(screen.getByText(en['exercise.correct'])).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(loadStats().recent.at(-1)).toMatchObject({ id: 'P12', level: MAX_LEVEL, score: 1 });
  });

  it.each([SEMITONE_LABEL_LIMIT, SEMITONE_LABEL_LIMIT + 1])('uses the same semitone threshold for custom sets of %i', async size => {
    const customIntervals = intervalsForLevel(3).slice(0, size);
    seedSettings({ practice: 'choose', level: 'custom', customIntervals, mode: 'descending' });
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(screen.getByText(en['level.custom'], { exact: false })).toHaveTextContent(en['mode.descending']);
    for (const id of customIntervals) {
      const label = new RegExp(semitoneLabel(t, getInterval(id).semitones));
      if (size <= SEMITONE_LABEL_LIMIT) expect(answerButton(id)).toHaveAccessibleName(label);
      else expect(answerButton(id)).not.toHaveAccessibleName(label);
    }
  });

  it.each([true, false])('accepting the next level focuses playback with autoPlay %s', async (autoPlay) => {
    seedSettings({ practice: 'choose', level: 1, autoPlay });
    seedStats(masteredStats(1));
    questions.push(question('M3', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    await answer(user, 'M3');
    await user.click(screen.getByRole('button', { name: t('exercise.suggestionAccept', { n: 2 }) }));
    expect(document.activeElement).toHaveAccessibleName(new RegExp(autoPlay ? en['exercise.replay'] : en['exercise.play']));
    expect(loadSettings().level).toBe(2);
    expect(questions.lastCall().intervals).toEqual(intervalsForLevel(2));
  });

  it('three isolated misses do not override mastery', async () => {
    seedSettings({ practice: 'choose', level: 2 });
    seedStats(masteredStats(2));
    // One miss per interval keeps every interval above the mastery score.
    questions.push(question('M3', 60), question('P5', 60), question('P8', 60));
    const { user } = renderApp();
    await user.click(trainingStart());

    await answer(user, 'm3');
    expect(screen.getByRole('status')).toHaveTextContent(levelUpText(3));
    await next(user);
    await answer(user, 'm3');
    await next(user);
    await answer(user, 'm3');
    const banners = screen.getAllByRole('status');
    expect(banners).toHaveLength(1);
    expect(banners[0]).toHaveTextContent(levelUpText(3));
    expect(screen.queryByText(lowerLevelText(1))).not.toBeInTheDocument();
  });

  it('replaces the question without playing it when a setting changes the pool', async () => {
    seedSettings({ practice: 'choose', level: 'custom', mode: 'mixed' });
    questions.push(question('M3', 60), question('P5', 55, 'descending'));
    const { user } = renderApp();
    await user.click(trainingStart());
    // While the interval plays the label reads "Listen again (playing)".
    expect(screen.getByRole('button', { name: new RegExp(`^${en['exercise.replay']}`) })).toBeInTheDocument();
    const plays = engine.playInterval.mock.calls.length;
    const asked = questions.calls.length;

    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('radio', { name: en['mode.descending'] }));
    expect(questions.calls).toHaveLength(asked + 1);
    expect(questions.lastCall().mode).toBe('descending');
    expect(engine.playInterval).toHaveBeenCalledTimes(plays);
    await user.click(screen.getByRole('button', { name: en['settings.close'] }));
    expect(screen.getByRole('button', { name: en['exercise.play'] })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en['exercise.play'] }));
    expect(engine.playInterval).toHaveBeenLastCalledWith(55, 48, 'descending', expect.anything());
  });

  it('does not limit the notes to the singing voices', async () => {
    seedSettings({ practice: 'choose', level: 1, voices: ['S', 'B'] });
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(questions.lastCall().range).toBeUndefined();
  });

  it('plays harmonic intervals in the custom harmonic mode', async () => {
    seedSettings({ practice: 'choose', level: 'custom', mode: 'harmonic' });
    questions.push(question('P5', 60, 'harmonic'));
    const { user } = renderApp();
    await user.click(trainingStart());
    expect(questions.lastCall().mode).toBe('harmonic');
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 67, 'harmonic', expect.anything());
    await answer(user, 'P5');
    expect(
      screen.getByText(t('exercise.was', { name: t('interval.P5.name'), direction: t('direction.harmonic') }), {
        exact: false,
      }),
    ).toBeInTheDocument();
  });

  it('skipping a question records nothing and asks the next one', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('M3', 60), question('P8', 55));
    const { user } = renderApp();
    await user.click(trainingStart());
    await user.click(screen.getByRole('button', { name: new RegExp(en['exercise.skip']) }));
    expect(engine.playInterval).toHaveBeenLastCalledWith(55, 67, 'ascending', expect.anything());
    expect(loadStats().days).toEqual({});
    expect(screen.queryByRole('img', { name: t.plural('app.dayStreak', 1) })).not.toBeInTheDocument();
  });

  it('says when audio cannot play, and the replay button recovers', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    questions.push(question('M3', 60));
    engine.playInterval.mockRejectedValueOnce(new Error('audio-blocked'));
    const { user } = renderApp();
    await user.click(trainingStart());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(t('exercise.audioError', { label: en['exercise.replay'] }));

    await user.click(screen.getByRole('button', { name: new RegExp(`^${en['exercise.replay']}`) }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(engine.playInterval).toHaveBeenCalledTimes(2);
  });

  it('weights the questions with the stored adaptive scores and updates them', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    const seeded = seedAdaptive('choose', [{ intervalId: 'M3', direction: 'ascending' }]);
    const first = question('P5', 60);
    questions.push(first, question('M3', 55));
    const { user } = renderApp();
    await user.click(trainingStart());
    const weights = questions.lastCall().adaptive;
    expect(weights?.practice).toBe('choose');
    expect(weights?.scores.items['choose:M3:ascending']).toBeCloseTo(seeded.items['choose:M3:ascending'] ?? Number.NaN);
    expect(weights?.recent).toEqual([]);

    await answer(user, 'P5');
    expect(loadAdaptive().items['choose:P5:ascending']).toBeCloseTo(
      updateScore(emptyScores(), 'choose', first, 0, TEST_NOW).items['choose:P5:ascending'] ?? Number.NaN,
    );
    await next(user);
    // The question just asked is passed on, so the same item is not repeated too often.
    expect(questions.lastCall().adaptive?.recent).toEqual([first]);
  });

  it('keeps the app name as the h1 during an exercise, with the logo button home outside it', async () => {
    seedSettings({ practice: 'choose', level: 1 });
    const { user } = renderApp();
    expect(screen.getByRole('heading', { level: 1, name: en['app.name'] })).toBeInTheDocument();
    await user.click(trainingStart());

    const heading = screen.getByRole('heading', { level: 1, name: en['app.name'] });
    expect(within(heading).queryByRole('button')).not.toBeInTheDocument();
    // The session score is read with its context.
    expect(screen.getByText(en['exercise.stats'])).toBeInTheDocument();

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: en['app.homeLabel'] }));
    expect(trainingStart()).toBeInTheDocument();
  });
});

describe('Training without audio support', () => {
  afterEach(() => {
    engine.isAudioSupported.mockReturnValue(true);
  });

  it('replaces Start with the unsupported message', () => {
    seedSettings();
    engine.isAudioSupported.mockReturnValue(false);
    renderApp();
    expect(within(homePage(en['pager.train'])).getByRole('alert')).toHaveTextContent(en['start.unsupported']);
    expect(within(homePage(en['pager.train'])).queryByRole('button', { name: en['start.begin'] })).toBeNull();
  });
});

describe('post-answer keyboard', () => {
  it('autoplays only the correct pair on a miss, then replay replaces a comparison', async () => {
    seedSettings({ level: 1, autoPlay: true });
    questions.push(question('P5', 60));
    const { user } = renderApp();
    await user.click(trainingStart());
    const correct = answerButton('P5');
    const chosen = answerButton('M3');
    const sound = { total: 1, startsInMs: 0 };
    engine.playInterval.mockResolvedValueOnce(sound).mockResolvedValueOnce(sound);
    await user.click(chosen);
    expect(engine.playInterval).toHaveBeenCalledTimes(2);
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 67, 'ascending', expect.anything());
    expect(correct).toHaveAttribute('aria-current', 'true');
    expect(chosen).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: en['exercise.next'] })).toHaveFocus();
    await user.click(chosen);
    expect(chosen).toHaveAttribute('aria-current', 'true');
    await user.keyboard('R');
    expect(chosen).not.toHaveAttribute('aria-current');
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 67, 'ascending', expect.anything());
  });

  it.each(['ascending', 'harmonic'] as const)('follows the speaker clock for %s comparisons', async (direction) => {
    seedSettings({ level: 1, autoPlay: false, noteDuration: NOTE_DURATION_MIN, timbre: 'sine' });
    questions.push(question('P5', 60, direction));
    const { user, container } = renderApp();
    await user.click(trainingStart());
    const card = screen.getByRole('heading', { name: en['exercise.question'] }).parentElement!;
    const filled = () => [...card.querySelectorAll('.bg-accent-key')];
    expect(card.querySelector('.ring-accent-key')).toBeNull();
    const other = answerButton('M3');
    await answer(user, 'P5');
    expect(engine.playInterval).not.toHaveBeenCalled();
    expect(card.querySelectorAll('.ring-accent-key')).toHaveLength(2);
    expect(card.querySelector('[class*="success"], [class*="danger"], [class*="secondary"]')).toBeNull();
    const saved = [loadStats(), loadAdaptive()];
    const total = scheduleTotal(intervalNotes(60, 64, direction === 'harmonic', NOTE_DURATION_MIN), () => 'sine');
    const startsInMs = 80;
    engine.playInterval.mockResolvedValueOnce({ total, startsInMs });
    const before = process.hrtime.bigint();
    await user.click(other);
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, direction, expect.anything());
    expect(other).toHaveAttribute('aria-current', 'true');
    expect(filled()).toHaveLength(0);
    await waitFor(() => expect(filled()).toHaveLength(direction === 'harmonic' ? 2 : 1));
    expect(Number(process.hrtime.bigint() - before) / 1e6).toBeGreaterThanOrEqual(startsInMs);
    if (direction === 'ascending') {
      const first = filled()[0];
      await waitFor(() => {
        expect(filled()).toHaveLength(1);
        expect(filled()[0]).not.toBe(first);
      });
    }
    await waitFor(() => expect(other).not.toHaveAttribute('aria-current'));
    expect(filled()).toHaveLength(0);
    expect([loadStats(), loadAdaptive()]).toEqual(saved);
    expect(container.querySelector('#exercise-title')).toHaveClass('sr-only');
  });
});
