import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

const cases = [
  ['src/logic/probe.ts', '../components/Header', true],
  ['src/logic/probe.ts', '../audio/engine', true],
  ['src/logic/probe.ts', '../audio/midi', false],
  ['src/logic/probe.ts', '../app/usePlayback', true],
  ['src/audio/probe.ts', '../components/Header', true],
  ['src/app/probe.ts', '../functional/logic/question', true],
  ['src/functional/logic/probe.ts', '../../logic/question', true],
  ['src/functional/app/probe.ts', '../../app/useIntervalTraining', true],
] as const;

it('enforces the component, pure logic and domain boundaries together', async () => {
  const eslint = new ESLint({ overrideConfigFile: 'eslint.config.js' });
  for (const [filePath, module, rejected] of cases) {
    const [result] = await eslint.lintText(`import "${module}";`, { filePath });
    expect(result?.messages.some(message => message.ruleId?.endsWith('no-restricted-imports')), filePath + ': ' + module).toBe(rejected);
  }
}, 15_000);
