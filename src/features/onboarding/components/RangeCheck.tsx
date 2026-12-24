import { useRef, useState, type RefObject } from 'react';
import { useFrameHandler, type RegisterFrameHandler } from '../../../core/singing/app/useMicFrames';
import type { FrameHandler } from '../../../core/audio/useMicPitch';
import { useI18n } from '../../../core/i18n';
import { isMicFailure, micMessage, type MicStatus } from '../../../core/singing/logic/mic';
import { checkMeasuredRange, RANGE_CEIL, RANGE_FLOOR } from '../logic/onboardingRange';
import { frequencyToMidi } from '../../../core/singing/logic/singing';
import { EMPTY_HOLD, holdProgress, updateHold, type HoldState } from '../../../shared/logic/hold';
import { EMPTY_TUNER, updateTuner, type TunerState } from '../../../core/singing/logic/tuner';
import type { NoteRange } from '../../../core/music/logic/voices';
import { MicIcon } from '../../../core/ui/components/icons';
import { CheckIcon } from '../../../core/ui/components/viewIcons';
import { setHoldRing } from '../../../core/singing/components/holdRing';
import { buttonClass, mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import NoteText from './NoteText';
import OnboardingPanel from './OnboardingPanel';
import RangeSheet from './RangeSheet';
import { HoldRing } from '../../../core/singing/components/SingFeedback';

type Edge = 'low' | 'high';
type RangeMessage = 'onboarding.rangeInverted' | 'onboarding.rangeNarrow' | 'onboarding.rangeWide' | 'onboarding.rangeOutside';
const CAPTURE_VIBRATION_MS = 30;

/**
 * Range check: the user holds their lowest, then their highest comfortable note. The live note and
 * the hold ring (how long the note has been held, `holdProgress`) are written through refs (no
 * render per audio frame); a held note is detected with `updateHold`.
 */
export default function RangeCheck({
  micStatus,
  onRestart,
  titleRef,
  registerFrameHandler,
  onMeasured,
  onChooseVoice,
  initialRange,
  onPreview,
}: {
  micStatus: MicStatus;
  onRestart: () => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
  registerFrameHandler: RegisterFrameHandler;
  onMeasured: (range: NoteRange) => void;
  onChooseVoice?: () => void;
  initialRange: NoteRange;
  onPreview: (midis: readonly number[]) => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const [edge, setEdge] = useState<Edge>('low');
  const [manual, setManual] = useState(micStatus === 'unsupported');
  const [message, setMessage] = useState<RangeMessage | null>(null);
  const confirmation = useRef<number | null>(null);
  const manualButton = useRef<HTMLButtonElement>(null);
  const [notes, setNotes] = useState<Partial<Record<Edge, number>>>({});
  const captured = notes[edge];
  const listeningFor = useRef<Edge | null>('low');
  const hold = useRef<HoldState>({ ...EMPTY_HOLD });
  const tuner = useRef<TunerState>({ ...EMPTY_TUNER });
  const liveEl = useRef<HTMLSpanElement>(null);
  const holdRing = useRef<SVGSVGElement>(null);

  const onFrame: FrameHandler = (pitch, time) => {
    const target = listeningFor.current;
    if (target === null || manual) return;
    const midi = pitch ? frequencyToMidi(pitch.frequency) : null;
    tuner.current = updateTuner(tuner.current, midi, time);
    if (liveEl.current) {
      liveEl.current.textContent = tuner.current.midi === null ? '–' : noteName(tuner.current.midi);
    }
    const result = updateHold(hold.current, midi, time);
    hold.current = result.state;
    setHoldRing(holdRing.current, holdProgress(result.state));
    if (result.held !== null) {
      const exact = result.held;
      if (Math.round(exact) < RANGE_FLOOR || Math.round(exact) > RANGE_CEIL) {
        hold.current = EMPTY_HOLD;
        setHoldRing(holdRing.current, 0);
        setMessage('onboarding.rangeOutside');
        return;
      }
      listeningFor.current = null;
      navigator.vibrate?.(CAPTURE_VIBRATION_MS);
      setMessage(null);
      setNotes((prev) => ({ ...prev, [target]: exact }));
    }
  };

  // Frames arrive through a registered handler: no render per audio frame.
  useFrameHandler(registerFrameHandler, onFrame);

  function listen(next: Edge, keepMessage = false): void {
    if (!keepMessage) setMessage(null);
    hold.current = { ...EMPTY_HOLD };
    tuner.current = { ...EMPTY_TUNER };
    setHoldRing(holdRing.current, 0);
    listeningFor.current = next;
    setEdge(next);
    setNotes((prev) => ({ ...prev, [next]: undefined }));
    if (liveEl.current) liveEl.current.textContent = '–';
    if (micStatus !== 'listening') onRestart();
    titleRef.current?.focus();
  }

  function next(): void {
    if (edge === 'low') listen('high');
    else if (notes.low !== undefined && notes.high !== undefined) {
      const checked = checkMeasuredRange(notes.low, notes.high, confirmation.current);
      if ('range' in checked) onMeasured(checked.range);
      else {
        confirmation.current = checked.confirm;
        setMessage(checked.message);
        listen('high', true);
      }
    }
  }

  const notice = micMessage(micStatus);

  return (
    <OnboardingPanel title={t(edge === 'low' ? 'onboarding.low' : 'onboarding.high')} titleRef={titleRef}>
      <div className="flex w-full flex-col items-center gap-7 short-portrait:gap-5 short-landscape:flex-row short-landscape:justify-center short-landscape:gap-8">
        <div className="relative">
          {/* The ring fills while the note is held; a captured note shows only its own circle (the full ring stays for screen readers). */}
          <HoldRing ringRef={holdRing} className={`absolute -inset-2.5 short-landscape:-inset-2 ${captured === undefined ? '' : 'opacity-0'}`} />
          <div
            className={`grid size-50 place-items-center short-portrait:size-40 rounded-full border-4 shadow-card transition-colors short-landscape:size-28 ${
              captured !== undefined ? 'border-accent-strong bg-accent-soft' : 'border-secondary/60 bg-surface'
            }`}
          >
            {captured !== undefined ? (
              <span className="flex flex-col items-center gap-1">
                <CheckIcon className="text-2xl text-accent-text" />
                <NoteText midi={Math.round(captured)} className="text-6xl font-extrabold tabular-nums short-landscape:text-4xl" />
              </span>
            ) : (
              <span ref={liveEl} aria-hidden="true" className="text-6xl font-extrabold tabular-nums text-secondary-text short-landscape:text-4xl">
                –
              </span>
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1">
          <p role="status" className="sr-only">
            {captured === undefined ? '' : t(edge === 'low' ? 'onboarding.captured.low' : 'onboarding.captured.high', {
              note: spokenNoteName(Math.round(captured)),
            })}
          </p>
          {message && <p className="max-w-xs text-sm text-muted" role="status">{t(message)}</p>}
          {notice?.tone === 'info' && <p className="text-sm text-muted">{t(notice.key)}</p>}
          {notice?.tone === 'error' && (
            <p role="alert" className="max-w-xs text-sm text-danger">
              {t(notice.key)}
            </p>
          )}
          <div className="flex min-h-15 flex-wrap items-center justify-center gap-2.5">
            {notice?.tone === 'error' && onChooseVoice && (
              <button type="button" onClick={onChooseVoice} className={buttonClass}>
                {t('onboarding.chooseVoice')}
              </button>
            )}
            {captured === undefined && (micStatus === 'idle' || (isMicFailure(micStatus) && micStatus !== 'unsupported')) && (
              <button
                type="button"
                onClick={() => listen(edge)}
                className={`${mainButtonClass} px-6`}
              >
                <MicIcon /> {t(micStatus === 'idle' ? 'onboarding.measure' : 'sing.retry')}
              </button>
            )}
            {captured !== undefined && (
              <>
                <button
                  type="button"
                  onClick={() => listen(edge)}
                  className={`${buttonClass} min-h-15 short-landscape:min-h-13`}
                >
                  {t('sing.retry')}
                </button>
                <button
                  type="button"
                  onClick={next}
                  className={`${mainButtonClass} px-8`}
                >
                  {t('onboarding.next')}
                </button>
              </>
            )}
          </div>
          <button ref={manualButton} type="button" onClick={() => setManual(true)} className={quietButtonClass}>
            {t('onboarding.setRange')}
          </button>
          {manual && (
            <RangeSheet
              initial={initialRange}
              onPreview={onPreview}
              onDone={onMeasured}
              onClose={() => {
                setManual(false);
                manualButton.current?.focus();
              }}
            />
          )}
        </div>
      </div>
    </OnboardingPanel>
  );
}
