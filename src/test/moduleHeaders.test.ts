import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const roots = ['src/logic', 'src/audio', 'src/app', 'src/shared/logic', 'src/shared/audio'];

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
