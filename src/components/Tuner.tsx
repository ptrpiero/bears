import { useEffect, useRef } from 'react';
import { isMicSupported, useMicPitch } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { frequencyToMidi, noteName } from '../logic/singing';
import {
  EMPTY_TUNER,
  nearestNote,
  TUNER_RANGE_CENTS,
  tunerPosition,
  tuneStatus,
  updateTuner,
  type TunerState,
} from '../logic/tuner';
import { MicIcon } from './icons';
import { GuideLane } from './SingFeedback';

interface TunerProps {
  /** In-tune zone, ± cents (the singing tolerance from the settings). */
  tolerance: number;
  /** False when the page is out of view: the microphone stops. */
  active: boolean;
}

const micSupported = isMicSupported();

/**
 * Vocal tuner: a free tool, nothing is graded. One tap starts the microphone; the nearest note,
 * the cents error and a dot in a lane (in-tune band in the middle) follow the voice. The display
 * is updated through refs, so the page does not re-render on every audio frame.
 */
export default function Tuner({ tolerance, active }: TunerProps) {
  const { t, language } = useI18n();
  const state = useRef<TunerState>({ ...EMPTY_TUNER });
  const readout = useRef<HTMLDivElement>(null);
  const noteEl = useRef<HTMLSpanElement>(null);
  const centsEl = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const spoken = useRef('');

  function paint(): void {
    const { midi } = state.current;
    const box = readout.current;
    if (!box || !noteEl.current || !centsEl.current || !dot.current) return;
    if (midi === null) {
      box.dataset.status = 'idle';
      noteEl.current.textContent = '–';
      centsEl.current.textContent = ' ';
      dot.current.style.opacity = '0';
      return;
    }
    const { note, cents } = nearestNote(midi);
    const status = tuneStatus(cents, tolerance);
    const rounded = Math.round(cents);
    const name = noteName(note, language);
    box.dataset.status = status;
    noteEl.current.textContent = name;
    centsEl.current.textContent = t('sing.cents', { value: `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${Math.abs(rounded)}` });
    dot.current.style.top = `${(1 - tunerPosition(cents, TUNER_RANGE_CENTS)) * 100}%`;
    dot.current.style.opacity = '1';
    // Screen readers: only when the note or the status changes, not on every frame.
    const label = `${name}, ${t(`tuner.${status}`)}`;
    if (label !== spoken.current) {
      spoken.current = label;
      box.setAttribute('aria-label', label);
    }
  }

  const mic = useMicPitch((pitch, time) => {
    state.current = updateTuner(state.current, pitch ? frequencyToMidi(pitch.frequency) : null, time);
    paint();
  });
  const { stop } = mic;
  const listening = mic.status === 'listening';

  // Out of view: the microphone stops (it also stops when the app goes to the background).
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  useEffect(() => {
    if (!listening) state.current = { ...EMPTY_TUNER };
  }, [listening]);

  const error =
    mic.status === 'denied'
      ? t('sing.micDenied')
      : mic.status === 'error'
        ? t('sing.micError')
        : !micSupported || mic.status === 'unsupported'
          ? t('sing.micUnsupported')
          : null;

  return (
    <section
      aria-label={t('pager.tuner')}
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-6 short-landscape:flex-row short-landscape:gap-10 short-landscape:py-2"
    >
      {listening ? (
        <>
          <div className="flex items-stretch gap-6">
            <GuideLane
              tolerance={tolerance}
              dotRef={dot}
              active
              range={TUNER_RANGE_CENTS}
              label={t('tuner.lane')}
            />
            <div
              ref={readout}
              role="img"
              aria-label={t('tuner.waiting')}
              data-status="idle"
              className="group flex min-h-56 w-44 flex-col items-center justify-center gap-2 short-landscape:min-h-44"
            >
              <span
                ref={noteEl}
                aria-hidden="true"
                className="font-display text-7xl leading-none font-bold tabular-nums transition-colors group-data-[status=idle]:text-muted group-data-[status=in]:text-accent-text"
              >
                –
              </span>
              <span ref={centsEl} aria-hidden="true" className="text-lg font-semibold tabular-nums text-muted">
                {' '}
              </span>
              <span
                aria-hidden="true"
                className="rounded-full px-3 py-1 text-sm font-semibold text-muted group-data-[status=idle]:invisible group-data-[status=in]:bg-accent-soft group-data-[status=in]:text-accent-text"
              >
                <span className="hidden group-data-[status=flat]:inline">{t('tuner.flat')}</span>
                <span className="hidden group-data-[status=in]:inline">{t('tuner.in')}</span>
                <span className="hidden group-data-[status=sharp]:inline">{t('tuner.sharp')}</span>
                <span className="hidden group-data-[status=idle]:inline">–</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={stop}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line bg-surface px-6 font-semibold text-ink hover:border-accent"
          >
            {t('sing.stop')}
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => void mic.start()}
            disabled={!micSupported || mic.status === 'requesting'}
            className="group relative grid size-40 place-items-center rounded-full outline-offset-8 disabled:opacity-60"
          >
            <span className="relative grid size-full place-items-center rounded-full border-2 border-accent/50 bg-accent-soft text-accent-text shadow-lg shadow-accent/20 transition group-hover:border-accent group-active:scale-95">
              <span className="flex flex-col items-center gap-1">
                <MicIcon className="text-5xl" />
                <span className="font-display text-lg font-bold">{t('tuner.start')}</span>
              </span>
            </span>
          </button>
          {mic.status === 'requesting' && <p className="text-sm text-muted">{t('sing.micRequesting')}</p>}
          {error && (
            <p role="alert" className="max-w-xs text-center text-sm text-danger">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
