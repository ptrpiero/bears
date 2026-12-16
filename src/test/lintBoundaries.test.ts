import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

/** [importing file, specifier, rejected, dynamic import]: one forbidden and one allowed import per rule at least. */
const cases: readonly (readonly [string, string, boolean, boolean?])[] = [
  // Layers: App.tsx → shell → features → core → shared, never upwards.
  ['src/core/settings/logic/probe.ts', '../../../shell/app/useDayStreak', true],
  ['src/core/ui/components/probe.tsx', '../../../features/stats/components/Stats', true],
  ['src/features/piano/components/probe.tsx', '../../../shell/components/Header', true],
  ['src/shell/components/probe.tsx', '../../App', true],
  ['src/shell/components/probe.tsx', '../../core/ui/components/Modal', false],
  ['src/features/tuner/components/probe.tsx', '../../../shared/logic/hold', false],
  // No imports between features; outside a feature, static imports go through its entry.
  ['src/features/piano/components/probe.tsx', '../../tuner/components/Tuner', true],
  ['src/features/onboarding/components/probe.tsx', '../../intervals', true],
  ['src/features/piano/components/probe.tsx', './PianoKey', false],
  ['src/App.tsx', './features/intervals/app/useIntervalTraining', true],
  ['src/App.tsx', './features/intervals', false],
  ['src/shell/components/probe.tsx', '../../features/tuner/components/Tuner', false, true],
  // D18: only App.tsx enters the functional domain, which uses nothing of the interval domain.
  ['src/shell/components/probe.tsx', '../../features/functional', true],
  ['src/core/ui/components/probe.tsx', '../../../features/functional/logic/degrees', true],
  ['src/App.tsx', './features/functional', false],
  ['src/features/functional/logic/probe.ts', '../../intervals/logic/confusion', true],
  ['src/features/functional/logic/probe.ts', '../../../core/intervals/logic/levels', true],
  ['src/features/functional/app/probe.ts', '../../../core/singing/app/useSingAttempt', false],
  ['src/features/functional/logic/probe.ts', '../../../core/singing/logic/points', false],
  // Kinds: logic/, app/ and audio never import components/; pure logic no hooks and only the MIDI audio utility.
  ['src/core/intervals/logic/probe.ts', '../components/AnswerButtons', true],
  ['src/features/intervals/app/probe.ts', '../components/Exercise', true],
  ['src/core/audio/probe.ts', '../ui/components/Modal', true],
  ['src/core/intervals/logic/probe.ts', '../app/usePlayback', true],
  ['src/core/intervals/logic/probe.ts', '../../audio/engine', true],
  ['src/core/singing/logic/probe.ts', '../../../shared/audio/midi', false],
  ['src/features/intervals/components/probe.tsx', '../app/round', false],
  ['src/features/intervals/app/probe.ts', '../../../core/audio/engine', false],
  // shared/ imports only shared/ and npm packages.
  ['src/shared/logic/probe.ts', '../../core/settings/logic/settings', true],
  ['src/shared/audio/probe.ts', '../../features/piano', true],
  ['src/shared/audio/probe.ts', './midi', false],
  ['src/shared/logic/probe.ts', 'react', false],
  // Tests may also import App.tsx and src/test/; otherwise the rules of their folder apply.
  ['src/features/stats/components/probe.test.tsx', '../../../App', false],
  ['src/features/stats/components/probe.test.tsx', '../../../test/app', false],
  ['src/core/intervals/logic/probe.test.ts', '../../audio/envelope', false],
  ['src/core/ui/components/probe.test.tsx', '../../../features/stats/components/Stats', true],
  ['src/shell/flows/probe.test.tsx', '../../features/functional/logic/question', true],
  ['src/features/functional/flows/probe.test.tsx', '../logic/question', false],
  ['src/core/intervals/logic/probe.ts', '../../../test/rng', true],
];

it('enforces the layers, feature isolation, D18, module kinds and test rules on file paths', async () => {
  const eslint = new ESLint({ overrideConfigFile: 'eslint.config.js' });
  for (const [filePath, module, rejected, dynamic] of cases) {
    const code = dynamic ? `void import("${module}");` : `import "${module}";`;
    const [result] = await eslint.lintText(code, { filePath });
    expect(result?.messages.some(message => message.ruleId === 'boundaries/layers'), filePath + ': ' + module).toBe(rejected);
  }
}, 30_000);
