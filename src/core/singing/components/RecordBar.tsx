import { useEffect, useRef, type Ref, type RefObject } from 'react';
import { useI18n } from '../../i18n';
import ActionButton from '../../ui/components/ActionButton';
import { actionBarClass } from '../../ui/components/ExerciseColumns';
import { MicIcon } from '../../ui/components/icons';
import { MelodyIcon, ReplayIcon, StopIcon } from '../../ui/components/viewIcons';
import NextButton from '../../ui/components/NextButton';
import { buttonClass, mainButtonClass, quietButtonClass } from '../../ui/components/styles';
import { HoldRing } from './SingFeedback';

/** The quieter ways on without a microphone. */
const recoveryLink = `${quietButtonClass} leading-tight text-balance`;
/** Beside the record button: an icon over a word. */
const sideButton = `${buttonClass} min-h-14 w-21 min-w-0 flex-col gap-0.5! px-1! text-xs!`;

/** Record, then Done: a large round button in a halo that follows the volume, with the hold ring while recording. */
export function RecordButton({ buttonRef, shortcut = false, recording, canRecord, ringRef, holdRingRef, onToggle }: {
  buttonRef?: Ref<HTMLButtonElement>;
  /** The exercise answers the `R` key. */
  shortcut?: boolean;
  recording: boolean;
  /** False while the permission is pending or without a microphone. */
  canRecord: boolean;
  /** The halo, scaled with the volume by the live meters. */
  ringRef: RefObject<HTMLSpanElement | null>;
  /** How long the note has been held, written by the live meters. */
  holdRingRef: RefObject<SVGSVGElement | null>;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="relative grid size-28 shrink-0 place-items-center short-portrait:size-24 short-landscape:size-22 short-landscape:max-[40rem]:size-20 lg:size-32">
      {/* A new halo per recording: it would keep the size of the last volume. */}
      <span key={String(recording)} ref={ringRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-full transition-transform duration-100 ${recording ? 'bg-secondary-soft' : 'bg-accent-soft'}`} />
      <button
        type="button"
        onClick={onToggle}
        ref={buttonRef}
        aria-keyshortcuts={shortcut ? 'R' : undefined}
        disabled={!canRecord}
        aria-label={recording ? t('sing.stop') : t('sing.record')}
        className={`relative grid size-3/4 place-items-center rounded-full text-[2.375rem] transition active:scale-95 disabled:opacity-50 short-landscape:text-3xl ${
          recording ? 'border border-line bg-surface text-secondary-text shadow-card' : 'bg-brand text-accent-ink shadow-main hover:brightness-105'
        }`}
      >
        {recording ? <StopIcon /> : <MicIcon />}
      </button>
      {recording && <HoldRing ringRef={holdRingRef} className="absolute inset-[6%]" />}
    </div>
  );
}

/**
 * The controls of a singing round, under the thumb (sticky on portrait phones). Replay, the record button (with its volume
 * ring and, while recording, the hold ring) and Answer on one row; once the round is won, Try again and Next, which gets
 * the focus. When the microphone cannot be used, the ways on instead: try again, skip, go on by ear or hear the answer
 * (nothing is graded).
 */
export default function RecordBar({
  shortcuts = false,
  micFailed,
  canRetry,
  resolved,
  recording,
  canRecord,
  ringRef,
  holdRingRef,
  onReplay,
  onAnswer,
  onListen,
  onToggle,
  onNext,
}: {
  /** Only the interval exercise handles R and N. */
  shortcuts?: boolean;
  /** The microphone cannot be used. */
  micFailed: boolean;
  /** Asking for the microphone again can help (not in a browser without one). */
  canRetry: boolean;
  /** The round is over (points earned). */
  resolved: boolean;
  recording: boolean;
  canRecord: boolean;
  ringRef: RefObject<HTMLSpanElement | null>;
  holdRingRef: RefObject<SVGSVGElement | null>;
  /** Plays the note or the key to start from (free). */
  onReplay: () => void;
  /** Plays the answer (a hint). */
  onAnswer: () => void;
  /** Goes on by ear. */
  onListen: () => void;
  onToggle: () => void;
  onNext: () => void;
}) {
  const { t } = useI18n();
  const recordRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Recording disables the reference button and replaces Try again. Keep R reachable for Done.
  useEffect(() => {
    if (shortcuts && recording) recordRef.current?.focus();
    else if (resolved) nextRef.current?.focus();
  }, [shortcuts, recording, resolved]);

  if (resolved && !recording) {
    return (
      <>
        <ActionButton icon={<ReplayIcon />} shortcut={shortcuts ? 'R' : undefined} onClick={onToggle}>{t('sing.retry')}</ActionButton>
        <div className={actionBarClass}>
          <NextButton buttonRef={nextRef} onClick={onNext} shortcut={shortcuts} />
        </div>
      </>
    );
  }

  if (micFailed) {
    const skip = (
      <button type="button" onClick={onNext} className={`${recoveryLink} text-muted!`}>
        {t('sing.skip')}
      </button>
    );
    return (
      <div className={`${actionBarClass} flex flex-col gap-1.5`}>
        {canRetry && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggle} aria-keyshortcuts={shortcuts ? 'R' : undefined} className={`${mainButtonClass} min-w-0 flex-1`}>
              <MicIcon className="shrink-0" /> {t('sing.retry')}
            </button>
            {skip}
          </div>
        )}
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={onListen} className={`${recoveryLink} flex-1`}>{t('sing.listenInstead')}</button>
          <button type="button" onClick={onAnswer} className={`${recoveryLink} flex-1`}>{t('sing.hearAnswer')}</button>
          {!canRetry && skip}
        </div>
      </div>
    );
  }

  return (
    <div className={`${actionBarClass} flex items-center justify-between lg:rounded-card lg:border lg:border-line lg:bg-surface lg:px-5! lg:py-6! lg:shadow-card`}>
      <button type="button" onClick={onReplay} disabled={recording} className={sideButton}>
        <ReplayIcon className="text-[1.375rem]" /> {t('exercise.replay')}
      </button>
      <RecordButton buttonRef={recordRef} shortcut={shortcuts} recording={recording} canRecord={canRecord} ringRef={ringRef} holdRingRef={holdRingRef} onToggle={onToggle} />
      <button type="button" onClick={onAnswer} disabled={recording} aria-label={t('sing.hearAnswer')} className={sideButton}>
        <MelodyIcon className="text-[1.375rem]" /> {t('keys.answer')}
      </button>
    </div>
  );
}
