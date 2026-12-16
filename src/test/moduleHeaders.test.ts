import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const roots = ['src/features/onboarding/logic', 'src/features/onboarding/app', 'src/shell/logic', 'src/shell/app', 'src/features/intervals/logic', 'src/features/intervals/app', 'src/shared/logic', 'src/shared/audio', 'src/core/audio', 'src/core/settings/logic', 'src/core/storage/app', 'src/core/theme/logic', 'src/core/music/logic', 'src/core/intervals/logic', 'src/core/intervals/app', 'src/core/singing/logic', 'src/core/singing/app'];

it('documents each logic, audio and application module before its first export', () => {
  const missing = roots.flatMap(root =>
    readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter(file => /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file))
      .map(file => join(root, file))
      .filter(file => {
        const source = readFileSync(file, 'utf8');
        const firstExport = source.search(/^export\s/m);
        return !/\/\*\*[\s\S]*?\*\//.test(firstExport < 0 ? source : source.slice(0, firstExport));
      }),
  );
  expect(missing, 'Modules without a JSDoc header').toEqual([]);
});
