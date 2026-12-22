import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, trainingStart } from '../../test/app';
import { en } from '../../test/i18n';
import { pwa } from '../../test/pwa';
import { seedSettings } from '../../test/seed';

const reloadButton = () => screen.queryByRole('button', { name: en['update.reload'] });

describe('update notice', () => {
  it('offers to reload once a new version is waiting', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    expect(reloadButton()).not.toBeInTheDocument();

    pwa.newVersion();
    expect(screen.getByText(en['update.available']).closest('[role="status"]')).toBeInTheDocument();
    await user.click(reloadButton() as HTMLElement);
    expect(pwa.updateServiceWorker).toHaveBeenCalledTimes(1);
  });

  it('can be closed', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    pwa.newVersion();

    await user.click(screen.getByRole('button', { name: en['common.close'] }));
    expect(reloadButton()).not.toBeInTheDocument();
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled();
  });

  it('waits for the end of the exercise', async () => {
    seedSettings({ practice: 'choose' });
    const { user } = renderApp();
    await user.click(trainingStart());

    pwa.newVersion();
    expect(reloadButton()).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    expect(reloadButton()).toBeInTheDocument();
  });
});
