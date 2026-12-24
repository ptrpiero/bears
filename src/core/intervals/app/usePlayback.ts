import { useCallback, useEffect, useRef, useState } from 'react';
import { playInterval, playNote, playSchedule, playSequence, stopAll, type ScheduleResult } from '../../audio/engine';
import { audibleTimbre, intervalNotes, type PlacedNote } from '../../audio/envelope';
import { litPlan } from '../logic/playbackPlan';
import type { IntervalId } from '../logic/intervals';
import type { Question } from '../logic/question';
import { passingScale } from '../logic/scale';
import { playOptions, type Settings } from '../../settings/logic/settings';

/**
 * What to play of a question: the whole interval, only the start note (to be sung), only the target
 * note (hint), the passing scale between the two (hint), or a post-answer comparison.
 */
export type PlayPart = 'interval' | 'reference' | 'target' | 'scale' | 'comparison';

export interface Playback {
  /** Something is playing (the play buttons show it). */
  playing: boolean;
  lit: readonly number[];
  /** Only explicitly compared intervals light a button, never a new question. */
  comparing: IntervalId | null;
  /** The last playback failed (e.g. the audio context could not start). */
  audioError: boolean;
  /** Stops every sound and any pending end of playback. */
  stop: () => void;
  play: (question: Question, s: Settings, part?: PlayPart) => void;
  /** Plays what a new question of the practice starts with: the interval, or the start note in singing. */
  playOpening: (question: Question, s: Settings) => void;
  /** Plays the sung note and right after it the right one. */
  playCompare: (sungMidi: number, question: Question, s: Settings) => void;
  /** Plays two intervals one after the other, each lighting its own answer. */
  playPair: (pair: readonly [Question, Question], s: Settings) => void;
}

/** Silence between the two intervals of `playPair` (s). */
const PAIR_GAP_S = 0.5;

/** Playback of the questions, with `playing` kept up to date until each playback ends. */
export function usePlayback(): Playback {
  const [playing, setPlaying] = useState<boolean | IntervalId>(false);
  const [audioError, setAudioError] = useState(false);
  const [lit, setLit] = useState<readonly number[]>([]);
  const pending = useRef<number[]>([]);

  // Replacing the timer list invalidates even a pending AudioContext resume.
  const cancel = useCallback(() => {
    for (const timer of pending.current) window.clearTimeout(timer);
    pending.current = [];
    setLit([]);
  }, []);

  const stop = useCallback(() => {
    stopAll();
    cancel();
    setPlaying(false);
  }, [cancel]);

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === 'hidden') stop();
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [stop]);

  function start(schedule: Promise<ScheduleResult>, notes: PlacedNote[] = [], comparison?: IntervalId, then?: { id: IntervalId; at: number }): void {
    cancel();
    const timers = pending.current;
    setPlaying(comparison ?? true);
    schedule.then(
      ({ total, startsInMs }) => {
        if (timers !== pending.current) return;
        setAudioError(false);
        const end = Math.max(0, Math.ceil(total * 1000 + startsInMs));
        for (const step of litPlan(notes, startsInMs)) {
          if (step.atMs < end) timers.push(window.setTimeout(() => setLit(step.lit), step.atMs));
        }
        if (then) timers.push(window.setTimeout(() => setPlaying(then.id), Math.max(0, Math.ceil(startsInMs + then.at * 1000))));
        timers.push(window.setTimeout(() => {
          setLit([]);
          setPlaying(false);
        }, end));
      },
      () => {
        if (timers !== pending.current) return;
        setAudioError(true);
        setPlaying(false);
      },
    );
  }

  function play(question: Question, s: Settings, part: PlayPart = 'interval'): void {
    const options = playOptions(s);
    const { startMidi, endMidi, direction, intervalId } = question;
    const timbre = audibleTimbre(options.timbre, Math.min(startMidi, endMidi));
    const long = { ...options, timbre, duration: s.noteDuration * 1.6 };
    if (part === 'reference' || part === 'target') {
      const midi = part === 'reference' ? startMidi : endMidi;
      start(playNote(midi, long), part === 'reference' ? [{ midi, at: 0, duration: long.duration }] : []);
    } else if (part === 'scale') {
      const notes = passingScale(intervalId, startMidi, endMidi);
      if (notes) start(playSequence(notes, { ...options, timbre, duration: Math.max(0.3, s.noteDuration * 0.6) }));
    } else {
      start(
        playInterval(startMidi, endMidi, direction, options),
        intervalNotes(startMidi, endMidi, direction === 'harmonic', options.duration),
        part === 'comparison' ? intervalId : undefined,
      );
    }
  }

  function playOpening(question: Question, s: Settings): void {
    play(question, s, s.practice === 'sing' ? 'reference' : 'interval');
  }

  function playCompare(sungMidi: number, question: Question, s: Settings): void {
    start(playSequence([sungMidi, question.endMidi], playOptions(s)));
  }

  function playPair([first, second]: readonly [Question, Question], s: Settings): void {
    const options = playOptions(s);
    const notes = (q: Question) => intervalNotes(q.startMidi, q.endMidi, q.direction === 'harmonic', options.duration);
    const opening = notes(first);
    const at = Math.max(...opening.map((n) => n.at + n.duration)) + PAIR_GAP_S;
    const both = [...opening, ...notes(second).map((n) => ({ ...n, at: n.at + at }))];
    const timbre = audibleTimbre(options.timbre, Math.min(...both.map((n) => n.midi)));
    start(playSchedule(both, { ...options, timbre }), both, first.intervalId, { id: second.intervalId, at });
  }

  const comparing = typeof playing === 'string' ? playing : null;
  return { playing: playing !== false, lit, comparing, audioError, stop, play, playOpening, playCompare, playPair };
}
