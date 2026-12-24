import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentType } from 'react';
import { expect, it, vi } from 'vitest';
import { en } from '../../test/i18n';
import { deferredView } from './deferredViews';

it('renders the deferred component once its import arrives and preserves its state', async () => {
  let finish!: (module: { default: ComponentType<{ label: string }> }) => void;
  const load = vi.fn(() => new Promise<{ default: ComponentType<{ label: string }> }>(resolve => { finish = resolve; }));
  const View = deferredView(load);
  expect(load).not.toHaveBeenCalled();
  const { rerender } = render(<View label={en['common.close']} />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(load).toHaveBeenCalledTimes(1);
  finish({ default: function LoadedView({ label }) {
    const [pressed, setPressed] = useState(false);
    return <button type="button" aria-pressed={pressed} onClick={() => setPressed(true)}>{label}</button>;
  } });
  const button = await screen.findByRole('button', { name: en['common.close'] });
  await userEvent.click(button);
  rerender(<View label={en['stats.open']} />);
  expect(screen.getByRole('button', { name: en['stats.open'] })).toHaveAttribute('aria-pressed', 'true');
  expect(load).toHaveBeenCalledTimes(1);
});
