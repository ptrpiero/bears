import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useMicPitch, type FrameHandler } from '../../audio/useMicPitch';

/** Attaches a frame handler (null detaches it). */
export type RegisterFrameHandler = (handler: FrameHandler | null) => void;

/**
 * A microphone whose frames go to one registered handler instead of props or state, so the owner
 * does not re-render on every audio frame. The owner starts it inside a user gesture (Training's
 * Start, onboarding's "Measure") and stops it when its screen or step leaves the view; the child
 * that reads the frames registers its handler with `useFrameHandler`.
 */
export function useMicFrames() {
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time, level) => frameHandler.current?.(pitch, time, level));
  const registerFrameHandler = useCallback<RegisterFrameHandler>((handler) => {
    frameHandler.current = handler;
  }, []);
  return { mic, registerFrameHandler };
}

/**
 * Registers `handler` for the frames of `useMicFrames` while the component is mounted. A stable
 * wrapper is registered once and always calls the handler of the latest render, so the handler may
 * read props and state freely without being registered again on every render. Layout timing ensures
 * that a frame after the commit sees those props even before the passive effects run.
 */
export function useFrameHandler(register: RegisterFrameHandler, handler: FrameHandler): void {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    register((pitch, time, level) => latest.current(pitch, time, level));
    return () => register(null);
  }, [register]);
}
