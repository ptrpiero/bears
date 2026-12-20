import { useI18n } from '../../../core/i18n';
import { micMessage } from '../../../core/singing/logic/mic';
import { TUNER_IN_TUNE_CENTS, TUNER_RANGE_CENTS } from '../../../core/singing/logic/tuner';
import { CheckIcon, DroneIcon, FlagIcon, MicIcon, StopIcon } from '../../../core/ui/components/icons';
import { TUNER_HEAD_PX } from './tunerCanvas';
import TunerGhost from './TunerGhost';
import { useTuner } from './useTuner';

interface TunerProps {
  /** Volume of the reference note. */
  volume: number;
  /** False when the page is out of view: the microphone stops. */
  active: boolean;
}

/** Vocal tuner with a momentary reference note and a scrolling pitch trail. */
export default function Tuner({ volume, active }: TunerProps) {
  const { t } = useI18n();
  const {
    mic, listening, playReference, start, stopListening, controlRef, referenceEl,
    root, nameEl, octaveEl, centsEl, aboveEl, belowEl, dot, canvas, live,
  } = useTuner(volume, active);
  const notice = micMessage(mic.status);

  const band = (TUNER_IN_TUNE_CENTS / TUNER_RANGE_CENTS) * 50;

  return (
    <section
      ref={root}
      aria-label={t('pager.tuner')}
      // The readout and reference attributes are updated through refs on each frame.
      data-status="idle"
      className="group mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-6 short-landscape:grid short-landscape:max-w-3xl short-landscape:grid-cols-[14.5rem_1fr] short-landscape:grid-rows-[auto_auto] short-landscape:content-center short-landscape:gap-x-8 short-landscape:gap-y-2 short-landscape:py-2 short-portrait:justify-center-safe short-portrait:gap-4 short-portrait:py-3"
    >
      <p ref={live} aria-live="polite" className="sr-only" />

      {listening ? (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-2 short-landscape:col-start-1 short-landscape:row-start-1 short-landscape:self-end"
        >
          <p className="relative flex h-24 items-start font-display leading-none font-bold transition-[color,opacity] duration-300 group-data-[status=idle]:text-muted group-data-[status=idle]:opacity-30 group-data-[status=in]:text-accent-text group-data-[status=stale]:text-muted short-landscape:h-20">
            <span ref={nameEl} className="text-8xl tracking-tight short-landscape:text-7xl">
              –
            </span>
            <span ref={octaveEl} className="mt-1 ml-1 text-3xl text-muted" />
            <FlagIcon className="absolute top-0 -right-5 hidden text-base text-accent-text group-data-[reference=true]:block" />
          </p>
          <div className="flex h-8 items-center gap-2 text-sm font-semibold">
            <span className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-muted group-data-[status=idle]:hidden group-data-[status=stale]:hidden group-data-[status=reference]:hidden group-data-[status=flat]:bg-surface-2 group-data-[status=in]:bg-accent-soft group-data-[status=in]:text-accent-text group-data-[status=sharp]:bg-surface-2">
              <CheckIcon className="hidden group-data-[status=in]:inline" />
              <span className="hidden group-data-[status=flat]:inline">{t('tuner.flat')}</span>
              <span className="hidden group-data-[status=in]:inline">{t('tuner.in')}</span>
              <span className="hidden group-data-[status=sharp]:inline">{t('tuner.sharp')}</span>
            </span>
            <span
              ref={centsEl}
              className="min-w-16 text-base tabular-nums text-muted group-data-[status=in]:text-accent-text"
            >
              {' '}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          ref={controlRef}
          onClick={start}
          disabled={mic.status === 'unsupported' || mic.status === 'requesting'}
          aria-label={t('tuner.startLabel')}
          className="group/start relative grid size-36 short-portrait:size-34 shrink-0 place-items-center rounded-full outline-offset-8 disabled:opacity-60 short-landscape:col-start-1 short-landscape:row-start-1 short-landscape:size-32 short-landscape:self-end"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/25 group-disabled/start:hidden motion-safe:animate-ring"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/20 [animation-delay:1.2s] group-disabled/start:hidden motion-safe:animate-ring"
          />
          <span className="relative grid size-full place-items-center rounded-full bg-brand text-accent-ink shadow-xl shadow-accent/30 transition group-hover/start:brightness-110 group-active/start:scale-95">
            <span className="flex flex-col items-center gap-1">
              <MicIcon className="text-4xl" />
              <span className="font-display text-lg font-bold">{t('tuner.start')}</span>
            </span>
          </span>
        </button>
      )}

      <div
        role="img"
        aria-label={t('tuner.lane')}
        className={`relative h-56 w-full shrink-0 short-portrait:h-[clamp(8rem,26dvh,14rem)] overflow-hidden rounded-3xl border border-line bg-surface transition-opacity short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:h-[min(13rem,calc(100dvh-8.625rem))] short-landscape:self-center ${
          listening ? '' : 'opacity-80'
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 -translate-y-1/2 border-y border-accent/30 bg-accent/10 transition-colors duration-300 group-data-[status=in]:bg-accent/25"
          style={{ top: '50%', height: `${band * 2}%` }}
        />
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent-strong" />
        <span ref={aboveEl} aria-hidden="true" className="absolute top-2 left-3 text-xs font-semibold text-muted" />
        <span ref={belowEl} aria-hidden="true" className="absolute bottom-2 left-3 text-xs font-semibold text-muted" />
        {!listening && <TunerGhost />}
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
        <span
          ref={dot}
          aria-hidden="true"
          className="absolute size-6 translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary opacity-0 shadow-md shadow-secondary/40 transition-[top,opacity] duration-75 ease-linear"
          style={{ top: '50%', right: TUNER_HEAD_PX }}
        />
      </div>

      <div className="flex min-h-14 short-portrait:min-h-12 flex-col items-center justify-center gap-3 short-landscape:col-start-1 short-landscape:row-start-2 short-landscape:self-start">
        {listening && (
          <div className="flex min-h-14 short-portrait:min-h-12 items-center gap-3">
            <button
              type="button"
              ref={controlRef}
              onClick={stopListening}
              className="inline-flex min-h-14 short-portrait:min-h-12 items-center gap-2 rounded-full border border-line bg-surface px-7 font-display text-lg font-bold text-ink transition hover:border-accent active:scale-95 short-landscape:px-2.5"
            >
              <StopIcon className="text-xl" />
              {t('tuner.stop')}
            </button>
            <button
              type="button"
              ref={referenceEl}
              onClick={playReference}
              aria-label={t('tuner.reference')}
              aria-disabled="true"
              className="group/reference flex w-16 shrink-0 flex-col items-center text-xs leading-4 font-semibold text-muted aria-disabled:opacity-40"
            >
              <span className="grid size-11 place-items-center rounded-full border border-line bg-surface text-xl text-accent-text transition-colors group-hover/reference:border-accent group-data-[sounding=true]:border-accent-strong group-data-[sounding=true]:bg-accent-soft">
                <DroneIcon />
              </span>
              {t('tuner.referenceShort')}
            </button>
          </div>
        )}
        {mic.status === 'idle' && <p className="text-center text-xs text-muted">{t('sing.micLocal')}</p>}
        {notice && (
          <p
            role={notice.tone === 'error' ? 'alert' : undefined}
            className={`max-w-xs text-center text-sm ${notice.tone === 'error' ? 'text-danger' : 'text-muted'}`}
          >
            {t(notice.key)}
          </p>
        )}
      </div>
    </section>
  );
}
