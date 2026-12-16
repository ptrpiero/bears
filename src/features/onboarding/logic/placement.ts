/** The optional onboarding test places the two practices independently and has no history. */
import { getInterval, type IntervalId } from '../../../core/intervals/logic/intervals';
import { intervalsForLevel, type LevelNumber } from '../../../core/intervals/logic/levels';
import { generateQuestion, type Question, type Rng } from '../../../core/intervals/logic/question';
import type { SingJudge } from '../../../core/singing/logic/singing';
import type { NoteRange } from '../../../core/music/logic/voices';

export const PLACEMENT_PAUSE_MS = 700;

const STEPS = [1, 2, 3, 4, 4] as const;

export interface EarQuestion {
  question: Question;
  answers: readonly IntervalId[];
}

export interface VoiceQuestion {
  question: Question;
  judge: SingJudge;
  tolerance: number;
}

export function earPlacement(rng: Rng): EarQuestion[] {
  const questions: EarQuestion[] = [];
  for (const [index, level] of STEPS.entries()) {
    const answers = intervalsForLevel(level);
    const previous = questions.at(-1)?.question.startMidi;
    const candidates = index === 4
      ? answers.slice(intervalsForLevel(2).length).filter((id) => !questions.slice(2).some(({ question }) => question.intervalId === id))
      : answers.slice(index === 0 ? 0 : intervalsForLevel(STEPS[index - 1]!).length);
    questions.push({ question: generateQuestion({ intervals: candidates, mode: 'ascending', previousStart: previous, rng }), answers });
  }
  return questions;
}

const VOICE_STEPS = [
  { interval: 'M3', judge: 'class', tolerance: 35 },
  { interval: 'P5', judge: 'exact', tolerance: 30 },
  { interval: 'm6', judge: 'exact', tolerance: 30 },
] as const;

export function voicePlacement(range: NoteRange, rng: Rng): VoiceQuestion[] {
  return VOICE_STEPS.map(({ interval, judge, tolerance }) => {
    const span = getInterval(interval).semitones;
    const margin = Math.min(3, Math.max(0, Math.floor((range.high - range.low - span) / 2)));
    // With a seven-semitone range the played minor-sixth root may sit below it. The sung target fits.
    const high = range.high - margin;
    const low = Math.min(range.low + margin, high - span);
    const question = generateQuestion({ intervals: [interval], mode: 'ascending', range: { low, high }, rng });
    return { question, judge, tolerance };
  });
}

export function placedEar(outcomes: readonly boolean[]): LevelNumber {
  const correct = outcomes.filter(Boolean).length;
  return correct <= 1 ? 1 : correct === 2 ? 2 : correct === 3 ? 3 : 4;
}

export function placedVoice(outcomes: readonly boolean[]): LevelNumber {
  if (!outcomes[0] || !outcomes[1]) return 1;
  return outcomes[2] ? 3 : 2;
}
