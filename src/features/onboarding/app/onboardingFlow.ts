/**
 * The choices and navigation of the first-run setup (listen first, or set up singing: only then is a voice asked) and of
 * its two single-step visits: the range (from Settings) and the voice (the first Start in Sing without one).
 */
import { levelsForExperience, type Experience } from '../../../core/intervals/logic/levels';
import type { Settings } from '../../../core/settings/logic/settings';
import { voicesForRange, type NoteRange, type Voice } from '../../../core/music/logic/voices';

/** The single step of a visit outside the first-run setup. */
export type SetupVisit = 'range' | 'voice';
type Step = 'welcome' | 'voice' | 'range' | 'level' | 'placement';
type Levels = Partial<Pick<Settings, 'level' | 'singLevel'>>;

interface Flow {
  step: Step;
  only: SetupVisit | null;
  /** The answer to the first step, or null: not given (or not asked). */
  path: 'listen' | 'sing' | null;
  voices: Voice[];
  range: NoteRange | null;
  useRange: boolean;
  edited: boolean;
  result?: Partial<Settings>;
}

export type FlowAction =
  | { type: 'measure' | 'next' | 'back' | 'placement' | 'chooseLevel' | 'listen' | 'sing' | 'useRange' | 'skip' }
  | { type: 'setVoices'; voices: Voice[] }
  | { type: 'setRange'; range: NoteRange }
  | { type: 'setLevel'; experience: Experience }
  | { type: 'usePlacement'; levels: Levels };

export function initialFlow(settings: Settings, only: SetupVisit | null = null): Flow {
  return {
    step: only ?? 'welcome',
    only,
    path: null,
    voices: settings.voices,
    range: settings.measuredRange,
    useRange: settings.measuredRange !== null,
    edited: false,
  };
}

function voicePatch(flow: Flow): Partial<Settings> {
  return {
    voices: flow.voices,
    measuredRange: flow.useRange ? flow.range : null,
    ...((flow.only || flow.path === 'sing') && { voiceSet: true }),
    ...(flow.path && { practice: flow.path === 'sing' ? 'sing' : 'choose' }),
  };
}

export function onboardingFlow(flow: Flow, action: FlowAction): Flow {
  switch (action.type) {
    case 'measure': return { ...flow, step: 'range' };
    case 'listen': return { ...flow, path: 'listen', step: 'level' };
    case 'sing': return { ...flow, path: 'sing', step: 'voice' };
    case 'next':
      if (flow.step !== 'voice') return flow;
      return flow.only ? { ...flow, result: voicePatch(flow) } : { ...flow, step: 'level' };
    case 'back':
      if (flow.step === flow.only) return { ...flow, result: {} };
      if (flow.step === 'placement') return { ...flow, step: 'level' };
      return { ...flow, step: flow.step === 'range' || (flow.step === 'level' && flow.path === 'sing') ? 'voice' : 'welcome' };
    case 'placement': return { ...flow, step: 'placement' };
    case 'chooseLevel': return { ...flow, step: 'level' };
    case 'setVoices': return { ...flow, voices: action.voices, useRange: false, edited: true };
    case 'useRange': return flow.range ? { ...flow, useRange: true, edited: true } : flow;
    case 'setRange': {
      const { range } = action;
      const next = { ...flow, range, voices: voicesForRange(range.low, range.high), useRange: true, edited: true };
      return flow.only === 'range' ? { ...next, result: voicePatch(next) } : { ...next, step: 'voice' };
    }
    case 'skip':
      return { ...flow, result: flow.only !== 'range' && flow.step !== 'welcome' ? voicePatch(flow) : {} };
    case 'setLevel': return { ...flow, result: { ...voicePatch(flow), ...levelsForExperience(action.experience) } };
    case 'usePlacement': return { ...flow, result: { ...voicePatch(flow), ...action.levels } };
  }
}
