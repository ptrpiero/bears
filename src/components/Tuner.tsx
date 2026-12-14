import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { isMicSupported, useMicPitch } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { formatSignedCents } from '../i18n/format';
import { micMessage } from '../logic/mic';
import { frequencyToMidi, splitNoteName } from '../logic/singing';
import {
  EMPTY_TUNER,
  nearestNote,
  nextAnnouncement,
  NO_ANNOUNCEMENT,
  pushTrail,
  trailSegments,
  TUNER_RANGE_CENTS,
  tunerPosition,
  tuneStatus,
  updateTuner,
  type Announcement,
  type TrailSample,
  type TunerState,
} from '../logic/tuner';
import { CheckIcon, MicIcon, StopIcon } from './icons';

interface TunerProps {
  /** In-tune zone, ± cents (the singing tolerance from the settings). */
  tolerance: number;
  /** False when the page is out of view: the microphone stops. */
  active: boolean;
}

const micSupported = isMicSupported();

/** Distance of "now" (the voice dot) from the right edge of the chart, in CSS pixels. */
const HEAD_PX = 28;
/**
 * At rest the chart plays a sample voice (viewBox 0–100, y down): it starts flat, slides into the
 * band with a little vibrato and settles on the note, ending where the live voice dot will be.
 */
const GHOST_PATH =
  'M0 82 L1.9 82.3 L3.9 80.7 L5.8 77 L7.8 72.7 L9.7 69.7 L11.6 68.8 L13.6 69.4 L15.5 69.6 L17.4 68.2 L19.4 65.3 ' +
  'L21.3 62.1 L23.2 60.1 L25.2 59.9 L27.1 60.6 L29.1 60.9 L31 59.9 L32.9 57.6 L34.9 55.2 L36.8 54 L38.8 54.2 ' +
  'L40.7 55.2 L42.6 55.6 L44.6 54.8 L46.5 52.9 L48.4 51.2 L50.4 50.5 L52.3 51.1 L54.2 52.2 L56.2 52.7 L58.1 51.9 ' +
  'L60.1 50.4 L62 49.1 L63.9 48.8 L65.9 49.7 L67.8 50.8 L69.8 51.2 L71.7 50.5 L73.6 49.2 L75.6 48.2 L77.5 48.2 ' +
  'L79.4 49.2 L81.4 50.3 L83.3 50.7 L85.2 50 L87.2 48.7 L89.1 47.9 L91.1 48.2 L93 49.2';
const GHOST_END = { x: 93, y: 49.2 };

/** `#rrggbb` + alpha → rgba(); other colour syntaxes are returned unchanged. */
function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return color;
  const n = Number.parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Keep focus on the microphone control after an explicit Start or Stop.
 * Vocal tuner: a free tool, nothing is graded. The nearest note is shown large; below it a chart
 * with the note as a line in the middle (in-tune band around it, the neighbouring notes at the top
 * and bottom edge) where the voice draws its trail over the last seconds, so both the error and
 * how steady the voice is can be read at a glance. The layout stays the same with the microphone
 * on or off; the display is updated through refs and a canvas, never through React state.
 */
export default function Tuner({ tolerance, active }: TunerProps) {
  const { t, language, noteName, spokenNoteName } = useI18n();
  const state = useRef<TunerState>({ ...EMPTY_TUNER });
  const trail = useRef<TrailSample[]>([]);
  const lastNote = useRef<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const nameEl = useRef<HTMLSpanElement>(null);
  const octaveEl = useRef<HTMLSpanElement>(null);
  const centsEl = useRef<HTMLSpanElement>(null);
  const aboveEl = useRef<HTMLSpanElement>(null);
  const belowEl = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLParagraphElement>(null);
  const announced = useRef<Announcement>(NO_ANNOUNCEMENT);
  const colour = useRef({ value: '', readAt: Number.NEGATIVE_INFINITY });

  const paint = useCallback((): void => {
    // The chart (box, neighbour labels, dot) is always mounted; the note readout only while listening,
    // so when the microphone stops the chart still goes back to rest.
    const box = root.current;
    const aboveNode = aboveEl.current;
    const belowNode = belowEl.current;
    const dotNode = dot.current;
    if (!box || !aboveNode || !belowNode || !dotNode) return;
    const setText = (ref: RefObject<HTMLElement | null>, text: string): void => {
      if (ref.current) ref.current.textContent = text;
    };
    const { midi } = state.current;
    const shown = midi === null ? lastNote.current : nearestNote(midi).note;
    if (shown === null) {
      box.dataset.status = 'idle';
      setText(nameEl, '–');
      setText(octaveEl, '');
      setText(centsEl, ' ');
      aboveNode.textContent = '';
      belowNode.textContent = '';
      dotNode.style.opacity = '0';
      return;
    }
    const [name, octave] = splitNoteName(noteName(shown));
    setText(nameEl, name);
    setText(octaveEl, octave);
    aboveNode.textContent = splitNoteName(noteName(shown + 1))[0];
    belowNode.textContent = splitNoteName(noteName(shown - 1))[0];
    if (midi === null) {
      // The voice stopped: keep the last note at full opacity in the muted text colour.
      box.dataset.status = 'stale';
      setText(centsEl, ' ');
      dotNode.style.opacity = '0';
      return;
    }
    lastNote.current = shown;
    const { cents } = nearestNote(midi);
    const status = tuneStatus(cents, tolerance);
    box.dataset.status = status;
    setText(centsEl, t('sing.cents', {
      value: formatSignedCents(language, cents),
    }));
    dotNode.style.top = `${(1 - tunerPosition(cents, TUNER_RANGE_CENTS)) * 100}%`;
    dotNode.style.opacity = '1';
    // Screen readers: on a change of note or status, and not more often than ANNOUNCE_MS.
    const label = `${spokenNoteName(shown)}, ${t(`tuner.${status}`)}`;
    const next = nextAnnouncement(announced.current, label, performance.now());
    if (live.current && next) {
      announced.current = next;
      live.current.textContent = label;
    }
  }, [language, noteName, spokenNoteName, t, tolerance]);

  const mic = useMicPitch((pitch, time) => {
    const midi = pitch ? frequencyToMidi(pitch.frequency) : null;
    state.current = updateTuner(state.current, midi, time);
    trail.current = pushTrail(trail.current, midi === null ? null : state.current.midi, time);
    paint();
  });
  const { stop } = mic;
  const listening = mic.status === 'listening';

  const controlRef = useRef<HTMLButtonElement>(null);
  const requestedFocus = useRef(false);
  useEffect(() => {
    if (mic.status === 'requesting') return;
    if (active && requestedFocus.current) controlRef.current?.focus();
    requestedFocus.current = false;
  }, [active, mic.status]);

  // Out of view: the microphone stops (it also stops when the app goes to the background).
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  // Microphone off: back to the empty display. Also repaints after a change of language or tolerance.
  useEffect(() => {
    if (!listening) {
      state.current = { ...EMPTY_TUNER };
      trail.current = [];
      lastNote.current = null;
      announced.current = NO_ANNOUNCEMENT;
      if (live.current) live.current.textContent = '';
    }
    paint();
  }, [listening, paint]);

  // The trail scrolls at the display's frame rate while listening.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const clear = () => ctx.clearRect(0, 0, el.width, el.height);
    if (!listening) {
      clear();
      return;
    }
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(el.clientWidth * dpr);
      const height = Math.round(el.clientHeight * dpr);
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }
      clear();
      const now = performance.now();
      if (now - colour.current.readAt > 1000) {
        // Re-read now and then so a change of theme is picked up.
        colour.current = {
          value: getComputedStyle(el).getPropertyValue('--secondary').trim() || '#d27004',
          readAt: now,
        };
      }
      const segments = trailSegments(trail.current, now);
      if (segments.length === 0) return;
      const head = width - HEAD_PX * dpr;
      const gradient = ctx.createLinearGradient(0, 0, head, 0);
      gradient.addColorStop(0, withAlpha(colour.current.value, 0));
      gradient.addColorStop(0.5, withAlpha(colour.current.value, 0.45));
      gradient.addColorStop(1, withAlpha(colour.current.value, 1));
      ctx.strokeStyle = gradient;
      ctx.fillStyle = gradient;
      ctx.lineWidth = 3 * dpr;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const line of segments) {
        const first = line[0];
        if (!first) continue;
        ctx.beginPath();
        if (line.length === 1) {
          ctx.arc(first.x * head, (1 - first.y) * height, 1.5 * dpr, 0, 2 * Math.PI);
          ctx.fill();
          continue;
        }
        ctx.moveTo(first.x * head, (1 - first.y) * height);
        for (const p of line.slice(1)) ctx.lineTo(p.x * head, (1 - p.y) * height);
        ctx.stroke();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      clear();
    };
  }, [listening]);

  const notice = micMessage(micSupported ? mic.status : 'unsupported');

  const band = (Math.min(tolerance, TUNER_RANGE_CENTS) / TUNER_RANGE_CENTS) * 50;

  return (
    <section
      ref={root}
      aria-label={t('pager.tuner')}
      // `idle | stale | flat | in | sharp`, written through the ref: `group-data-*` classes style the readout.
      data-status="idle"
      className="group mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-6 short-landscape:grid short-landscape:max-w-3xl short-landscape:grid-cols-[13rem_1fr] short-landscape:grid-rows-[auto_auto] short-landscape:content-center short-landscape:gap-x-8 short-landscape:gap-y-4 short-landscape:py-2"
    >
      <p ref={live} aria-live="polite" className="sr-only" />

      {listening ? (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-2 short-landscape:col-start-1 short-landscape:row-start-1 short-landscape:self-end"
        >
          <p className="flex h-24 items-start font-display leading-none font-bold transition-[color,opacity] duration-300 group-data-[status=idle]:text-muted group-data-[status=idle]:opacity-30 group-data-[status=in]:text-accent-text group-data-[status=stale]:text-muted short-landscape:h-20">
            <span ref={nameEl} className="text-8xl tracking-tight short-landscape:text-7xl">
              –
            </span>
            <span ref={octaveEl} className="mt-1 ml-1 text-3xl text-muted" />
          </p>
          <div className="flex h-8 items-center gap-2 text-sm font-semibold">
            <span className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-muted group-data-[status=idle]:hidden group-data-[status=stale]:hidden group-data-[status=flat]:bg-surface-2 group-data-[status=in]:bg-accent-soft group-data-[status=in]:text-accent-text group-data-[status=sharp]:bg-surface-2">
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
          onClick={() => {
            requestedFocus.current = true;
            void mic.start();
          }}
          disabled={!micSupported || mic.status === 'requesting'}
          aria-label={t('tuner.startLabel')}
          className="group/start relative grid size-36 shrink-0 place-items-center rounded-full outline-offset-8 disabled:opacity-60 short-landscape:col-start-1 short-landscape:row-start-1 short-landscape:size-32 short-landscape:self-end"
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
        className={`relative h-56 w-full overflow-hidden rounded-3xl border border-line bg-surface transition-opacity short-landscape:col-start-2 short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:h-52 short-landscape:self-center ${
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
        {!listening && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible motion-safe:animate-ghost-trail motion-reduce:opacity-40"
            >
              <defs>
                <linearGradient id="tuner-ghost" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" style={{ stopColor: 'var(--secondary)', stopOpacity: 0 }} />
                  <stop offset="1" style={{ stopColor: 'var(--secondary)', stopOpacity: 1 }} />
                </linearGradient>
              </defs>
              <path
                d={GHOST_PATH}
                fill="none"
                stroke="url(#tuner-ghost)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              aria-hidden="true"
              className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary motion-safe:shadow-md motion-safe:shadow-secondary/40 motion-safe:animate-ghost-dot motion-reduce:opacity-40"
              style={{ left: `${GHOST_END.x}%`, top: `${GHOST_END.y}%` }}
            />
          </>
        )}
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
        <span
          ref={dot}
          aria-hidden="true"
          className="absolute size-6 translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-secondary opacity-0 shadow-md shadow-secondary/40 transition-[top,opacity] duration-75 ease-linear"
          style={{ top: '50%', right: HEAD_PX }}
        />
      </div>

      <div className="flex min-h-14 flex-col items-center justify-center gap-3 short-landscape:col-start-1 short-landscape:row-start-2 short-landscape:self-start">
        {listening && (
          <button
            type="button"
            ref={controlRef}
            onClick={() => {
              requestedFocus.current = true;
              stop();
            }}
            className="inline-flex min-h-14 items-center gap-2 rounded-full border border-line bg-surface px-7 font-display text-lg font-bold text-ink transition hover:border-accent active:scale-95"
          >
            <StopIcon className="text-xl" />
            {t('tuner.stop')}
          </button>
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
