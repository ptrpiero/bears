/** State of the microphone (`core/audio/useMicPitch.ts`). */
export type MicStatus = 'idle' | 'requesting' | 'listening' | 'denied' | 'unsupported' | 'error';

export type MicMessageKey = 'sing.micRequesting' | 'sing.micDenied' | 'sing.micUnsupported' | 'sing.micError';

export interface MicMessage {
  key: MicMessageKey;
  /** 'error': the microphone cannot be used (danger text); 'info': waiting for the permission (muted text). */
  tone: 'error' | 'info';
}

const MESSAGES: Readonly<Partial<Record<MicStatus, MicMessage>>> = {
  requesting: { key: 'sing.micRequesting', tone: 'info' },
  denied: { key: 'sing.micDenied', tone: 'error' },
  unsupported: { key: 'sing.micUnsupported', tone: 'error' },
  error: { key: 'sing.micError', tone: 'error' },
};

/** The message to show for a microphone status, the same on every screen; null when idle or listening. */
export function micMessage(status: MicStatus): MicMessage | null {
  return MESSAGES[status] ?? null;
}
