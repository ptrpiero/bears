/**
 * Dependency rules of the source layout (docs/decisions/0001-source-layout.md), as one ESLint rule keyed on
 * file paths: the importing file's path and the path its relative specifier resolves to. Nothing depends on
 * how deep a file sits or how a specifier is spelled, so the rules hold when files move.
 *
 * Layers, top to bottom: `src/main.tsx` + `src/App.tsx` → `src/shell/` → `src/features/<name>/` →
 * `src/core/<name>/` → `src/shared/`. Checked for every static import, re-export and dynamic `import()`:
 * - layers: a file imports only from its own layer or the layers below it;
 * - features: a feature imports nothing from another feature; outside a feature, static imports go through
 *   its entry `features/<name>/index.ts` (dynamic imports of lazy views may target the view module);
 * - D18: only App.tsx (and tests inside the domain, and `src/test/`) import from `features/functional/`, which
 *   imports nothing from the interval domain (`features/intervals/`, `core/intervals/`);
 * - kinds: files in a `logic/` or `app/` folder, and audio modules, import no `components/`; pure `logic/`
 *   imports no `app/` hooks and, from audio, only `shared/audio/midi`;
 * - shared: `src/shared/` imports only `src/shared/` (and npm packages);
 * - tests (`*.test.ts(x)`) may also import App.tsx and `src/test/`, and are exempt from the kinds rule
 *   (a test of pure logic may build its fixtures with an audio helper); only tests and the helpers in
 *   `src/test/` import `src/test/`, whose helpers may import anything.
 */
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ADR = 'See docs/decisions/0001-source-layout.md.';

/** Repository-relative POSIX path, without extension and without a trailing `/index`. */
function normalize(absolute) {
  return relative(ROOT, absolute).split(sep).join('/').replace(/\.(tsx?|jsx?|mjs)$/, '').replace(/\/index$/, '');
}

const RANKS = { entry: 4, shell: 3, feature: 2, core: 1, shared: 0 };

/** The layer of a normalized path, and the feature or core module it belongs to. */
function place(path) {
  let match;
  if (/^src\/(App|main)$/.test(path)) return { layer: 'entry' };
  if (/^src\/shell(\/|$)/.test(path)) return { layer: 'shell' };
  if ((match = /^src\/features\/([^/]+)/.exec(path))) return { layer: 'feature', name: match[1] };
  if ((match = /^src\/core\/([^/]+)/.exec(path))) return { layer: 'core', name: match[1] };
  if (/^src\/shared(\/|$)/.test(path)) return { layer: 'shared' };
  if (/^src\/test(\/|$)/.test(path)) return { layer: 'test' };
  return { layer: 'other' };
}

const isAudio = path => /^src\/(shared|core)\/audio\//.test(path);

/** The message id of the first rule `from → to` breaks, or null. */
export function violation(from, to, { dynamic = false } = {}) {
  const source = place(from);
  const target = place(to);
  const test = /\.test$/.test(from);
  if (source.layer === 'test') return null;
  if (target.layer === 'test') return test ? null : 'testHelpers';
  if (test && to === 'src/App') return null;

  const functional = 'src/features/functional';
  if ((to === functional || to.startsWith(functional + '/')) && from !== 'src/App' && source.name !== 'functional') return 'intoFunctional';
  if (source.layer === 'feature' && source.name === 'functional' && target.layer === 'core' && target.name === 'intervals') return 'functionalIntervals';

  if (source.layer === 'shared' && target.layer !== 'shared' && target.layer !== 'other') return 'shared';
  if (source.layer in RANKS && target.layer in RANKS && RANKS[target.layer] > RANKS[source.layer]) return 'upward';
  if (source.layer === 'feature' && target.layer === 'feature' && source.name !== target.name) return 'crossFeature';
  if (!dynamic && target.layer === 'feature' && source.layer !== 'feature' && to !== `src/features/${target.name}`) return 'entry';

  if (!test) {
    const inLogic = /\/logic\//.test(from);
    if ((inLogic || /\/app\//.test(from) || isAudio(from)) && /\/components\//.test(to)) return 'components';
    if (inLogic && /\/app\//.test(to)) return 'logicHooks';
    if (inLogic && isAudio(to) && to !== 'src/shared/audio/midi') return 'logicAudio';
  }
  return null;
}

const layers = {
  meta: {
    type: 'problem',
    docs: { description: 'Enforce the layers, feature isolation and module kinds of src/.' },
    schema: [],
    messages: {
      upward: `A layer imports only from itself and the layers below: App.tsx → shell → features → core → shared. ${ADR}`,
      crossFeature: `A feature imports nothing from another feature: move what both need to core/ or shared/, or pass it in from App.tsx or the shell. ${ADR}`,
      entry: `Import a feature through its entry, features/<name>/index.ts (lazy views: by dynamic import). ${ADR}`,
      intoFunctional: 'Only App.tsx and the test helpers in src/test/ may import from src/features/functional/ (decision D18).',
      functionalIntervals: 'The functional domain imports nothing from the interval domain, core/intervals/ included (decision D18).',
      components: `Logic, application hooks and audio modules must not depend on view components. ${ADR}`,
      logicHooks: 'Pure logic must not import application hooks.',
      logicAudio: 'Pure logic may only use the shared/audio/midi utility.',
      shared: `src/shared/ imports only src/shared/ and npm packages, so each folder stays extractable as a package. ${ADR}`,
      testHelpers: 'Only tests and the helpers in src/test/ import src/test/.',
    },
  },
  create(context) {
    const from = normalize(context.filename);
    if (!from.startsWith('src/')) return {};
    function check(node, dynamic) {
      const specifier = node?.type === 'Literal' ? node.value : null;
      if (typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      const to = normalize(resolve(dirname(context.filename), specifier));
      const messageId = violation(from, to, { dynamic });
      if (messageId) context.report({ node, messageId });
    }
    return {
      ImportDeclaration: node => check(node.source, false),
      ExportNamedDeclaration: node => check(node.source, false),
      ExportAllDeclaration: node => check(node.source, false),
      ImportExpression: node => check(node.source, true),
    };
  },
};

export default { rules: { layers } };
