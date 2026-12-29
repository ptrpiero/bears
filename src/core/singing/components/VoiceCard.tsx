import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../../i18n';
import { MicIcon } from '../../ui/components/icons';
import { ArrowDownIcon, ArrowUpIcon, CheckIcon } from '../../ui/components/viewIcons';
import { cardClass } from '../../ui/components/styles';
import { GuideLane, VoiceRing } from './SingFeedback';

/** Where the card sits (`ExerciseColumns` side): on a phone it takes the free height, up to a limit, before the space above the controls. */
export const voiceSideClass = 'flex max-lg:max-h-86 min-h-40 flex-[1000] short-landscape:max-h-none short-landscape:min-h-0 short-landscape:pb-2';

/**
 * The voice's own card, one height for the whole round: the live guide, or while recording without it a ring that follows
 * the volume, or at rest what `children` shows. The strip below says one thing at a time: what to do, that the microphone
 * is asked for or hears nothing, and with the guide where the voice is (written by the meters through `statusRef`). The
 * strip is for the eyes while recording: `SingLiveStatus` says the same to screen readers, less often.
 */
export default function VoiceCard({ guide, recording, tolerance, target, dotRef, trailRef, voiceRingRef, statusRef, notice, rest, children }: {
  guide: boolean;
  recording: boolean;
  tolerance: number;
  /** The name of the target note, once asked for. */
  target: string | null;
  dotRef: RefObject<HTMLSpanElement | null>;
  trailRef: RefObject<SVGPathElement | null>;
  voiceRingRef: RefObject<HTMLSpanElement | null>;
  statusRef: RefObject<HTMLSpanElement | null>;
  /** The microphone is being asked for, or hears nothing: replaces the strip's text. */
  notice: string | null;
  /** The strip at rest: what to do. Null leaves it out. */
  rest: string | null;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const strip = 'flex min-h-11 items-center justify-center gap-2 border-t border-line px-3 py-1.5 text-center text-[0.9375rem] leading-tight short-landscape:min-h-9';
  return (
    <div className={`${cardClass} flex min-w-0 flex-1 flex-col overflow-hidden lg:min-h-112`}>
      <div className="relative flex flex-1 items-center justify-center">
        {guide ? <GuideLane tolerance={tolerance} dotRef={dotRef} trailRef={trailRef} target={target} /> : recording ? <VoiceRing ringRef={voiceRingRef} /> : children}
        {!guide && target && <span className="absolute top-3 left-4 rounded-full bg-accent-soft px-2.5 py-1 text-sm text-accent-text">{t('keys.target')} {target}</span>}
      </div>
      {notice ? (
        <p aria-hidden="true" className={`${strip} text-muted`}><MicIcon className="shrink-0 text-lg" /> {notice}</p>
      ) : recording ? (
        <span ref={statusRef} aria-hidden="true" className={`${strip} group/status bg-secondary-soft text-secondary-text`}>
          <ArrowUpIcon className="hidden text-lg group-data-[status=flat]/status:block" />
          <ArrowDownIcon className="hidden text-lg group-data-[status=sharp]/status:block" />
          <CheckIcon className="hidden text-lg group-data-[status=in]/status:block" />
          <span>{t('sing.listening')}</span>
        </span>
      ) : (
        rest && <p className={`${strip} text-muted`}>{rest}</p>
      )}
    </div>
  );
}

/** The microphone cannot be used: why, where the live guide would be. The ways on are in `RecordBar`. */
export function MicProblem({ message, alert }: { message: string; alert: boolean }) {
  return (
    <div className={`${cardClass} flex items-start gap-3 px-4 py-3.5`}>
      <MicIcon className="mt-px shrink-0 text-[1.375rem] text-muted" />
      {/* The others are announced by `SingLiveStatus`. */}
      <p role={alert ? 'alert' : undefined} aria-hidden={alert ? undefined : true} className="text-[0.9375rem] leading-snug">{message}</p>
    </div>
  );
}
