/** State of the microphone (`core/audio/useMicPitch.ts`). */
export type MicStatus = 'idle' | 'requesting' | 'listening' | 'denied' | 'missing' | 'busy' | 'unsupported' | 'error';

export type MicMessageKey = 'sing.micRequesting' | 'sing.micDenied' | 'sing.micMissing' | 'sing.micBusy' | 'sing.micUnsupported' | 'sing.micError';

export interface MicMessage {
  key: MicMessageKey;
  /** 'error': the microphone cannot be used (danger text); 'info': waiting for the permission (muted text). */
  tone: 'error' | 'info';
}

const MESSAGES: Readonly<Partial<Record<MicStatus, MicMessage>>> = {
  requesting: { key: 'sing.micRequesting', tone: 'info' },
  denied: { key: 'sing.micDenied', tone: 'error' },
  missing: { key: 'sing.micMissing', tone: 'error' },
  busy: { key: 'sing.micBusy', tone: 'error' },
  unsupported: { key: 'sing.micUnsupported', tone: 'error' },
  error: { key: 'sing.micError', tone: 'error' },
};

/** The message to show for a microphone status, the same on every screen; null when idle or listening. */
export function micMessage(status: MicStatus): MicMessage | null {
  return MESSAGES[status] ?? null;
}

/** Whether the microphone cannot be used now. */
export function isMicFailure(status: MicStatus): boolean {
  return micMessage(status)?.tone === 'error';
}

const FAILURES: Readonly<Record<string, MicStatus>> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'missing',
  NotReadableError: 'busy',
};

/** The status for what `getUserMedia` threw (a `DOMException` name). */
export function micFailure(name: string): MicStatus {
  return FAILURES[name] ?? 'error';
}
