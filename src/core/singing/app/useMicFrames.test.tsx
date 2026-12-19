import { renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { expect, it } from 'vitest';
import type { FrameHandler } from '../../audio/useMicPitch';
import { useFrameHandler, type RegisterFrameHandler } from './useMicFrames';

it('uses the current handler for a frame in the same commit and detaches it when unmounted', () => {
  const frames = { handler: null as FrameHandler | null };
  const received: number[] = [];
  const register: RegisterFrameHandler = handler => { frames.handler = handler; };
  const { rerender, unmount } = renderHook(({ value }) => {
    useFrameHandler(register, () => { received.push(value); });
    useLayoutEffect(() => {
      frames.handler?.(null, 0, 0);
    }, [value]);
  }, { initialProps: { value: 1 } });

  rerender({ value: 2 });
  expect(received).toEqual([2]);
  unmount();
  expect(frames.handler).toBeNull();
});
