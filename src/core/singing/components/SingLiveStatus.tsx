import type { RefObject } from 'react';
import { useI18n } from '../../i18n';
import { micMessage, type MicStatus } from '../logic/mic';

/** Both singing exercises announce the microphone, recording and result from the same mounted region. */
export default function SingLiveStatus({ micStatus, recording, noVoice, result, guideRef, resultStatus = false }: {
  micStatus: MicStatus;
  recording: boolean;
  noVoice: boolean;
  result: string;
  guideRef: RefObject<HTMLSpanElement | null>;
  resultStatus?: boolean;
}) {
  const { t } = useI18n();
  const notice = micMessage(micStatus);
  const alert = micStatus === 'denied' || micStatus === 'unsupported';
  const message = notice ? (alert ? '' : t(notice.key)) : noVoice ? t('sing.quiet') : recording ? t('sing.listening') : result;
  return (
    <p role={resultStatus || (notice && !alert) ? 'status' : undefined} aria-live="polite" className="sr-only">
      {message}
      {recording && !notice && !noVoice && <span ref={guideRef} />}
    </p>
  );
}
