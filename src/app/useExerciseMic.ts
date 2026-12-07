import { useCallback, useRef } from 'react';
import { useMicPitch } from '../audio/useMicPitch';
import type { FrameHandler } from '../components/SingExercise';

/**
 * The exercises' microphone: started on the "Start" tap (user gesture) and stopped on return to the
 * start screen. Frames reach `SingExercise` through a registered handler, not props or state, so
 * the app does not re-render on every audio frame.
 */
export function useExerciseMic() {
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time, level) => frameHandler.current?.(pitch, time, level));
  const registerFrameHandler = useCallback((handler: FrameHandler | null) => {
    frameHandler.current = handler;
  }, []);
  return { mic, registerFrameHandler };
}
