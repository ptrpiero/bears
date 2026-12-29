import { useI18n } from '../../../core/i18n';
import { micMessage } from '../../../core/singing/logic/mic';
import { TUNER_IN_TUNE_CENTS, TUNER_RANGE_CENTS } from '../../../core/singing/logic/tuner';
import { MicIcon } from '../../../core/ui/components/icons';
import { DroneIcon, FlagIcon, StopIcon } from '../../../core/ui/components/viewIcons';
import { buttonClass, cardClass } from '../../../core/ui/components/styles';
import Waveform from '../../../core/ui/components/Waveform';
import { midiToFrequency } from '../../../shared/audio/midi';
import { TUNER_HEAD_PX } from './tunerCanvas';
import TunerGhost from './TunerGhost';
import { useTuner } from './useTuner';

interface TunerProps {
  /** Volume of the reference note. */
  volume: number;
  /** False when the page is out of view: the microphone stops. */
  active: boolean;
}

/** The note every pitch is measured from. */
const PITCH_STANDARD = 69;
/** The scale of the readout: a tick every 5 cents, a tall one every 25. */
const TICKS = Array.from({ length: 21 }, (_, i) => i % 5 === 0);
/** Where the chart has a line, in cents from the note. */
const LINES = [-30, -20, 20, 30];

/**
 * Vocal tuner: the note with its cents on a scale from −50 to +50, over a scrolling pitch trail, and a momentary
 * reference note. At rest the Start button takes the place of the readout and a sample voice plays on the chart.
 */
export default function Tuner({ volume, active }: TunerProps) {
  const { t, noteName } = useI18n();
  const {
    mic, listening, playReference, start, stopListening, controlRef, referenceEl,
    root, nameEl, octaveEl, centsEl, needleEl, aboveEl, belowEl, dot, canvas, live,
  } = useTuner(volume, active);
  const notice = micMessage(mic.status);

  const band = (TUNER_IN_TUNE_CENTS / TUNER_RANGE_CENTS) * 50;

  return (
    <section
      ref={root}
      aria-label={t('pager.tuner')}
      // The readout and reference attributes are updated through refs on each frame.
      data-status="idle"
      className="group mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-3.5 py-2 short-portrait:gap-2 short-portrait:py-1 short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-[minmax(16.5rem,2fr)_3fr] short-landscape:grid-rows-[auto_1fr_auto] short-landscape:gap-x-5 short-landscape:gap-y-1.5 short-landscape:py-1 lg:max-w-lg lg:justify-center lg:[@media(height<48rem)]:gap-2.5"
    >
      <p ref={live} aria-live="polite" className="sr-only" />

      <div className="flex min-h-8 w-full items-center justify-between gap-3 text-[0.9375rem] text-muted short-portrait:min-h-6 short-landscape:col-start-2 short-landscape:row-start-1 short-landscape:min-h-6 short-landscape:text-sm">
        <span className="flex items-center gap-2">
          {listening && (
            <>
              <span className="flex h-5 items-center text-secondary-text [&>span]:h-full"><Waveform /></span>
              {t('sing.listening')}
            </>
          )}
        </span>
        <span>{noteName(PITCH_STANDARD)} = {midiToFrequency(PITCH_STANDARD)} Hz</span>
      </div>

      {listening ? (
        <div
          aria-hidden="true"
          className={`${cardClass} flex w-full flex-col items-center gap-2 px-4 pt-4 pb-3 short-portrait:gap-1 short-portrait:pt-2.5 short-landscape:col-start-1 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:justify-center short-landscape:gap-1.5 short-landscape:self-stretch short-landscape:rounded-button short-landscape:py-1.5`}
        >
          <div className="flex flex-col items-center gap-2 short-portrait:gap-1 short-landscape:flex-row short-landscape:gap-4">
            <p className="relative flex items-start leading-[0.9] font-extrabold transition-[color,opacity] duration-300 group-data-[status=idle]:text-muted group-data-[status=idle]:opacity-30 group-data-[status=stale]:text-muted">
              <span ref={nameEl} className="text-[7.25rem] tracking-tighter lg:[@media(height<48rem)]:text-8xl short-portrait:text-7xl short-landscape:text-[clamp(3rem,17dvh,4.5rem)]">
                –
              </span>
              <span ref={octaveEl} className="mt-2 ml-1 text-4xl text-muted short-portrait:text-2xl short-landscape:mt-0 short-landscape:text-2xl" />
              <FlagIcon className="absolute top-0 -right-5 hidden text-base text-accent-text group-data-[reference=true]:block" />
            </p>
            {/* Amber, the colour of the voice, whatever it says: the tuner grades nothing. */}
            <p className="flex min-h-9 items-center gap-1.5 rounded-full bg-secondary-soft px-3.5 text-lg font-extrabold whitespace-nowrap text-secondary-text group-data-[status=idle]:invisible group-data-[status=stale]:invisible group-data-[status=reference]:invisible short-landscape:min-h-7 short-landscape:px-2.5 short-landscape:text-sm">
              <span className="hidden group-data-[status=flat]:inline">{t('tuner.flat')}</span>
              <span className="hidden group-data-[status=in]:inline">{t('tuner.in')}</span>
              <span className="hidden group-data-[status=sharp]:inline">{t('tuner.sharp')}</span>
              <span aria-hidden="true">·</span>
              <span ref={centsEl} className="tabular-nums">
                {' '}
              </span>
            </p>
          </div>
          <div className="w-full max-w-75 pt-1.5 short-landscape:pt-1">
            <div className="relative flex h-8 items-end justify-between short-portrait:h-6 short-landscape:h-5">
              {TICKS.map((tall, i) => (
                <span key={i} className={`w-0.75 rounded-full bg-muted ${tall ? 'h-4.5 short-landscape:h-3.5' : 'h-2.5 opacity-50 short-landscape:h-2'}`} />
              ))}
              <span
                ref={needleEl}
                className="absolute -top-1 -bottom-1 w-1.75 -translate-x-1/2 rounded-full border border-surface bg-secondary opacity-0 transition-[left,opacity] duration-75 ease-linear"
                style={{ left: '50%' }}
              />
            </div>
            <div className="flex justify-between pt-1 text-xs text-muted short-landscape:[@media(height<22rem)]:hidden">
              <span>−{TUNER_RANGE_CENTS}</span>
              <span>0</span>
              <span>+{TUNER_RANGE_CENTS}</span>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          ref={controlRef}
          onClick={start}
          disabled={mic.status === 'unsupported' || mic.status === 'requesting'}
          aria-label={t('tuner.startLabel')}
          className="group/start relative my-4 grid size-44 shrink-0 place-items-center self-center rounded-full outline-offset-8 disabled:opacity-60 short-portrait:my-1 short-portrait:size-34 short-landscape:col-start-1 short-landscape:row-span-3 short-landscape:row-start-1 short-landscape:my-0 short-landscape:size-32 short-landscape:justify-self-center"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/25 group-disabled/start:hidden motion-safe:animate-ring"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/20 [animation-delay:1.2s] group-disabled/start:hidden motion-safe:animate-ring"
          />
          <span className="relative grid size-full place-items-center rounded-full bg-brand text-accent-ink shadow-main transition group-hover/start:brightness-105 group-active/start:scale-95">
            <span className="flex flex-col items-center gap-1">
              <MicIcon className="text-4xl" />
              <span className="text-lg font-extrabold">{t('tuner.start')}</span>
            </span>
          </span>
        </button>
      )}

      <div
        role="img"
        aria-label={t('tuner.lane')}
        className={`relative max-h-68 min-h-32 short-portrait:min-h-22 w-full flex-1 overflow-hidden rounded-card border border-line bg-surface shadow-card transition-opacity short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-2 short-landscape:h-full short-landscape:max-h-none short-landscape:min-h-0 lg:min-h-36 ${
          listening ? '' : 'opacity-80'
        }`}
      >
        {LINES.map((cents) => (
          <span key={cents} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ top: `${50 - cents}%` }} />
        ))}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 -translate-y-1/2 bg-accent-soft"
          style={{ top: '50%', height: `${band * 2}%` }}
        />
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-dotted border-accent-strong" />
        <span ref={aboveEl} aria-hidden="true" className="absolute top-2 left-3 text-xs font-bold text-muted" />
        <span ref={belowEl} aria-hidden="true" className="absolute bottom-2 left-3 text-xs font-bold text-muted" />
        {!listening && <TunerGhost />}
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
        <span
          ref={dot}
          aria-hidden="true"
          className="absolute size-6 translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary opacity-0 outline-3 outline-offset-4 outline-secondary/45 transition-[top,opacity] duration-75 ease-linear"
          style={{ top: '50%', right: TUNER_HEAD_PX }}
        />
      </div>

      <div className="flex min-h-13 w-full flex-col items-center justify-center gap-3 short-landscape:col-start-1 short-landscape:row-start-3 short-landscape:min-h-11 short-landscape:gap-1">
        {listening && (
          <div className="grid w-full max-w-sm grid-cols-2 gap-2.5">
            <button type="button" ref={controlRef} onClick={stopListening} className={`${buttonClass} gap-1.5! px-2! short-landscape:min-h-11 short-landscape:text-sm`}>
              <StopIcon className="shrink-0 text-xl" />
              {t('tuner.stop')}
            </button>
            <button
              type="button"
              ref={referenceEl}
              onClick={playReference}
              aria-label={t('tuner.reference')}
              aria-disabled="true"
              className={`${buttonClass} gap-1.5! px-2! group-data-[sounding=true]:bg-accent-soft aria-disabled:text-muted aria-disabled:opacity-50 short-landscape:min-h-11 short-landscape:text-sm`}
            >
              <DroneIcon className="shrink-0 text-xl text-accent-text" />
              {t('tuner.referenceShort')}
            </button>
          </div>
        )}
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
