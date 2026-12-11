import { DEGREE_SEMITONES, type DegreeId } from '../functional/logic/degrees';
import { NARROW_POSITIONS } from '../functional/logic/levels';
import type { FunctionalQuestion, FunctionalQuestionOptions, MelodyQuestion, MelodyQuestionOptions } from '../functional/logic/question';
import { CADENCE_GAP_S, cadenceTimeline, compareTimeline, droneTimeline, melodyTimeline, noteTimeline, resolutionTimeline, roundTimeline } from '../functional/logic/timeline';
import { timelineOptions, type PlaybackSettings } from '../functional/app/useFunctionalPlayback';

// Only types come from `functional/logic/question`: `setup.ts` wraps that module and imports this one.

/**
 * A functional question: `degree` in the key of `tonic` (default C4, MIDI 60), played at its first narrow position
 * unless `midi` is given, after the I–IV–V–I cadence (i–iv–V–i in minor) in position A unless said otherwise.
 */
export function fq(degree: DegreeId, options: Partial<Omit<FunctionalQuestion, 'degree' | 'kind'>> = {}): FunctionalQuestion {
  const { tonic = 60, mode = 'major', cadenceId = mode === 'minor' ? 'm-ivVi' : 'M-IVVI', position = 'A' } = options;
  const midi = options.midi ?? tonic + (NARROW_POSITIONS[degree]?.[0] ?? DEGREE_SEMITONES[degree]);
  return { mode, kind: 'degree', tonic, cadenceId, position, degree, midi };
}

/**
 * A melody question: `degrees` in order in the key of `tonic` (default C4), each at its first narrow position unless
 * `midis` gives the notes, after the I–IV–V–I cadence (i–iv–V–i in minor) in position A unless said otherwise.
 */
export function fm(
  degrees: readonly DegreeId[],
  options: Partial<Omit<MelodyQuestion, 'degree' | 'kind' | 'melody' | 'midi'>> & { midis?: readonly number[] } = {},
): MelodyQuestion {
  const { tonic = 60, mode = 'major', midis } = options;
  const melody = degrees.map((degree, i) => ({ degree, midi: midis?.[i] ?? fq(degree, { tonic, mode }).midi }));
  const last = melody[melody.length - 1];
  if (!last) throw new Error('A melody needs notes');
  return { ...fq(last.degree, { ...options, midi: last.midi }), kind: 'melody', melody };
}

/**
 * Queue of the next functional questions the app will ask: `generateFunctionalQuestion` (wrapped by `setup.ts`)
 * returns them in order, then falls back to the real generator; `generateMelodyQuestion` takes the next one only when it
 * is a melody (`fm`). Every call's options are kept (`lastCall()`, `melodyCalls`), so a test can check the level,
 * previous question and recent degrees the app passed.
 */
export const functionalQuestions = {
  queue: [] as FunctionalQuestion[],
  calls: [] as FunctionalQuestionOptions[],
  /** The options of every `generateMelodyQuestion` call. */
  melodyCalls: [] as MelodyQuestionOptions[],

  push(...items: FunctionalQuestion[]): void {
    functionalQuestions.queue.push(...items);
  },

  reset(): void {
    functionalQuestions.queue = [];
    functionalQuestions.calls = [];
    functionalQuestions.melodyCalls = [];
  },

  lastCall(): FunctionalQuestionOptions {
    const call = functionalQuestions.calls.at(-1);
    if (!call) throw new Error('generateFunctionalQuestion was never called');
    return call;
  },
};

export function wrapGenerateFunctionalQuestion(
  real: (options: FunctionalQuestionOptions) => FunctionalQuestion,
): (options: FunctionalQuestionOptions) => FunctionalQuestion {
  return (options) => {
    functionalQuestions.calls.push(options);
    return functionalQuestions.queue.shift() ?? real(options);
  };
}

/** The same for `generateMelodyQuestion`: the next queued question when it is a melody, else the real generator. */
export function wrapGenerateMelodyQuestion(real: (options: MelodyQuestionOptions) => MelodyQuestion): (options: MelodyQuestionOptions) => MelodyQuestion {
  return (options) => {
    functionalQuestions.melodyCalls.push(options);
    const next = functionalQuestions.queue[0];
    if (next?.kind === 'melody') {
      functionalQuestions.queue.shift();
      return next;
    }
    return real(options);
  };
}

/**
 * The notes the app hands `engine.playSchedule` for a round's start, its cadence, its note, its resolution, a degree compared after the answer and the sing exercise's tonic drone (the
 * path over the soft tonic triad, the same with any settings), with these settings.
 */
export const scheduledNotes = {
  round: (question: FunctionalQuestion, s: PlaybackSettings) => roundTimeline(question, timelineOptions(s)).notes,
  cadence: (question: FunctionalQuestion, s: PlaybackSettings) => cadenceTimeline(question, timelineOptions(s)).notes,
  note: (question: FunctionalQuestion, s: PlaybackSettings) => noteTimeline(question, timelineOptions(s)).notes,
  resolution: (question: FunctionalQuestion) => resolutionTimeline(question).notes,
  compare: (question: FunctionalQuestion, degree: DegreeId) => compareTimeline(question, degree).notes,
  /** A melody replayed after the answer, its keys lit. */
  melody: (question: FunctionalQuestion, s: PlaybackSettings) => melodyTimeline(question, timelineOptions(s)).notes,
  drone: (question: FunctionalQuestion) => droneTimeline(question).notes,
};

/** The `startsInMs` that puts a round's playback in the silence between its cadence and its note (the cadence has ended). */
export function startsInCadenceGapMs(question: FunctionalQuestion, s: PlaybackSettings): number {
  const segments = roundTimeline(question, timelineOptions(s)).segments;
  const cadenceEnd = segments.find((segment) => segment.part === 'cadence')?.to ?? 0;
  return -Math.round((cadenceEnd + CADENCE_GAP_S / 2) * 1000);
}
