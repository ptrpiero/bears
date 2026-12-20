import { useEffect, useRef, type RefObject } from 'react';
import { useI18n } from '../../i18n';
import type { MicMessage } from '../logic/mic';
import { ArrowRightIcon, MicIcon, ReplayIcon, StopIcon } from '../../ui/components/icons';
import { HoldRing } from './SingFeedback';

/** The quieter ways on without a microphone. */
const recoveryLink = 'min-h-11 rounded-xl px-2 text-sm leading-tight font-semibold text-balance text-accent-text hover:bg-surface-2';

/**
 * Singing controls (in flow in short landscape, sticky on portrait phones): the microphone message (or "it hears nothing"),
 * then the record button (with its volume ring and, while recording, the hold ring) and Skip; once the round is resolved, Retry and
 * Next, which gets the focus. When the microphone cannot be used, `recovery` replaces the record button with what to do
 * next: try again, go on by ear, or hear the answer (nothing is graded).
 */
export default function RecordBar({
  shortcuts = false,
  compactResult = false,
  skipLabel,
  notice,
  noVoice,
  resolved,
  recording,
  canRecord,
  ringRef,
  holdRingRef,
  recovery,
  onToggle,
  onNext,
}: {
  /** Only the interval exercise handles R and N. */
  shortcuts?: boolean;
  skipLabel?: string;
  /** Make room for the sung-interval detail on the shortest landscape screens. */
  compactResult?: boolean;
  /** The microphone's status message (`micMessage`), or null. */
  notice: MicMessage | null;
  /** Recording for a while without hearing a note. */
  noVoice: boolean;
  /** The round is over (points earned): Next takes the place of Skip. */
  resolved: boolean;
  recording: boolean;
  /** False while the permission is pending or without a microphone. */
  canRecord: boolean;
  /** The ring behind the record button, scaled with the volume by the live meters. */
  ringRef: RefObject<HTMLSpanElement | null>;
  /** How long the note has been held, written by the live meters. */
  holdRingRef: RefObject<SVGSVGElement | null>;
  /** The ways on without a microphone. */
  recovery?: { onListen: () => void; onHear: () => void };
  onToggle: () => void;
  onNext: () => void;
}) {
  const { t } = useI18n();
  const alert = notice?.key === 'sing.micDenied' || notice?.key === 'sing.micUnsupported';
  const recordRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Recording disables the reference button and replaces Retry. Keep R reachable for Done.
  useEffect(() => {
    if (shortcuts && recording) recordRef.current?.focus();
    else if (resolved) nextRef.current?.focus();
  }, [shortcuts, recording, resolved]);

  const canRetry = notice?.key !== 'sing.micUnsupported';
  const skip = (
    <button type="button" onClick={onNext} className={recoveryLink}>
      {t('sing.skip')}
    </button>
  );

  return (
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0 short-landscape:static short-landscape:m-0 short-landscape:mt-auto short-landscape:bg-none short-landscape:p-0">
      {(notice || noVoice) && (
        <p
          role={alert ? 'alert' : undefined}
          aria-hidden={alert ? undefined : true}
          className={`flex items-center justify-center gap-2 text-center text-sm short-landscape:text-xs ${
            notice?.tone === 'error' ? 'text-danger' : 'text-muted'
          }`}
        >
          {noVoice && <MicIcon />}
          {t(notice?.key ?? 'sing.quiet')}
        </p>
      )}

      {recovery && notice?.tone === 'error' && !resolved ? (
        // Two rows at most, whatever the language and the system font: a taller bar would leave a short phone's screen.
        <div className="flex flex-col gap-2">
          {canRetry && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggle}
                aria-keyshortcuts={shortcuts ? 'R' : undefined}
                className="inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-4 leading-tight font-bold text-accent-ink short-landscape:min-h-11"
              >
                <MicIcon className="shrink-0" /> {t('sing.retry')}
              </button>
              {skip}
            </div>
          )}
          <div className="flex items-center justify-center gap-2">
            {([['sing.listenInstead', recovery.onListen], ['sing.hearAnswer', recovery.onHear]] as const).map(([key, onClick]) => (
              <button key={key} type="button" onClick={onClick} className={`${recoveryLink} flex-1`}>
                {t(key)}
              </button>
            ))}
            {!canRetry && skip}
          </div>
        </div>
      ) : resolved && !recording ? (
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onToggle}
            aria-keyshortcuts={shortcuts ? 'R' : undefined}
            className="inline-flex min-h-16 min-w-16 max-w-[45%] items-center justify-center gap-1 rounded-2xl border border-line bg-surface px-3 text-sm leading-tight font-semibold text-balance hover:border-accent short-landscape:min-h-13"
          >
            <ReplayIcon className="shrink-0 text-2xl text-accent-text" />
            <span>{t('sing.retry')}</span>
          </button>
          <button
            ref={nextRef}
            type="button"
            onClick={onNext}
            aria-keyshortcuts={shortcuts ? 'N' : undefined}
            className="inline-flex min-h-16 short-landscape:min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98]"
          >
            {t('exercise.next')} <ArrowRightIcon />
          </button>
        </div>
      ) : (
        <div className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 short-landscape:py-2 ${compactResult ? 'short-landscape:[@media(height<22rem)]:py-0' : ''}`}>
          <span aria-hidden="true" />
          <div className="relative">
            <button
              type="button"
              onClick={onToggle}
              ref={recordRef}
              aria-keyshortcuts={shortcuts ? 'R' : undefined}
              disabled={!canRecord}
              aria-label={recording ? t('sing.stop') : t('sing.record')}
              className="group relative grid size-20 short-landscape:size-16 place-items-center rounded-full disabled:opacity-50"
            >
              <span
                ref={ringRef}
                aria-hidden="true"
                className={`absolute inset-0 rounded-full transition-transform duration-100 ${
                  recording ? 'bg-accent/30' : 'bg-transparent'
                }`}
              />
              <span
                className={`relative grid size-full place-items-center rounded-full text-3xl shadow-lg transition group-active:scale-95 ${
                  recording
                    ? 'bg-surface text-accent-text shadow-accent/20 ring-2 ring-accent-strong'
                    : 'bg-brand text-accent-ink shadow-accent/30 group-hover:brightness-110'
                }`}
              >
                {recording ? <StopIcon /> : <MicIcon />}
              </span>
            </button>
            {recording && <HoldRing ringRef={holdRingRef} className="absolute -inset-2" />}
          </div>
          <button
            type="button"
            onClick={onNext}
            aria-keyshortcuts={shortcuts ? 'N' : undefined}
            className="inline-flex min-h-12 items-center justify-center gap-1 justify-self-end rounded-2xl px-3 font-semibold text-muted transition-colors hover:text-ink"
          >
            {skipLabel ?? t('sing.skip')} <ArrowRightIcon />
          </button>
        </div>
      )}
    </div>
  );
}
