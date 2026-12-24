import { useRef } from 'react';
import type { AttemptFrameHandler } from '../app/useSingAttempt';
import { useI18n } from '../../i18n';
import { guideCents, guidePosition, noteProgress, voiceLevel } from '../logic/attempt';
import { frequencyToMidi, type SingJudge } from '../logic/singing';
import { ANNOUNCE_MS, nextAnnouncement, NO_ANNOUNCEMENT, type Announcement } from '../../../shared/logic/announce';
import { tuneStatus } from '../logic/tuner';
import { setHoldRing } from './holdRing';

/** After how much silence the guide dot disappears. */
const DOT_HIDE_MS = 200;
/** Weight of the new reading in the smoothing of the guide dot. */
const DOT_SMOOTHING = 0.45;
/** The trail of the voice on the lane: how far back it goes, and where the dot is (percent of the width). */
const TRAIL_MS = 3000;
const TRAIL_X = 75;
/** The words under the lane change at most this often, so a voice on the edge of the band does not make them flicker. */
const STATUS_MS = 250;
/** Vibration when the voice enters the target band (ms); at most one every ANNOUNCE_MS. */
const IN_BAND_VIBRATION_MS = 30;

interface TrailPoint {
  time: number;
  /** Position in the lane (0-1). */
  pos: number;
}

interface Cue {
  announced: Announcement;
  inBand: boolean;
  buzzAt: number;
}

const NO_CUE: Readonly<Cue> = Object.freeze({ announced: NO_ANNOUNCEMENT, inBand: false, buzzAt: Number.NEGATIVE_INFINITY });

/**
 * The live meters of a sung attempt, written through refs on every frame and never through React
 * state: the record button's ring and the voice ring follow the volume, the hold ring how long the
 * current note has been held (`noteProgress`, pitch-neutral: not a hint), the guide dot the smoothed
 * pitch against the target, with its trail (`trailRef`, the `d` of a path 100 wide and high) and the words under the
 * lane (`statusRef`: `data-status` picks the arrow, the last child holds the text). With `guide` on, a polite live region (`liveRef`) says where the voice
 * is against the band (on a change, at most every ANNOUNCE_MS), with a short vibration when the
 * voice enters it.
 */
export function useVoiceMeters({ targetMidi, tolerance, guide, judge = 'class' }: { targetMidi: number; tolerance: number; guide: boolean; judge?: SingJudge }) {
  const { t } = useI18n();
  const ringRef = useRef<HTMLSpanElement>(null);
  const voiceRingRef = useRef<HTMLSpanElement>(null);
  const holdRingRef = useRef<SVGSVGElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const liveRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const trail = useRef<TrailPoint[]>([]);
  const statusAt = useRef(Number.NEGATIVE_INFINITY);
  const dotState = useRef<{ pos: number | null; lastVoice: number }>({ pos: null, lastVoice: 0 });
  const cue = useRef<Cue>(NO_CUE);

  function reset(): void {
    if (ringRef.current) ringRef.current.style.transform = '';
    if (voiceRingRef.current) voiceRingRef.current.style.transform = '';
    setHoldRing(holdRingRef.current, 0);
    if (dotRef.current) dotRef.current.style.opacity = '0';
    dotState.current = { pos: null, lastVoice: 0 };
    cue.current = NO_CUE;
    if (liveRef.current) liveRef.current.textContent = '';
    trail.current = [];
    trailRef.current?.setAttribute('d', '');
    statusAt.current = Number.NEGATIVE_INFINITY;
    writeStatus(null);
  }

  function writeStatus(status: 'flat' | 'in' | 'sharp' | null): void {
    const el = statusRef.current;
    if (!el) return;
    if (status === null) delete el.dataset.status;
    else el.dataset.status = status;
    if (el.lastElementChild) {
      el.lastElementChild.textContent = t(status === null ? 'sing.listening' : status === 'in' ? 'sing.inTune' : status === 'flat' ? 'sing.higher' : 'sing.lower');
    }
  }

  function drawTrail(time: number): void {
    const el = trailRef.current;
    if (!el) return;
    const points = trail.current;
    const { pos, lastVoice } = dotState.current;
    if (pos !== null && lastVoice === time) points.push({ time, pos });
    while (points[0] && time - points[0].time > TRAIL_MS) points.shift();
    let path = '';
    let previous = Number.NEGATIVE_INFINITY;
    for (const point of points) {
      const x = TRAIL_X * (1 - (time - point.time) / TRAIL_MS);
      // A silence breaks the line.
      path += `${point.time - previous > DOT_HIDE_MS ? 'M' : 'L'}${x.toFixed(1)} ${((1 - point.pos) * 100).toFixed(1)}`;
      previous = point.time;
    }
    el.setAttribute('d', path);
  }

  function moveDot(frequency: number | null, time: number): void {
    const el = dotRef.current;
    if (!el) return;
    const state = dotState.current;
    if (frequency === null) {
      if (state.pos !== null && time - state.lastVoice > DOT_HIDE_MS) {
        state.pos = null;
        el.style.opacity = '0';
      }
      return;
    }
    const target = guidePosition(frequencyToMidi(frequency), targetMidi, undefined, judge);
    state.pos = state.pos === null ? target : state.pos + DOT_SMOOTHING * (target - state.pos);
    state.lastVoice = time;
    el.style.top = `${(1 - state.pos) * 100}%`;
    el.style.opacity = '1';
  }

  /** The guide without sight, read from the smoothed dot so it says what the lane shows. */
  function describeVoice(time: number): void {
    const { pos, lastVoice } = dotState.current;
    if (pos === null || lastVoice !== time) return;
    const status = tuneStatus(guideCents(pos), tolerance);
    const inBand = status === 'in';
    if (statusRef.current && statusRef.current.dataset.status !== status && time - statusAt.current >= STATUS_MS) {
      statusAt.current = time;
      writeStatus(status);
    }
    const current = cue.current;
    let buzzAt = current.buzzAt;
    if (inBand && !current.inBand && time - buzzAt >= ANNOUNCE_MS) {
      buzzAt = time;
      navigator.vibrate?.(IN_BAND_VIBRATION_MS);
    }
    const label = t(inBand ? 'sing.inTune' : status === 'flat' ? 'sing.higher' : 'sing.lower');
    let announced = current.announced;
    const next = nextAnnouncement(announced, label, time);
    if (next && liveRef.current) {
      liveRef.current.textContent = ' ' + label;
      announced = next;
    }
    cue.current = { announced, inBand, buzzAt };
  }

  /** One frame of the attempt: rings, dot and (guided) the spoken position. */
  const update: AttemptFrameHandler = (pitch, time, level, samples) => {
    const volume = voiceLevel(level);
    if (ringRef.current) ringRef.current.style.transform = `scale(${1 + 0.25 * volume})`;
    if (voiceRingRef.current) voiceRingRef.current.style.transform = `scale(${1 + 0.6 * volume})`;
    // How long the note has been held, whatever its pitch: the ring gives nothing away.
    setHoldRing(holdRingRef.current, noteProgress(samples, time));
    moveDot(pitch ? pitch.frequency : null, time);
    drawTrail(time);
    if (guide) describeVoice(time);
  };

  return { ringRef, voiceRingRef, holdRingRef, dotRef, liveRef, trailRef, statusRef, update, reset };
}
