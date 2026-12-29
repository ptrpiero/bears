import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { unlockAudio } from '../../../core/audio/engine';
import { isIntroRound } from '../../../shared/logic/intro';
import type { Settings } from '../../../core/settings/logic/settings';
import { adaptiveOf } from '../logic/data';
import { isCorrect } from '../logic/evaluate';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { afterQuestion, degreeProbabilities, dueDegrees, EMPTY_QUEUE, scheduleConfusion, type ConfusionQueue } from '../logic/adaptive';
import { activeCustomSpec, CHORD_LEVELS, isChordLevel, isMelodyLevel, playableLevel, specOf, type ChordLevel, type FunctionalLevel, type LevelRef, type MelodyLevel } from '../logic/levels';
import { levelDownFor, levelUpFor, pickFunctionalSuggestion, type FunctionalSuggestion } from '../logic/mastery';
import { generateChordQuestion, generateFunctionalQuestion, generateMelodyQuestion, listeningRange, MAX_DEGREE_REPEATS, retryQuestion, type FunctionalQuestion } from '../logic/question';
import { dayResults } from '../logic/stats';
import type { Sounding, TimelinePart } from '../logic/timeline';
import { functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE, isAnswered, type FunctionalRound } from './round';
import { useFunctionalPlayback } from './useFunctionalPlayback';
import type { FunctionalStore } from './useFunctionalStore';

/** Right answers out of the answers of the running exercise, in memory only. */
export interface FunctionalSessionTotals {
  answered: number;
  correct: number;
}

/**
 * After the answer, taps on a key are ignored for this long (ms): a double tap on one key must not answer and then
 * compare, which would cut the auto-played resolution and, after a wrong answer, play the chosen degree's path
 * (decision D10: only the correct path plays by itself). Timed with `performance.now()`.
 */
export const COMPARE_GUARD_MS = 600;

/**
 * In a melody round, a second tap on the same key within this long (ms) of the first is ignored: a bounce or a double
 * tap must not enter the note twice. A deliberate repeat (`1 → 1'` at M3) waits a moment longer. Timed with `performance.now()`.
 */
export const MELODY_REPEAT_GUARD_MS = 300;

const EMPTY_TOTALS: FunctionalSessionTotals = { answered: 0, correct: 0 };

export interface FunctionalTraining {
  /** The running round, or null when no functional exercise is running. */
  round: FunctionalRound | null;
  /** The level the exercise asks (the store's, `playableLevel`); with `custom`, the last numbered one, not asked. */
  level: FunctionalLevel;
  /** Whether the degrees asked are the custom set (#139, D33) rather than the level's. */
  custom: boolean;
  /** The melody level of the next rounds (the store's), or null: single degrees. */
  melodyLevel: MelodyLevel | null;
  /** The chord level of the next rounds (the store's), or null: degrees or melodies. */
  chordLevel: ChordLevel | null;
  /** The level's degrees (the chord level's roots): the keys of the degree row. */
  degrees: readonly DegreeId[];
  totals: FunctionalSessionTotals;
  /** The part sounding now (the Cadence and Note buttons' playing state). */
  playing: TimelinePart | null;
  /** What is sounding now: on a resolution or compare step, its degree lights the matching key. */
  sounding: Sounding | null;
  audioError: boolean;
  /** The level change on offer once the round is answered: the lower level after repeated errors, else the next one when mastered, else null. */
  suggestion: FunctionalSuggestion | null;
  /** Starts an exercise (inside the Start tap: it unlocks the audio). */
  start: () => void;
  /** A new round in a new key; also Skip, since an unanswered round records nothing. */
  next: () => void;
  /** The first answer of the round: recorded once, with today's day key. In a melody round, the next note's degree; the melody is recorded once complete. */
  answer: (degree: DegreeId) => void;
  /** Takes back the last degree entered in an unanswered melody round. */
  undo: () => void;
  /** Hands in a full melody (the Check button of the `melodyCheck` setting). */
  check: () => void;
  /** After a melody: plays the step that reaches its note `index` (from the first, the step that leaves it), with its keys lit. */
  step: (index: number) => void;
  /** One of the first rounds: the exercise adds a line of help. */
  intro: boolean;
  /** Replays the cadence. */
  cadence: () => void;
  /** Replays the note (a melody: its notes), after the cadence when it has not sounded yet in this round. */
  note: () => void;
  /** Plays a degree tapped after the answer (compare): its note nearest the question note and its path home; changes nothing else. Ignored for `COMPARE_GUARD_MS` after the answer. */
  compare: (degree: DegreeId) => void;
  /** Plays the question from the start: the cadence, then the note. */
  replay: () => void;
  /** After a miss on a single degree: the degree chosen, then the one asked. */
  comparePair: () => void;
  /** After a miss on a single degree: an unscored round on one of the two, in the same key. */
  retry: () => void;
  /** Plays the round's resolution again (after the answer only); a melody round replays the melody with its keys lit. */
  resolution: () => void;
  /** Accepts the suggestion: chooses its level and starts a new round there. */
  acceptSuggestion: () => void;
  /** "Stay here": hides that offer (its kind, for this level) until the page is reloaded. */
  dismissSuggestion: () => void;
  /** Leaves the exercise: stops the audio and records nothing for the round in progress. */
  home: () => void;
  /** Whether an exercise of this session left a question to replay from outside it (the Piano page's chip). */
  hasLast: boolean;
  /** Replays the last question asked in this session (cadence, then note) in the user's settings; no-op without one. */
  replayLast: () => void;
  /** Stops a replay of `replayLast` still in flight (even in the silence between its cadence and its note); no-op otherwise. */
  stopReplay: () => void;
}

/**
 * The functional (Degrees) exercise: composes the round reducer (`round.ts`), the playback (`useFunctionalPlayback`)
 * and the session totals, and records answers in the functional store. `App` renders `FunctionalExercise` while
 * `round` is not null.
 *
 * - Start and Next generate a question (`generateFunctionalQuestion`, `listeningRange`, the previous round's question,
 *   the degrees asked lately: the store's recent log at the start, then every round asked, skipped ones included) and,
 *   with `autoPlay` on, play the cadence, a gap and the note. With it off nothing plays until Cadence or Note.
 * - The degree of a question follows the adaptive selection (`adaptive.ts`, over the store's `adaptive` data or the recent
 *   log): weak and confused degrees come up more often within the level, and after a wrong answer the degree answered and
 *   then the one asked are brought back within a few rounds (`ConfusionQueue`, in memory, empty at Start and when the statistics reset empties the log; a due entry is consumed by the question that asks it, skipped or answered).
 * - Replays (`cadence`, `note`) interrupt what is playing and change nothing in the score, the statistics, the totals
 *   or the recent log. The first Note of a round plays the cadence first until the engine has scheduled it, and
 *   again after a stop cut it short (the app in the background, an answer).
 * - `answer` takes the round's first answer only, stops what is playing and hands the finished round (its question, the
 *   degree entered, the logged level) to `store.recordRound`, which decides what is written (`record.ts`: the answer, its
 *   position, the round's one result) and returns whether it was right, which the session totals count. Then, right or wrong, with `autoPlay` on, the question
 *   note goes home: its resolution path over the soft tonic triad (decision D10; after a wrong answer only the
 *   correct path, never the chosen degree's). With it off nothing plays by itself; `resolution` replays it at any
 *   time after the answer, interrupted like every playback by Cadence, Note, Next, Home, accepting the suggestion
 *   or the app going to the background.
 * - The level suggestion (`mastery.ts`, over the store's recent log) shows once the round is answered: the lower
 *   level after repeated errors at this level (never at level 1), else the next level once mastered (never at the last
 *   level). "Stay here" keeps the declined offers (kind and level) in memory (until reload). Accepting sets the level
 *   and starts a new round at it.
 * - `compare` (decision D8): after the answer the keys stay enabled; a tap plays that degree (the register nearest the
 *   question note) and its path home, interrupting any playback like the others, and records nothing: no statistics,
 *   totals, recent log, adaptive data or confusion schedule. Taps within `COMPARE_GUARD_MS` of the answer (a double
 *   tap) are ignored.
 *
 * - After a miss on a single degree (#293): `comparePair` plays the degree chosen and then the one asked, their keys lit,
 *   and `retry` opens a round on one of the two in the same key (`retryQuestion`). A retry never reaches the store, the
 *   totals, the confusion schedule or the repeat rule and offers no level; it can be retried in turn. Next then draws
 *   as usual, from another key.
 * - Melodies (#142, decision D23): with a melody level chosen (`store.melody`), every round is a `MelodyQuestion`
 *   (`generateMelodyQuestion` at the level's degrees and mode, weighted by the same adaptive probabilities; the
 *   confusion schedule and the degree-repeat rule are for single degrees only). `answer` enters the next note's degree
 *   (`entries`, mirrored in a ref so that two answers in one render complete the melody once), `undo` takes the last one
 *   back, and a repeat of the same key within `MELODY_REPEAT_GUARD_MS` is ignored (a bounce or double tap); nothing stops or is recorded until the last note is entered (with
 *   the `melodyCheck` setting, until `check`: the full strip can still be edited). Then
 *   what plays stops, the round goes to `store.recordRound` once (one answer per note, `record.ts`), the session totals
 *   count the melody once (right only when every note is, as the store's verdict says), and with
 *   `autoPlay` on the melody plays again with its keys lit (`playMelody`; `resolution` replays it). Compare works as
 *   after a single degree, around the last note. No level suggestion is shown in a melody round: the mastery rules
 *   read single degrees only.
 * - A custom set (#139, decision D33): while `store.custom` is active the rounds ask its degrees (`customSpec`: the mode and
 *   register derived from them), answers are logged without a level, and no level suggestion is shown (mastery reads
 *   numbered levels). Melodies run on it too; a chord level wins over it.
 * - Chords (#143, decisions D25, D29, D30): with a chord level chosen (`store.chord`, which wins over the level and the
 *   melodies), every round is a `ChordQuestion` (`generateChordQuestion`, uniform among the chord level's roots, at most
 *   `MAX_DEGREE_REPEATS` in a row, from the chords asked in this exercise) and the keys are its roots. Cadence, Chord (the
 *   Note button) and the answer work as for a degree; the round is recorded as kind `chord` in the history only (D30, `record.ts`),
 *   without adaptive data or a confusion schedule, and with `autoPlay` on the chord's continuation plays (`playResolution`; compare plays the chord
 *   tapped and its continuation). No level suggestion in a chord round.
 *
 * The last question asked stays in memory after Home (`hasLast`, `replayLast`): the Piano page's chip replays it
 * through the same playback, without recording anything. A replay is not an exercise: `round` stays null.
 *
 * `settings` and `store` are read at each call, so a change made during the exercise applies to the next playback.
 */
export function useFunctionalTraining({
  settings,
  store,
}: {
  settings: Settings;
  store: Pick<FunctionalStore, 'level' | 'melody' | 'chord' | 'custom' | 'data' | 'recordRound' | 'setLevel'>;
}): FunctionalTraining {
  const [{ round }, dispatch] = useReducer(functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE);
  const [totals, setTotals] = useState<FunctionalSessionTotals>(EMPTY_TOTALS);
  const onCadenceCut = useCallback(() => dispatch({ type: 'cadenceCut' }), []);
  const playback = useFunctionalPlayback({ onCadenceCut });
  /** Degrees asked lately, oldest first: the generator asks none more than `MAX_DEGREE_REPEATS` times in a row. */
  const recent = useRef<DegreeId[]>([]);
  // Offers the user declined in this session, per kind and level (in memory only: reset by a reload).
  const [declined, setDeclined] = useState<ReadonlySet<string>>(() => new Set());
  /** The confusion schedule of the running exercise (`adaptive.ts`): in memory, empty at each Start. */
  const queue = useRef<ConfusionQueue>(EMPTY_QUEUE);
  /** A replay from outside the exercise was started and not stopped since (its note may still be to come). */
  const replaying = useRef(false);
  /** When the round was answered (`performance.now()`), for `COMPARE_GUARD_MS`. */
  const answeredAt = useRef(-Infinity);
  const [last, setLast] = useState<FunctionalQuestion | null>(null);
  /**
   * The melody entries of the running round, kept in step with the reducer's `entries` but updated synchronously, so two
   * answers in the same render (before the reducer's state reaches this closure) still complete the melody exactly once.
   */
  const melodyEntries = useRef<DegreeId[]>([]);
  /** The id of the round whose melody was handed in: two taps in one render submit it once. */
  const submitted = useRef(-1);
  /** The latest melody entry and when it was made, for `MELODY_REPEAT_GUARD_MS`. */
  const lastEntry = useRef<{ degree: DegreeId; at: number } | null>(null);
  const level = playableLevel(store.level);
  // The custom set (#139, D33) is the level asked while it is active: its spec stands for the level, and its answers are
  // logged without one (no stint, no offer: the mastery rules read numbered levels).
  const customLevel = activeCustomSpec(store.custom);
  const levelRef: LevelRef = customLevel ?? level;
  const levelDegrees = specOf(levelRef).degrees;
  const loggedLevel = customLevel ? undefined : level;
  const chordLevel = isChordLevel(store.chord) ? store.chord : null;
  const melodyLevel = chordLevel === null && isMelodyLevel(store.melody) ? store.melody : null;
  // The statistics reset (reachable during the exercise) empties the recent log: the planned confusions go with it.
  const logged = store.data.recent.length;
  useEffect(() => {
    if (logged === 0) queue.current = EMPTY_QUEUE;
  }, [logged]);
  // Both offers wait for the answered round; "Stay here" hides only the offer declined; the lower level wins (`pickFunctionalSuggestion`).
  // A melody or chord round offers nothing: the mastery rules read single degrees.
  const answered = round !== null && isAnswered(round);
  const given = Object.values(dayResults(store.data.history, store.data.rounds)).reduce((sum, day) => sum + day.total, 0);
  const intro = isIntroRound(given, answered && !round.retry);
  const offers = customLevel === null && (round === null || (round.question.kind === 'degree' && !round.retry));
  const lower = offers && answered && !declined.has(`down${level}`) ? levelDownFor(store.data.recent, level) : null;
  const up = !offers || declined.has(`up${level}`) ? null : levelUpFor(store.data.recent, level);
  const suggestion = pickFunctionalSuggestion(lower, up, answered);

  function newQuestion(previous: FunctionalQuestion | null, atLevel: LevelRef = levelRef): FunctionalQuestion {
    const { mode, degrees, register } = specOf(atLevel);
    const now = new Date();
    const adaptive = adaptiveOf(store.data, now);
    const weigh = (offered: readonly DegreeId[]) => degreeProbabilities(adaptive, mode, offered, now);
    if (melodyLevel !== null) return generateMelodyQuestion({ level: atLevel, melodyLevel, previous, rng: Math.random, selection: { weigh } });
    let question: FunctionalQuestion;
    if (chordLevel !== null) {
      question = generateChordQuestion({ chordLevel, previous, recent: recent.current, rng: Math.random });
    } else {
      const selection = { weigh, forced: dueDegrees(queue.current, mode, degrees) };
      question = generateFunctionalQuestion({ level: atLevel, previous, recent: recent.current, range: listeningRange(register), rng: Math.random, selection });
      queue.current = afterQuestion(queue.current, question.mode, question.degree);
    }
    recent.current = [...recent.current, question.degree].slice(-MAX_DEGREE_REPEATS);
    return question;
  }

  /** Plays the cadence (then the note when `withNote`) and marks it heard once the engine has scheduled it. */
  function playWithCadence(question: FunctionalQuestion, withNote: boolean): void {
    const played = withNote ? playback.playRound(question, settings) : playback.playCadence(question, settings);
    void played.then((ok) => {
      if (ok) dispatch({ type: 'cadenceHeard', question });
    });
  }

  function begin(question: FunctionalQuestion, retry = false): void {
    dispatch({ type: 'new', question, retry });
    melodyEntries.current = [];
    lastEntry.current = null;
    setLast(question);
    replaying.current = false;
    if (settings.autoPlay) playWithCadence(question, true);
    else playback.stop();
  }

  function start(): void {
    void unlockAudio();
    // The repeat rule starts from the logged degrees; chords are not logged (D30), so a chord exercise starts empty.
    recent.current = chordLevel !== null ? [] : store.data.recent.map((entry) => entry.asked).slice(-MAX_DEGREE_REPEATS);
    setTotals(EMPTY_TOTALS);
    queue.current = EMPTY_QUEUE;
    // Clears what an earlier replay (from the Piano page) left, such as its audio error.
    playback.stop();
    begin(newQuestion(null));
  }

  function next(): void {
    // Next takes the place of Check: the second tap of a double tap must not skip the answer.
    if (settings.melodyCheck && round && submitted.current === round.id && performance.now() - answeredAt.current < COMPARE_GUARD_MS) return;
    begin(newQuestion(round?.question ?? null));
  }

  function answer(degree: DegreeId): void {
    if (!round || isAnswered(round)) return;
    const { question } = round;
    if (question.kind === 'melody') {
      const now = performance.now();
      if (melodyEntries.current.length >= question.melody.length) return;
      if (lastEntry.current?.degree === degree && now - lastEntry.current.at < MELODY_REPEAT_GUARD_MS) return;
      lastEntry.current = { degree, at: now };
      const entries = [...melodyEntries.current, degree];
      melodyEntries.current = entries;
      dispatch({ type: 'answer', answer: degree, hold: settings.melodyCheck });
      if (entries.length === question.melody.length && !settings.melodyCheck) submitMelody(round.id, question);
      return;
    }
    // What plays stops at the answer (designer §6.2): a cadence cut here plays again before the next Note.
    playback.stop();
    answeredAt.current = performance.now();
    dispatch({ type: 'answer', answer: degree });
    if (round.retry) {
      if (settings.autoPlay) void playback.playResolution(question, settings);
      return;
    }
    const right = store.recordRound({ question, entries: [degree], level: loggedLevel }, new Date());
    // A chord has no confusion schedule: it is not degree learning.
    if (question.kind !== 'chord') queue.current = scheduleConfusion(queue.current, { mode: question.mode, asked: question.degree, answered: degree }, Math.random);
    setTotals((prev) => ({ answered: prev.answered + 1, correct: prev.correct + (right ? 1 : 0) }));
    if (settings.autoPlay) void playback.playResolution(question, settings);
  }

  /** One submission, one attempt. */
  function submitMelody(id: number, question: FunctionalQuestion): void {
    if (submitted.current === id) return;
    submitted.current = id;
    playback.stop();
    answeredAt.current = performance.now();
    const right = store.recordRound({ question, entries: melodyEntries.current, level: loggedLevel }, new Date());
    setTotals((prev) => ({ answered: prev.answered + 1, correct: prev.correct + (right ? 1 : 0) }));
    if (settings.autoPlay) void playback.playMelody(question, settings);
  }

  function check(): void {
    if (round?.question.kind !== 'melody' || melodyEntries.current.length < round.question.melody.length) return;
    dispatch({ type: 'submit' });
    submitMelody(round.id, round.question);
  }

  function step(index: number): void {
    if (round?.question.kind !== 'melody' || !isAnswered(round)) return;
    const from = Math.max(0, index - 1);
    void playback.playMelody({ ...round.question, melody: round.question.melody.slice(from, from + 2) }, settings);
  }

  function undo(): void {
    if (!round || round.question.kind !== 'melody' || submitted.current === round.id) return;
    melodyEntries.current = melodyEntries.current.slice(0, -1);
    lastEntry.current = null;
    dispatch({ type: 'undo' });
  }

  function resolution(): void {
    if (!round || !isAnswered(round)) return;
    void (round.question.kind === 'melody' ? playback.playMelody : playback.playResolution)(round.question, settings);
  }

  /** The degree chosen, when the round is a missed single degree: what Compare and Try again are about. */
  const missed = round?.question.kind === 'degree' && round.answer !== null && !isCorrect(round.question, round.answer) ? round.answer : null;

  function comparePair(): void {
    if (round && missed) void playback.playPair(round.question, missed, settings);
  }

  function retry(): void {
    if (round && missed) begin(retryQuestion(round.question, missed, Math.random), true);
  }

  function replay(): void {
    if (round) playWithCadence(round.question, true);
  }

  function compare(degree: DegreeId): void {
    if (round && isAnswered(round) && performance.now() - answeredAt.current >= COMPARE_GUARD_MS) void playback.playCompare(round.question, degree, settings);
  }

  function acceptSuggestion(): void {
    if (!suggestion) return;
    store.setLevel(suggestion.level);
    begin(newQuestion(round?.question ?? null, playableLevel(suggestion.level)));
  }

  function dismissSuggestion(): void {
    if (suggestion) setDeclined((prev) => new Set(prev).add(`${suggestion.kind}${level}`));
  }

  function cadence(): void {
    if (round) playWithCadence(round.question, false);
  }

  function note(): void {
    if (!round) return;
    if (round.cadenceHeard) void playback.playNote(round.question, settings);
    else playWithCadence(round.question, true);
  }

  function replayLast(): void {
    if (!last) return;
    void unlockAudio();
    replaying.current = true;
    void playback.playRound(last, settings);
  }

  function stopReplay(): void {
    if (!replaying.current) return;
    replaying.current = false;
    playback.stop();
  }

  function home(): void {
    playback.stop();
    dispatch({ type: 'home' });
  }

  return {
    round,
    level,
    custom: customLevel !== null,
    melodyLevel,
    chordLevel,
    degrees: chordLevel !== null ? CHORD_LEVELS[chordLevel].roots : levelDegrees,
    totals,
    playing: playback.playing,
    sounding: playback.sounding,
    audioError: playback.audioError,
    suggestion,
    start,
    next,
    answer,
    undo,
    check,
    step,
    intro,
    cadence,
    note,
    resolution,
    replay,
    comparePair,
    retry,
    compare,
    acceptSuggestion,
    dismissSuggestion,
    home,
    hasLast: last !== null,
    replayLast,
    stopReplay,
  };
}
