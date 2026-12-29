import { useCallback, useEffect, useRef, useState } from 'react';
import { playSchedule, stopAll } from '../../../core/audio/engine';
import { cadenceTimbre, noteRelease } from '../../../core/audio/envelope';
import type { Settings } from '../../../core/settings/logic/settings';
import type { DegreeId } from '../../../core/music/logic/degrees';
import type { FunctionalQuestion } from '../logic/question';
import {
  cadenceTimeline,
  compareTimeline,
  droneTimeline,
  highlightPlan,
  melodyTimeline,
  noteTimeline,
  pairTimeline,
  resolutionTimeline,
  roundTimeline,
  type Sounding,
  type Timeline,
  type TimelineOptions,
  type TimelinePart,
} from '../logic/timeline';

/** The settings a functional playback reads. */
export type PlaybackSettings = Pick<Settings, 'volume' | 'timbre' | 'noteDuration'>;

/**
 * The timeline options of the settings: the question note lasts the user's `noteDuration` (decision D16); the cadence
 * plays in `cadenceTimbre(timbre)` (D15), with the release of that timbre, so its chords hand over cleanly.
 */
export function timelineOptions(s: PlaybackSettings): TimelineOptions {
  const timbre = cadenceTimbre(s.timbre);
  return { noteDuration: s.noteDuration, cadenceTimbre: timbre, release: (midi) => noteRelease(timbre, midi) };
}

export interface FunctionalPlayback {
  /** What is sounding now (the part and, on a resolution step, its degree), or null. */
  sounding: Sounding | null;
  /** The part sounding now, for the Cadence and Note buttons' playing state. */
  playing: TimelinePart | null;
  /** The latest playback failed (e.g. the audio context could not start); cleared by `stop` and the next success. */
  audioError: boolean;
  /** Stops every sound and the pending highlight changes (also when the app goes to the background). */
  stop: () => void;
  /** Cadence, `CADENCE_GAP_S` of silence, then the note: a round's start. */
  playRound: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** The cadence alone. */
  playCadence: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** The question note alone (a melody: its notes in order). */
  playNote: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** A melody after the answer: its notes again, `sounding.degree` lighting each note's key. */
  playMelody: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** The question note's resolution path over the soft tonic triad; `sounding.degree` follows its steps. */
  playResolution: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** A degree tapped after the answer: its note nearest the question note, then its path home; `sounding.degree` follows its steps. */
  playCompare: (question: FunctionalQuestion, degree: DegreeId, s: PlaybackSettings) => Promise<boolean>;
  /** After a miss: the degree chosen, then the one asked; `sounding.degree` lights each key. */
  playPair: (question: FunctionalQuestion, chosen: DegreeId, s: PlaybackSettings) => Promise<boolean>;
  /** The sing exercise's tonic drone (a hint): the tonic nearest the question note, held; `sounding.degree` is 1. */
  playDrone: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
}

/**
 * Playback of the functional rounds through `engine.playSchedule`, mirroring the token pattern of the interval
 * domain's `core/intervals/app/usePlayback.ts` (not imported: decision D18). Every playback interrupts the previous one (the engine
 * stops what is playing: no queue) and gets a token; only the latest one may change `sounding` and `audioError`.
 *
 * `sounding` follows the timeline's segments: once the engine has scheduled the notes, one `setTimeout` per change of
 * `highlightPlan(segments, startsInMs)` sets it (a few per playback, never per frame). Until then it shows the first
 * segment's part without its degree, so a tap shows its playing state at once but no key lights before its note
 * reaches the speaker (`startsInMs`: the engine's lead and resume plus the output latency). The play functions
 * resolve to true once the engine has scheduled the notes of the latest playback, false when it failed
 * (`audioError`), had nothing to play or was superseded.
 *
 * `stop` (Home, an answer, the app going to the background) calls `onCadenceCut` when it cuts a cadence before its
 * segment has ended, so the round can play the cadence again before the note. A newer playback is not a cut: the
 * user chose it. `playResolution` and `playCompare` go through the same `play`: its segments carry the degree of each step, so
 * `sounding.degree` lights the key of the note sounding (the round's segments never carry one: no key lights before
 * the answer); so does `playMelody` (a melody's notes after the answer, #142). The path plays in the user's timbre; the engine's `startsInMs` includes the output latency.
 */
export function useFunctionalPlayback({ onCadenceCut }: { onCadenceCut?: () => void } = {}): FunctionalPlayback {
  const [sounding, setSounding] = useState<Sounding | null>(null);
  const [audioError, setAudioError] = useState(false);
  const playToken = useRef(0);
  const timers = useRef<number[]>([]);
  /** A scheduled cadence has not reached the end of its segment yet. */
  const cadencePending = useRef(false);
  const cadenceCut = useRef(onCadenceCut);

  useEffect(() => {
    cadenceCut.current = onCadenceCut;
  }, [onCadenceCut]);

  /** Bumps the token and drops the pending timers: no older playback may change the state any more. */
  const supersede = useCallback((): number => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
    cadencePending.current = false;
    return ++playToken.current;
  }, []);

  const stop = useCallback((): void => {
    const cut = cadencePending.current;
    stopAll();
    supersede();
    setSounding(null);
    setAudioError(false);
    if (cut) cadenceCut.current?.();
  }, [supersede]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopAll();
      supersede();
    };
  }, [stop, supersede]);

  function play({ notes, segments }: Timeline, s: PlaybackSettings): Promise<boolean> {
    const token = supersede();
    // The part shows at once (the button's playing state); a degree lights only with the first timer, once its note
    // reaches the speaker.
    const first = highlightPlan(segments, 0)[0]?.sounding;
    setSounding(first ? { part: first.part } : null);
    return playSchedule(notes, { volume: s.volume, timbre: s.timbre }).then(
      ({ total, startsInMs }) => {
        if (token !== playToken.current) return false;
        setAudioError(false);
        if (total <= 0) {
          setSounding(null);
          return false;
        }
        timers.current = highlightPlan(segments, startsInMs).map(({ atMs, sounding: next }) =>
          window.setTimeout(() => setSounding(next), atMs),
        );
        const cadence = segments.find((segment) => segment.part === 'cadence');
        if (cadence) {
          cadencePending.current = true;
          timers.current.push(
            window.setTimeout(() => {
              cadencePending.current = false;
            }, startsInMs + cadence.to * 1000),
          );
        }
        return true;
      },
      () => {
        if (token !== playToken.current) return false;
        setAudioError(true);
        setSounding(null);
        return false;
      },
    );
  }

  return {
    sounding,
    playing: sounding?.part ?? null,
    audioError,
    stop,
    playRound: (question, s) => play(roundTimeline(question, timelineOptions(s)), s),
    playCadence: (question, s) => play(cadenceTimeline(question, timelineOptions(s)), s),
    playNote: (question, s) => play(noteTimeline(question, timelineOptions(s)), s),
    playMelody: (question, s) => play(melodyTimeline(question, timelineOptions(s)), s),
    playResolution: (question, s) => play(resolutionTimeline(question, timelineOptions(s)), s),
    playCompare: (question, degree, s) => play(compareTimeline(question, degree, timelineOptions(s)), s),
    playPair: (question, chosen, s) => play(pairTimeline(question, chosen, timelineOptions(s)), s),
    playDrone: (question, s) => play(droneTimeline(question), s),
  };
}
