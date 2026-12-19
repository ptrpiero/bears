# Contributing

## Setup

Install Node.js 22 (the version CI uses), then:

```bash
npm install
npx playwright install chromium   # once, for the end-to-end tests
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

The last line makes `git blame` skip commits that only move files (see [Blame](#blame)). Commands and test options
are in the [README](README.md#commands).

## Branches and commits

- Branch names: `feat/<topic>`, `fix/<topic>`, `design/<topic>`; epic work uses `feature/fNN-<topic>`.
- Pull requests usually target `develop`, which is merged into `main`, the production branch; some target `main`
  directly.
- Pull requests are merged with a merge commit.
- Commit subjects follow Conventional Commits, in English and in the imperative: `feat(scope): …`, `fix(scope): …`,
  `test(scope): …`, `docs: …`, `refactor(scope): …`, `build: …`. Older history uses `FNN: Imperative summary`.

## Definition of done

1. `npm run lint` and `npm test` pass; `npm run build` too when types, components or tests changed (it type-checks
   `e2e/`).
2. `npm run test:e2e` passes before merging changes to flows, layout, CSP or headers, or the PWA.
3. A bug fix comes with a regression test: a unit test when the logic is in a pure module, otherwise a component or
   E2E test.
4. A new feature or UI fix gets a component test, and an E2E test when it involves the real audio engine or
   microphone, layout, CSP, theme-init or the PWA.
5. Module headers and JSDoc stay current with the code they describe.

Test rules (query by role and accessible name, strings from the dictionaries, no test hooks in `src/`) are in
[CLAUDE.md](CLAUDE.md#tests).

## Code layout

`src/` has layers: `main.tsx` and `App.tsx`, then `shell/`, `features/<name>/`, `core/<name>/` and `shared/<name>/`.

- Import only from your layer or a lower one, never from another feature.
- From outside a feature, import it through its `index.ts`; lazy views use a dynamic import.
- `shared/` imports only `shared/`. Only `App.tsx` and `src/test/` import the Degrees domain (`features/functional/`),
  which imports nothing from the interval modules.
- `logic/` is pure: no components, no hooks, and from audio only `shared/audio/midi`. `app/` and audio modules never
  import components.
- Place a module by who imports it: one feature, its folder; several, `core/` (app-specific) or `shared/`
  (app-agnostic); the shell only, `shell/`.
- A move never renames a file. Components and hooks keep repo-wide unique names; the file is named after its main
  export.

ESLint enforces the import rules (`boundaries/layers`, in `scripts/eslint-boundaries.js`), and
`src/test/lintBoundaries.test.ts` tests them. Reasons and exceptions: [ADR 0001](docs/decisions/0001-source-layout.md).

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`, `develop` and `preview`, as separate
jobs: lint, type-check and build, `npm audit`, bundle size, unit, component, E2E, WebKit E2E and Firefox E2E.

- Pin every action to a full commit SHA with its tag in a comment: `uses: owner/action@<sha> # vX.Y.Z`.
- Dependabot updates actions and npm packages weekly, except `@playwright/test`, which is updated by hand.
- Do not run `npm audit fix --force` for the build-time advisories under `vite-plugin-pwa`: it downgrades the plugin.

## Blame

`.git-blame-ignore-revs` lists commits that only move files or rewrite import paths. With the `git config` line of
[Setup](#setup), `git blame` shows the commit that last changed each line instead. GitHub's blame view reads the file
automatically.
