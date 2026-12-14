import { useEffect, useRef, useState } from 'react';
import { playInterval, playNote, playSequence, stopAll, type PlayOptions } from '../audio/engine';
import type { IntervalId } from '../logic/intervals';
import type { Question } from '../logic/question';
import { passingScale } from '../logic/scale';
import type { Settings } from '../logic/settings';

/**
 * What to play of a question: the whole interval, only the start note (to be sung), only the target
 * note (hint), the passing scale between the two (hint), or a post-answer comparison.
 */
export type PlayPart = 'interval' | 'reference' | 'target' | 'scale' | 'comparison';

export interface Playback {
  /** Something is playing (the play buttons show it). */
  playing: boolean;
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
}

/** The playback options of the settings: volume, note duration and timbre. */
export function playOptions(s: Pick<Settings, 'volume' | 'noteDuration' | 'timbre'>): PlayOptions {
  return { volume: s.volume, duration: s.noteDuration, timbre: s.timbre };
}

/** Playback of the questions, with `playing` kept up to date until each playback ends. */
export function usePlayback(): Playback {
  const [playing, setPlaying] = useState<boolean | IntervalId>(false);
  const [audioError, setAudioError] = useState(false);
  // Every playback gets a token: only the latest one may end `playing`.
  const playToken = useRef(0);
  const playTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    // The engine silences the audio in the background. Clear the playback indicators too.
    function onVisibility() {
      if (document.visibilityState === 'hidden') {
        playToken.current += 1;
        window.clearTimeout(playTimer.current);
        setPlaying(false);
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopAll();
      window.clearTimeout(playTimer.current);
    };
  }, []);

  function stop(): void {
    stopAll();
    playToken.current += 1;
    window.clearTimeout(playTimer.current);
    setPlaying(false);
  }

  /** Starts a playback and keeps `playing` true until it ends. */
  function start(begin: () => Promise<number>, comparison?: IntervalId): void {
    const token = ++playToken.current;
    window.clearTimeout(playTimer.current);
    setPlaying(comparison ?? true);
    begin().then(
      (seconds) => {
        if (token !== playToken.current) return;
        setAudioError(false);
        playTimer.current = window.setTimeout(() => {
          if (token === playToken.current) setPlaying(false);
        }, seconds * 1000);
      },
      () => {
        if (token !== playToken.current) return;
        setAudioError(true);
        setPlaying(false);
      },
    );
  }

  function play(question: Question, s: Settings, part: PlayPart = 'interval'): void {
    const options = playOptions(s);
    const long = { ...options, duration: s.noteDuration * 1.6 };
    start(() => {
      if (part === 'reference' || part === 'target') {
        stopAll();
        return playNote(part === 'reference' ? question.startMidi : question.endMidi, long);
      }
      if (part === 'scale') {
        const notes = passingScale(question.intervalId, question.startMidi, question.endMidi);
        return playSequence(notes, { ...options, duration: Math.max(0.3, s.noteDuration * 0.6) });
      }
      return playInterval(question.startMidi, question.endMidi, question.direction, options);
    }, part === 'comparison' ? question.intervalId : undefined);
  }

  function playOpening(question: Question, s: Settings): void {
    play(question, s, s.practice === 'sing' ? 'reference' : 'interval');
  }

  function playCompare(sungMidi: number, question: Question, s: Settings): void {
    start(() => playSequence([sungMidi, question.endMidi], playOptions(s)));
  }

  const comparing = typeof playing === 'string' ? playing : null;
  return { playing: playing !== false, comparing, audioError, stop, play, playOpening, playCompare };
}
