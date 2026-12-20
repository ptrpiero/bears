import { describe, expect, it } from 'vitest';
import { isMicFailure, micFailure, micMessage } from './mic';

describe('micMessage', () => {
  it('says nothing while idle or listening', () => {
    expect(micMessage('idle')).toBeNull();
    expect(micMessage('listening')).toBeNull();
  });

  it('waiting for the permission is information, everything else that stops the microphone an error', () => {
    expect(micMessage('requesting')).toEqual({ key: 'sing.micRequesting', tone: 'info' });
    expect(micMessage('denied')).toEqual({ key: 'sing.micDenied', tone: 'error' });
    expect(micMessage('unsupported')).toEqual({ key: 'sing.micUnsupported', tone: 'error' });
    expect(micMessage('error')).toEqual({ key: 'sing.micError', tone: 'error' });
  });

  it('tells apart a refusal, no microphone and one in use elsewhere, each a failure with its own message', () => {
    expect(['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotReadableError', 'AbortError'].map(micFailure)).toEqual(['denied', 'denied', 'missing', 'busy', 'error']);
    expect(micMessage('missing')).toEqual({ key: 'sing.micMissing', tone: 'error' });
    expect(micMessage('busy')).toEqual({ key: 'sing.micBusy', tone: 'error' });
    expect((['denied', 'missing', 'busy', 'unsupported', 'error'] as const).every(isMicFailure)).toBe(true);
    expect((['idle', 'requesting', 'listening'] as const).some(isMicFailure)).toBe(false);
  });
});
