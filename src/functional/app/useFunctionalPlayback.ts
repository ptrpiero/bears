import { useEffect, useRef, useState } from 'react';
import { playSchedule, stopAll } from '../../audio/engine';
import { cadenceTimbre, noteRelease } from '../../audio/envelope';
import type { Settings } from '../../logic/settings';
import type { FunctionalQuestion } from '../logic/question';
import {
  cadenceTimeline,
  highlightPlan,
  noteTimeline,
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
  /** The last playback failed (e.g. the audio context could not start). */
  audioError: boolean;
  /** Stops every sound and the pending highlight changes. */
  stop: () => void;
  /** Cadence, `CADENCE_GAP_S` of silence, then the note: a round's start. */
  playRound: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** The cadence alone. */
  playCadence: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
  /** The question note alone. */
  playNote: (question: FunctionalQuestion, s: PlaybackSettings) => Promise<boolean>;
}

/**
 * Playback of the functional rounds through `engine.playSchedule`, mirroring the token pattern of the interval
 * domain's `app/usePlayback.ts` (not imported: decision D18). Every playback interrupts the previous one (the engine
 * stops what is playing: no queue) and gets a token; only the latest one may change `sounding`.
 *
 * `sounding` follows the timeline's segments: once the engine has scheduled the notes, one `setTimeout` per change of
 * `highlightPlan(segments, startsInMs)` sets it (a few per playback, never per frame). Until then it shows the first
 * segment, so a tap shows its playing state at once. The play functions resolve to true once the engine has scheduled
 * the notes, false when it failed (`audioError`) or had nothing to play. Story #127 adds `playResolution` on the same
 * `play`, whose resolution segments carry the degree to light.
 */
export function useFunctionalPlayback(): FunctionalPlayback {
  const [sounding, setSounding] = useState<Sounding | null>(null);
  const [audioError, setAudioError] = useState(false);
  const playToken = useRef(0);
  const timers = useRef<number[]>([]);

  function clearTimers(): void {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }

  useEffect(
    () => () => {
      stopAll();
      for (const timer of timers.current) window.clearTimeout(timer);
    },
    [],
  );

  function stop(): void {
    stopAll();
    playToken.current += 1;
    clearTimers();
    setSounding(null);
  }

  function play({ notes, segments }: Timeline, s: PlaybackSettings): Promise<boolean> {
    const token = ++playToken.current;
    clearTimers();
    setSounding(highlightPlan(segments, 0)[0]?.sounding ?? null);
    return playSchedule(notes, { volume: s.volume, timbre: s.timbre }).then(
      ({ total, startsInMs }) => {
        setAudioError(false);
        const latest = token === playToken.current;
        if (total <= 0) {
          if (latest) setSounding(null);
          return false;
        }
        if (latest) {
          timers.current = highlightPlan(segments, startsInMs).map(({ atMs, sounding: next }) =>
            window.setTimeout(() => setSounding(next), atMs),
          );
        }
        return true;
      },
      () => {
        setAudioError(true);
        if (token === playToken.current) setSounding(null);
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
  };
}
