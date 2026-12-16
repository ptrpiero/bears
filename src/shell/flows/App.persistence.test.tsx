import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ADAPTIVE_KEY, STATS_KEY, STORAGE_KEY } from '../../core/storage/storage';
import { answerButton, dialog, headerButton, renderApp, trainingStart } from '../../test/app';
import { en } from '../../test/i18n';
import { question, questions } from '../../test/questions';
import { seedAdaptive, seedSettings, seedStats } from '../../test/seed';

function seedStorage() {
  // happy-dom binds methods on first access, so install the spy before seeding a fresh instance.
  const write = vi.spyOn(Storage.prototype, 'setItem');
  vi.spyOn(window, 'localStorage', 'get').mockReturnValue(new Storage());
  seedSettings();
  seedStats([]);
  seedAdaptive('choose', []);
  return write.mockClear();
}

describe('interval persistence', () => {
  it('leaves future versions untouched through navigation and a skipped round', async () => {
    const write = seedStorage();
    const originals = new Map<string, string>();
    for (const key of [STORAGE_KEY, STATS_KEY, ADAPTIVE_KEY]) {
      const stored = JSON.parse(localStorage.getItem(key)!);
      const future = JSON.stringify({ ...stored, version: 99 });
      localStorage.setItem(key, future);
      originals.set(key, future);
    }

    write.mockClear();
    const { user } = renderApp();
    for (const name of [en['pager.tuner'], en['pager.piano'], en['pager.train']]) {
      await user.click(screen.getByRole('tab', { name }));
    }
    for (const [open, close] of [
      [en['app.settings'], en['settings.close']],
      [en['themes.open'], en['themes.close']],
      [en['stats.open'], en['stats.close']],
    ] as const) {
      await user.click(headerButton(open));
      await user.click(screen.getByRole('button', { name: close }));
    }
    await user.click(trainingStart());
    await user.click(screen.getByRole('button', { name: new RegExp(en['exercise.skip']) }));
    await user.click(screen.getByRole('button', { name: en['exercise.home'] }));

    expect(write).not.toHaveBeenCalled();
    for (const [key, original] of originals) expect(localStorage.getItem(key)).toBe(original);
  });

  it('does not save on startup', () => {
    const write = seedStorage();
    renderApp();
    expect(write).not.toHaveBeenCalled();
  });

  it('saves only settings on a palette change', async () => {
    const write = seedStorage();
    const { user } = renderApp();
    await user.click(headerButton(en['themes.open']));
    await user.click(within(dialog(en['themes.title'])).getByRole('radio', { name: en['palette.lime'] }));
    expect(write.mock.calls.map(([key]) => key)).toEqual([STORAGE_KEY]);
  });

  it('saves only statistics and adaptive scores on an answer', async () => {
    questions.push(question('P5', 60, 'ascending'));
    const write = seedStorage();
    const { user } = renderApp();
    await user.click(trainingStart());
    await user.click(answerButton('P5'));
    expect(write.mock.calls.map(([key]) => key).sort()).toEqual([ADAPTIVE_KEY, STATS_KEY]);
  });
});
