/** Web Audio helpers shared by the playback engine and the microphone. */

type AudioContextCtor = typeof AudioContext;

interface AudioSessionLike {
  type: string;
}

/** The AudioContext constructor (`webkitAudioContext` on older Safari), or null without Web Audio. */
export function getAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

/**
 * Safari 16.4+ (`navigator.audioSession`): "playback" makes Web Audio ignore the iOS silent switch;
 * recording and playing together needs "play-and-record". Other browsers do not have the property.
 */
export function setAudioSession(type: 'play-and-record' | 'playback', preserveCapture = false): void {
  try {
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (nav.audioSession && !(preserveCapture && nav.audioSession.type === 'play-and-record')) {
      nav.audioSession.type = type;
    }
  } catch {
    // not supported: nothing to do
  }
}

export const INTERRUPTION_GRACE_MS = 1500;
export const RESUME_TIMEOUT_MS = 1500;
/** Opening a suspended output can take longer than interruption recovery. */
export const PLAYBACK_START_TIMEOUT_MS = 3000;

export function audioIsHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

/** Safari also reports the interrupted state. Only a live context can be recovered. */
export function needsResume(context: AudioContext): boolean {
  return context.state === 'suspended' || context.state === 'interrupted';
}

export function onContextStateChange(context: AudioContext, listener: () => void): () => void {
  context.addEventListener('statechange', listener);
  return () => context.removeEventListener('statechange', listener);
}

function resume(
  context: AudioContext,
  ms: number,
  signal?: AbortSignal,
  allowSuspended = false,
): Promise<boolean> {
  if (audioIsHidden() || signal?.aborted || context.state === 'closed') return Promise.resolve(false);
  if (context.state === 'running') return Promise.resolve(true);

  return new Promise((resolve) => {
    const complete = (ready: boolean): void => {
      clearTimeout(timeout);
      unwatch();
      signal?.removeEventListener('abort', abort);
      resolve(ready);
    };
    const abort = (): void => complete(false);
    const timeout = setTimeout(abort, ms);
    const unwatch = onContextStateChange(context, () => {
      if (context.state === 'running') complete(!audioIsHidden());
      else if (context.state === 'closed') abort();
    });
    signal?.addEventListener('abort', abort, { once: true });
    try {
      void context.resume().then(() => {
        if (context.state === 'running' || (allowSuspended && context.state === 'suspended')) {
          complete(!audioIsHidden());
        } else if (context.state === 'closed' || allowSuspended) {
          abort();
        }
      }, abort);
    } catch {
      abort();
    }
  });
}

/** A bounded resume that succeeds only when the context is running. */
export function resumeWithin(context: AudioContext, ms = RESUME_TIMEOUT_MS, signal?: AbortSignal): Promise<boolean> {
  return resume(context, ms, signal);
}

/** Playback can be scheduled when a browser acknowledges resume but remains suspended. */
export function resumeForPlayback(context: AudioContext, signal?: AbortSignal): Promise<boolean> {
  const timeout = context.state === 'suspended' ? PLAYBACK_START_TIMEOUT_MS : RESUME_TIMEOUT_MS;
  return resume(context, timeout, signal, true);
}

/** Lets capture recover by itself, then makes one bounded resume attempt per interruption. */
export function watchContext(
  context: AudioContext,
  onFailed: () => void,
  { graceMs = INTERRUPTION_GRACE_MS, resumeMs = RESUME_TIMEOUT_MS }: { graceMs?: number; resumeMs?: number } = {},
): () => void {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resuming = false;
  const dispose = (): void => {
    clearTimeout(timer);
    unwatch();
    controller.abort();
  };
  const check = (): void => {
    if (!needsResume(context)) {
      clearTimeout(timer);
      timer = undefined;
    } else if (timer === undefined && !resuming) {
      timer = setTimeout(async () => {
        timer = undefined;
        if (audioIsHidden() || !needsResume(context)) return;
        resuming = true;
        const recovered = await resumeWithin(context, resumeMs, controller.signal);
        resuming = false;
        if (controller.signal.aborted || !needsResume(context) || audioIsHidden()) return;
        if (recovered) check();
        else {
          dispose();
          onFailed();
        }
      }, graceMs);
    }
  };
  const unwatch = onContextStateChange(context, check);
  check();
  return dispose;
}

/** A single capture-phase callback, whichever gesture arrives first. */
export function onFirstGesture(run: () => void): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const target = document;
  const events = ['pointerdown', 'keydown', 'touchend'] as const;
  const cancel = (): void => {
    for (const event of events) target.removeEventListener(event, handle, { capture: true });
  };
  const handle = (): void => {
    cancel();
    run();
  };
  for (const event of events) target.addEventListener(event, handle, { once: true, capture: true });
  return cancel;
}
