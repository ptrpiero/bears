import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useMicPitch } from '../../../core/audio/useMicPitch';
import { useI18n } from '../../../core/i18n';
import { formatSignedCents } from '../../../core/i18n/format';
import { nextAnnouncement, NO_ANNOUNCEMENT, type Announcement } from '../../../shared/logic/announce';
import { EMPTY_HOLD, TUNER_HOLD_MS, updateHold } from '../../../shared/logic/hold';
import { frequencyToMidi, splitNoteName } from '../../../core/singing/logic/singing';
import {
  EMPTY_TUNER, pushTrail, TUNER_RANGE_CENTS, TUNER_REFERENCE_LEAVE_CENTS, tunerReading,
  tunerPosition, tunerTuneStatus, updateTuner, type TrailSample, type TuneStatus, type TunerState,
} from '../../../core/singing/logic/tuner';
import { watchTunerCanvas } from './tunerCanvas';
import { useTunerReference } from './useTunerReference';

/** Owns capture and the live readout. The reference player owns its own scheduled sound and mask. */
export function useTuner(volume: number, active: boolean) {
  const { t, language, noteName, spokenNoteName } = useI18n();
  const state = useRef<TunerState>({ ...EMPTY_TUNER });
  const trail = useRef<TrailSample[]>([]);
  const lastNote = useRef<number | null>(null);
  const lastStatus = useRef<TuneStatus | null>(null);
  const { read: readReference, masksFrame, clear: clearPlayback, play } = useTunerReference(volume);
  const held = useRef(EMPTY_HOLD);
  const referenceEl = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLElement>(null);
  const nameEl = useRef<HTMLSpanElement>(null);
  const octaveEl = useRef<HTMLSpanElement>(null);
  const centsEl = useRef<HTMLSpanElement>(null);
  const needleEl = useRef<HTMLSpanElement>(null);
  const aboveEl = useRef<HTMLSpanElement>(null);
  const belowEl = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLParagraphElement>(null);
  const announced = useRef<Announcement>(NO_ANNOUNCEMENT);
  const redraw = useRef<(() => void) | null>(null);

  const clearReference = useCallback((): void => {
    clearPlayback();
    held.current = EMPTY_HOLD;
  }, [clearPlayback]);

  const paint = useCallback((time = performance.now()): void => {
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
    /** The needle and the dot say the same, or nothing without a voice. */
    const place = (cents: number | null): void => {
      dotNode.style.opacity = cents === null ? '0' : '1';
      if (needleEl.current) needleEl.current.style.opacity = dotNode.style.opacity;
      if (cents === null) return;
      const position = tunerPosition(cents, TUNER_RANGE_CENTS) * 100;
      dotNode.style.top = `${100 - position}%`;
      if (needleEl.current) needleEl.current.style.left = `${position}%`;
    };
    const { midi } = state.current;
    const { note: fixed, masked, sounding } = readReference(time);
    const reading = midi === null ? null : tunerReading(midi, fixed);
    const shown = fixed ?? reading?.note ?? lastNote.current;
    const reference = String(fixed !== null);
    const disabled = String(!masked && (reading === null || time - state.current.lastVoiceAt > TUNER_HOLD_MS));
    if (box.dataset.reference !== reference) box.dataset.reference = reference;
    if (box.dataset.sounding !== String(sounding)) box.dataset.sounding = String(sounding);
    if (referenceEl.current?.getAttribute('aria-disabled') !== disabled) {
      referenceEl.current?.setAttribute('aria-disabled', disabled);
    }
    if (shown === null) {
      box.dataset.status = 'idle';
      setText(nameEl, '–');
      setText(octaveEl, '');
      setText(centsEl, ' ');
      aboveNode.textContent = '';
      belowNode.textContent = '';
      place(null);
      return;
    }
    const [name, octave] = splitNoteName(noteName(shown));
    setText(nameEl, name);
    setText(octaveEl, octave);
    aboveNode.textContent = splitNoteName(noteName(shown + 1))[0];
    belowNode.textContent = splitNoteName(noteName(shown - 1))[0];
    if (masked || !reading) {
      // Keep the target during playback, or the last reading when the voice goes quiet.
      box.dataset.status = masked ? 'reference' : 'stale';
      lastStatus.current = null;
      setText(centsEl, ' ');
      place(null);
      return;
    }
    const { cents } = reading;
    const status = tunerTuneStatus(cents, shown === lastNote.current ? lastStatus.current : null);
    lastNote.current = shown;
    lastStatus.current = status;
    box.dataset.status = status;
    setText(centsEl, t('sing.cents', {
      value: formatSignedCents(language, cents),
    }));
    place(cents);
    // Screen readers: on a change of note or status, and not more often than ANNOUNCE_MS.
    const label = `${spokenNoteName(shown)}, ${t(`tuner.${status}`)}`;
    const next = nextAnnouncement(announced.current, label, time);
    if (live.current && next) {
      announced.current = next;
      live.current.textContent = label;
    }
  }, [language, noteName, readReference, spokenNoteName, t]);

  function playReference(): void {
    const now = performance.now();
    const { midi, lastVoiceAt } = state.current;
    const { note: fixed, masked } = readReference(now);
    const note = masked
      ? fixed
      : midi === null || now - lastVoiceAt > TUNER_HOLD_MS
        ? null
        : tunerReading(midi, fixed).note;
    if (note === null) return;

    clearReference();
    lastNote.current = note;
    state.current = EMPTY_TUNER;
    trail.current = [];
    play(note, paint);
    redraw.current?.();
  }

  const mic = useMicPitch((pitch, time) => {
    if (masksFrame(time)) {
      paint(time);
      return;
    }
    const midi = pitch ? frequencyToMidi(pitch.frequency) : null;
    const fixed = readReference(time).note;
    if (fixed !== null) {
      if (midi !== null && Math.abs(tunerReading(midi, fixed).cents) < TUNER_REFERENCE_LEAVE_CENTS) {
        held.current = EMPTY_HOLD;
      } else {
        const result = updateHold(held.current, midi, time);
        held.current = result.state;
        if (result.held !== null) {
          clearReference();
          trail.current = [];
          lastStatus.current = null;
        }
      }
    }
    state.current = updateTuner(state.current, midi, time);
    trail.current = pushTrail(trail.current, midi === null ? null : state.current.midi, time, undefined, readReference(time).note);
    paint(time);
    if (midi !== null) redraw.current?.();
  });
  const { stop } = mic;
  const listening = mic.status === 'listening';

  const controlRef = useRef<HTMLButtonElement>(null);
  const requestedFocus = useRef(false);
  function start(): void {
    requestedFocus.current = true;
    void mic.start();
  }

  function stopListening(): void {
    requestedFocus.current = true;
    clearReference();
    stop();
  }

  useEffect(() => {
    if (mic.status === 'requesting') return;
    if (active && requestedFocus.current) controlRef.current?.focus();
    requestedFocus.current = false;
  }, [active, mic.status]);

  // Out of view: the microphone stops (it also stops when the app goes to the background).
  useEffect(() => {
    if (!active) {
      clearReference();
      stop();
    }
  }, [active, clearReference, stop]);

  useEffect(() => {
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') clearReference();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearReference();
    };
  }, [clearReference]);

  useEffect(() => {
    announced.current = NO_ANNOUNCEMENT;
    if (live.current) live.current.textContent = '';
  }, [language]);

  // Microphone off: back to the empty display. Also repaints after a change of language or spelling.
  useEffect(() => {
    if (!listening) {
      clearReference();
      state.current = EMPTY_TUNER;
      lastStatus.current = null;
      trail.current = [];
      lastNote.current = null;
      announced.current = NO_ANNOUNCEMENT;
      if (live.current) live.current.textContent = '';
    }
    paint();
  }, [clearReference, listening, paint]);

  useEffect(() => {
    if (!active || !listening || !canvas.current) return;
    const chart = watchTunerCanvas(canvas.current, () => trail.current);
    if (!chart) return;
    redraw.current = chart.invalidate;
    return () => {
      redraw.current = null;
      chart.dispose();
    };
  }, [active, listening]);

  return {
    mic, listening, playReference, start, stopListening, controlRef, referenceEl,
    root, nameEl, octaveEl, centsEl, needleEl, aboveEl, belowEl, dot, canvas, live,
  };
}
