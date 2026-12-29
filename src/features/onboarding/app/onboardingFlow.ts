/**
 * The choices and navigation of the setup: three steps, welcome, voice and level, each of which can be skipped. Measuring
 * the range is a branch of the voice step and the placement one of the level step; Back from a branch returns to its step.
 * Also its two single-step visits: the range (from Settings) and the voice (the first Start in Sing without one).
 *
 * The result holds only what the player settled: Skip keeps it, and the choice between Listen and Sing is never part of
 * it. `voiceSet` is true once the voice step was answered, with Next or by choosing a voice or a range.
 */
import { levelsForExperience, type Experience } from '../../../core/intervals/logic/levels';
import type { Settings } from '../../../core/settings/logic/settings';
import { voicesForRange, type NoteRange, type Voice } from '../../../core/music/logic/voices';

/** The single step of a visit outside the setup. */
export type SetupVisit = 'range' | 'voice';
/** The screens: the three steps, then the branch of the voice and the one of the level. */
type Step = 'welcome' | 'voice' | 'level' | 'range' | 'placement';
type Levels = Partial<Pick<Settings, 'level' | 'singLevel'>>;

export const SETUP_STEPS = 3;

/** Which of the three steps a screen belongs to, from 1. */
export function stepNumber(step: Step): number {
  return step === 'welcome' ? 1 : step === 'voice' || step === 'range' ? 2 : 3;
}

export interface Flow {
  step: Step;
  only: SetupVisit | null;
  voices: Voice[];
  range: NoteRange | null;
  useRange: boolean;
  /** The voice step was answered: Next, or a voice or a range chosen there. */
  voiceAnswered: boolean;
  result?: Partial<Settings>;
}

export type FlowAction =
  | { type: 'measure' | 'next' | 'back' | 'placement' | 'chooseLevel' | 'useRange' | 'skip' }
  | { type: 'setVoices'; voices: Voice[] }
  | { type: 'setRange'; range: NoteRange }
  | { type: 'setLevel'; experience: Experience }
  | { type: 'usePlacement'; levels: Levels };

export function initialFlow(settings: Settings, only: SetupVisit | null = null): Flow {
  return {
    step: only ?? 'welcome',
    only,
    voices: settings.voices,
    range: settings.measuredRange,
    useRange: settings.measuredRange !== null,
    voiceAnswered: false,
  };
}

function voicePatch(flow: Flow): Partial<Settings> {
  return { voices: flow.voices, measuredRange: flow.useRange ? flow.range : null, voiceSet: true };
}

/** Skip: what was answered so far. The voice visit counts as answered even so, or every Start in Sing would ask again. */
function skipped(flow: Flow): Partial<Settings> {
  if (flow.only === 'range') return {};
  return flow.voiceAnswered || flow.only === 'voice' ? voicePatch(flow) : {};
}

export function onboardingFlow(flow: Flow, action: FlowAction): Flow {
  switch (action.type) {
    case 'next':
      if (flow.step === 'welcome') return { ...flow, step: 'voice' };
      if (flow.step !== 'voice') return flow;
      return flow.only ? { ...flow, result: voicePatch(flow) } : { ...flow, step: 'level', voiceAnswered: true };
    case 'back':
      if (flow.step === flow.only) return { ...flow, result: {} };
      if (flow.step === 'placement') return { ...flow, step: 'level' };
      return { ...flow, step: flow.step === 'voice' ? 'welcome' : 'voice' };
    case 'measure': return { ...flow, step: 'range' };
    case 'placement': return { ...flow, step: 'placement' };
    case 'chooseLevel': return { ...flow, step: 'level' };
    case 'setVoices': return { ...flow, voices: action.voices, useRange: false, voiceAnswered: true };
    case 'useRange': return flow.range ? { ...flow, useRange: true, voiceAnswered: true } : flow;
    case 'setRange': {
      const { range } = action;
      const next = { ...flow, range, voices: voicesForRange(range.low, range.high), useRange: true, voiceAnswered: true };
      return flow.only === 'range' ? { ...next, result: voicePatch(next) } : { ...next, step: 'voice' };
    }
    case 'skip': return { ...flow, result: skipped(flow) };
    case 'setLevel': return { ...flow, result: { ...voicePatch(flow), ...levelsForExperience(action.experience) } };
    case 'usePlacement': return { ...flow, result: { ...voicePatch(flow), ...action.levels } };
  }
}
