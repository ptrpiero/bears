import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const layers = ['src/shared', 'src/core', 'src/shell', 'src/features'];
/** The `logic/`, `app/` and audio folders of every layer. */
const kinds = /(^|\/)(logic|app|audio)\//;
/** Modules this check did not reach before the move into features/: listed until they get a header. */
const undocumented = ['src/features/functional/app/useFunctionalStore.ts'];

it('documents each logic, audio and application module before its first export', () => {
  const missing = layers.flatMap(root =>
    readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter(file => /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file) && kinds.test(file))
      .map(file => join(root, file))
      .filter(file => {
        const source = readFileSync(file, 'utf8');
        const firstExport = source.search(/^export\s/m);
        return !/\/\*\*[\s\S]*?\*\//.test(firstExport < 0 ? source : source.slice(0, firstExport));
      }),
  );
  expect(missing, 'Modules without a JSDoc header').toEqual(undocumented);
});
