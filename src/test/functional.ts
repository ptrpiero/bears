import { emptyFunctionalData, recordSung, setChord, setCustom, setLevel, setMelody, setPractice, type FunctionalData } from '../features/functional/logic/data';
import type { SungResult } from '../features/functional/logic/sung';
import { degreeSymbol as symbolOf, type DegreeId } from '../core/music/logic/degrees';
import type { Position } from '../features/functional/logic/degrees';
import { recordRound } from '../features/functional/logic/record';
import type { Answer } from '../features/functional/logic/stats';
import { fc, fm, fq } from './functionalQuestions';
import { CADENCE_IDS, CADENCE_POSITIONS } from '../features/functional/logic/cadences';
import { TONIC_MAX, TONIC_MIN } from '../features/functional/logic/keys';
import type { FunctionalQuestion } from '../features/functional/logic/question';
import { cadenceTimeline } from '../features/functional/logic/timeline';
import { cadenceTimbre, noteRelease } from '../core/audio/envelope';
import type { Practice, Settings } from '../core/settings/logic/settings';

/** What a test seeds into the functional key: the chosen level and the answers given (oldest first). */
export interface FunctionalSeed {
  level?: number;
  answers?: readonly SeedAnswer[];
  /** `false`: store the answers without the adaptive field, as data saved before it existed. */
  adaptive?: false;
  /** `false`: store the answers without the round results, as data saved before they existed (review #09). */
  rounds?: false;
  /** The practice chosen on the Degrees page (default: none stored, i.e. `choose`). */
  practice?: Practice;
  /** Sung rounds (oldest first), recorded after the answers. */
  sung?: readonly SeedSung[];
  /** The melody level chosen on the Degrees page (default: none stored, i.e. single degrees). */
  melody?: number;
  /** The chord level chosen on the Degrees page (#143; default: none stored). */
  chord?: number;
  /** The custom degree set (#139), chosen as the level asked (default: none stored). */
  custom?: readonly DegreeId[];
}

/** A sung round of `degree` with its stars: major unless said otherwise, at the seed's level unless `level` is given, today unless `date` is given. */
export type SeedSung = Pick<SungResult, 'degree' | 'points'> & Partial<Pick<SungResult, 'mode'>> & { date?: Date; level?: number };

/** An answer to a degree (`position`: where its question note lay, for the wide register's mastery): major / degree unless said otherwise, at the seed's level unless `level` is given, today unless `date` is given (component tests fix `Date` at `TEST_NOW`). */
export type SeedAnswer = Pick<Answer, 'asked' | 'answered'> & Partial<Pick<Answer, 'mode' | 'kind'>> & { date?: Date; level?: number; position?: Position };

/** A right answer to `degree`. */
export function rightAnswer(degree: DegreeId, date?: Date): SeedAnswer {
  return { asked: degree, answered: degree, date };
}

/** A wrong answer: `answered` instead of `asked`. */
export function wrongAnswer(asked: DegreeId, answered: DegreeId, date?: Date): SeedAnswer {
  return { asked, answered, date };
}

/**
 * One answer recorded as a round of its own, through `recordRound`: a degree round (its question note in `position`, or at
 * its first narrow position), a one-note melody (kind `melody`) or a chord (kind `chord`, whose `level` is unused: it is
 * logged at its chord level). A shorthand for tests that need a given log of answers, not a way around the module.
 */
export function recordOneAnswer(data: FunctionalData, { mode, kind, asked, answered }: Answer, date: Date, level?: number, position?: Position): FunctionalData {
  const tonic = 60;
  const midi = position === undefined ? undefined : position === 'low' ? tonic - 1 : tonic + 12;
  const question = kind === 'chord' ? fc(asked, { mode }) : kind === 'melody' ? fm([asked], { mode, ...(midi !== undefined && { midis: [midi] }) }) : fq(asked, { mode, ...(midi !== undefined && { midi }) });
  return recordRound(data, { question, entries: [answered], level }, date).data;
}

/** Functional data built with the app's own functions (`recordRound`, `setLevel`), never hand-written JSON. */
export function functionalData({ level, answers = [], adaptive, rounds, practice, sung = [], melody, chord, custom }: FunctionalSeed = {}): FunctionalData {
  const chosen = practice === undefined ? emptyFunctionalData() : setPractice(emptyFunctionalData(), practice);
  const withMelody = melody === undefined ? chosen : setMelody(chosen, melody);
  const start = chord === undefined ? withMelody : setChord(withMelody, chord);
  const numbered = level === undefined ? start : setLevel(start, level);
  // After the level, which would switch the set off.
  const withLevel = custom === undefined ? numbered : setCustom(numbered, custom);
  const data = answers.reduce(
    (acc, { date = new Date(), mode = 'major', kind = 'degree', asked, answered, level: answerLevel = withLevel.level, position }) =>
      recordOneAnswer(acc, { mode, kind, asked, answered }, date, answerLevel, position),
    withLevel,
  );
  const withSung = sung.reduce(
    (acc, { date = new Date(), mode = 'major', degree, points, level: roundLevel = withLevel.level }) => recordSung(acc, { mode, degree, points }, date, roundLevel),
    data,
  );
  const rest = { ...withSung };
  if (adaptive === false) delete rest.adaptive;
  if (rounds === false) delete rest.rounds;
  return rest;
}

/**
 * How long the longest cadence the app can play lasts, in ms, release included, for the user's `timbre` and over every
 * cadence, voicing position and tonic: what an E2E test waits for a cadence's playing state to end, on top of the
 * engine's start-up (resuming the audio, output latency).
 */
export function longestCadenceMs(timbre: Settings['timbre']): number {
  // As `timelineOptions` of useFunctionalPlayback (not imported: it would pull the engine into Node).
  const played = cadenceTimbre(timbre);
  const options = { cadenceTimbre: played, release: (midi: number) => noteRelease(played, midi) };
  let longest = 0;
  for (const cadenceId of CADENCE_IDS) {
    for (const position of CADENCE_POSITIONS) {
      for (let tonic = TONIC_MIN; tonic <= TONIC_MAX; tonic++) {
        const question = { cadenceId, position, tonic } as Pick<FunctionalQuestion, 'cadenceId' | 'position' | 'tonic'> as FunctionalQuestion;
        longest = Math.max(longest, ...cadenceTimeline(question, options).segments.map((s) => s.to));
      }
    }
  }
  return longest * 1000;
}

// What tests outside src/features/functional/ read of the domain (ESLint lets only App.tsx and src/test/ import it).
export { COMPARE_GUARD_MS, MELODY_REPEAT_GUARD_MS } from '../features/functional/app/useFunctionalTraining';
export { FUNCTIONAL_KEY, loadFunctional } from '../features/functional/storage';
export { listeningRange, NARROW_RANGE, WIDE_RANGE } from '../features/functional/logic/question';
export { CHORD_LEVELS, chordLevelHint, customSpec, FUNCTIONAL_LEVELS, MELODY_LEVELS } from '../features/functional/logic/levels';
export { CHORD_PATHS, chordQuality, chordSymbol, romanNumeral } from '../features/functional/logic/chords';
export { SING_MASTERY_ROUNDS, SING_MASTERY_SHARE } from '../features/functional/logic/sing';
export { isDiatonic, type DegreeId, type Mode } from '../core/music/logic/degrees';
export { MIN_CUSTOM_DEGREES } from '../features/functional/logic/degrees';
export { voiceCadence } from '../features/functional/logic/cadences';
export { RESOLUTION_TRIAD_OFFSETS } from '../features/functional/logic/timeline';
export { resolutionDegrees } from '../features/functional/logic/resolution';
export { LEVEL_DOWN_MIN_WRONG, LEVEL_DOWN_WINDOW, MASTERY_MIN_ANSWERS, MASTERY_MIN_PER_POSITION, MASTERY_MIN_RIGHT, MASTERY_WINDOW } from '../features/functional/logic/mastery';
export { ALPHA as ADAPTIVE_ALPHA, CONFUSION_LAST, degreeKey as adaptiveKey, PRIOR as ADAPTIVE_PRIOR, scoreOf as adaptiveScoreOf } from '../features/functional/logic/adaptive';
export { MAX_DEGREE_REPEATS } from '../features/functional/logic/question';

/** How a degree is written on screen (`b3` is `♭3`), for any id string a test holds. */
export function degreeSymbol(degree: string): string {
  return symbolOf(degree as DegreeId);
}
export { degreeFunction } from '../core/music/logic/notation';
