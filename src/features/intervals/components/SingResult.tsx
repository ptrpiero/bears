import { useId } from 'react';
import { useI18n } from '../../../core/i18n';
import type { AttemptResult } from '../../../core/singing/logic/attempt';
import { CheckIcon, MicIcon, PlayIcon } from '../../../core/ui/components/icons';
import PianoStrip from './PianoStrip';
import { CentsGauge } from '../../../core/singing/components/SingFeedback';

/**
 * The outcome card of the last attempt: its grade, the error against the tolerance, the three notes
 * (start, target, sung) and "Compare"; or, when no note was heard, a note saying so.
 */
export default function SingResult({
  hasOffer,
  lit,
  result,
  title,
  detail,
  startMidi,
  targetMidi,
  tolerance,
  onCompare,
}: {
  hasOffer: boolean;
  lit: readonly number[];
  /** null: no note detected. */
  result: AttemptResult | null;
  title: string;
  detail: string;
  startMidi: number;
  targetMidi: number;
  tolerance: number;
  /** Plays the displayed sung note followed by the target. */
  onCompare: (sungMidi: number) => void;
}) {
  const { t, spokenNoteName } = useI18n();
  const compareHint = useId();
  return (
    <div
      className={`flex flex-1 animate-rise flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-surface p-5 motion-reduce:animate-none lg:min-h-64 lg:flex-none short-landscape:gap-1 short-landscape:px-2 short-landscape:py-1.5 ${
        // Short landscape: Compare beside the title, leaving space for the recording controls.
        result ? 'short-landscape:grid short-landscape:grid-cols-[1fr_auto] short-landscape:content-center' : ''
      } ${detail ? 'short-landscape:[@media(height<22rem)]:gap-0.5 short-landscape:[@media(height<22rem)]:py-0.5' : ''}`}
    >
      {result ? (
        <>
          <p className={`flex items-center gap-2 font-display text-2xl short-landscape:text-lg font-bold ${result.hit ? 'text-success-text' : ''}`}>
            {result.hit && <CheckIcon aria-hidden="true" />}
            {title}
          </p>
          {detail && <p className="text-center text-base font-medium text-ink short-landscape:col-span-2 short-landscape:text-sm short-landscape:leading-tight">{detail}</p>}
          <div className="flex w-full flex-col items-center gap-4 short-landscape:col-span-2 short-landscape:gap-1">
            <CentsGauge errorCents={result.errorCents} tolerance={tolerance} />
            <PianoStrip
              start={startMidi}
              target={targetMidi}
              sung={result.displayMidi}
              lit={lit}
              label={t('sing.keys', {
                start: spokenNoteName(startMidi),
                target: spokenNoteName(targetMidi),
                sung: spokenNoteName(result.displayMidi),
              })}
              className={`relative h-24 max-w-xs short-landscape:h-16 short-landscape:[@media(height<22rem)]:hidden ${hasOffer ? 'short-landscape:hidden' : ''}`}
            />
          </div>
          <button
            type="button"
            onClick={() => onCompare(result.displayMidi)}
            aria-describedby={compareHint}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-soft px-4 text-sm font-semibold text-accent-text hover:bg-accent/20 short-landscape:col-start-2 short-landscape:row-start-1"
          >
            <PlayIcon /> {t('sing.compare')}
          </button>
          <span id={compareHint} hidden>
            {t('sing.compareLabel')}
          </span>
        </>
      ) : (
        <>
          <MicIcon className="text-3xl text-muted" />
          <p className="font-display text-xl font-bold">{title}</p>
        </>
      )}
    </div>
  );
}
