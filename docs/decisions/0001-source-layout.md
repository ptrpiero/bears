# ADR 0001: Layered, feature-first source layout

- Status: accepted
- Date: 2026-12-16
- Scope: `src/`, the lint configuration, the CLAUDE.md files

## Context

Before this decision the source tree had grown by file kind, not by feature:

- `src/components/` held 64 files in one folder: the interval exercises, the singing UI shared with Degrees,
  Piano, Tuner, Onboarding, Stats, the app chrome and the UI primitives.
- `src/logic/` held 57 files that mixed interval-domain rules with neutral modules (days, settings, attempt,
  mic, points, singing, palettes, announce, hold, install, tuner, piano).
- `src/app/` mixed interval-training hooks with app-wide ones, and 22 `App.*.test.tsx` flow tests sat at the
  `src/` root.
- The interval domain was spread over three folders, while Degrees lived in `src/functional/`.
- The lint rules matched relative-import specifiers (`../logic/…`), so they stopped matching, silently, when a
  file's depth changed. Nothing prevented one feature from importing another.
- `CLAUDE.md` was about 55 KB and loaded into every session in full.

## Decision

### Layers

From top to bottom. A layer imports only from itself and the layers below it.

| Layer | Path | Holds |
|---|---|---|
| Entry | `src/main.tsx`, `src/App.tsx` | Bootstrapping and the composition root: all app state, the only bridge between features |
| Shell | `src/shell/` | App chrome and wiring: header, home pager, Settings, Look (theme and palette), notices, deferred views, streak |
| Features | `src/features/<name>/` | One folder per feature: `intervals`, `functional` (Degrees), `voice`, `piano`, `tuner`, `onboarding`, `stats` |
| Core | `src/core/<name>/` | Code specific to this app that several features need: `settings`, `storage`, `i18n`, `intervals`, `music`, `singing`, `audio`, `theme`, `ui` |
| Shared | `src/shared/<name>/` | App-agnostic code: `audio` (context, MIDI, pitch detection, piano partials), `logic` (days, hold, announce) |

`src/landing/` (the presentation pages) and `src/test/` (test helpers) sit outside the layers.

Inside a feature or a core module, files are grouped by kind, as before: `logic/` (pure, framework-free),
`app/` (hooks and reducers), `components/` (views), and, for features and the shell, `flows/` (the
`App.*.test.tsx` flow tests). A module with a single impure file keeps it at its root
(`core/storage/storage.ts`, `features/functional/storage.ts`, `shell/theme.ts`). Audio modules stay in a
flat `audio/` folder. Unit and component tests stay next to their module.

### Dependency rules

Enforced by one local ESLint rule, `boundaries/layers` (`scripts/eslint-boundaries.js`), on every static
import, re-export and dynamic `import()`. The rule resolves each relative specifier and compares the
importing file's path with the imported file's path, so it keeps working when files move.
`src/test/lintBoundaries.test.ts` holds a forbidden and an allowed import for every rule.

1. **Direction.** Entry → shell → features → core → shared. No layer imports from a layer above it.
2. **No imports between features.** What two features need moves down to `core/` or `shared/`, or is passed
   in by `App.tsx` or the shell.
3. **Entry files.** Outside a feature, static imports go through `features/<name>/index.ts`, which re-exports
   exactly what `App.tsx` and the shell use and nothing lazy. Lazy views keep their own dynamic `import()`
   of the view module, so they stay in their own chunks. A feature that is only loaded lazily (Tuner, Stats,
   Onboarding) has no `index.ts`: its view module is its entry.
4. **D18.** Only `App.tsx` and `src/test/` import from `features/functional/`, and `features/functional/`
   imports nothing from the interval domain: neither `features/intervals/` nor `core/intervals/`. The neutral
   singing modules of the SP-4 exception are in `core/singing/`, so they stay available.
5. **Kinds.** Files in `logic/` or `app/`, and audio modules, never import `components/`. Pure `logic/` never
   imports `app/` and, from audio, only `shared/audio/midi`.
6. **Shared.** `src/shared/` imports only `src/shared/` and npm packages. This keeps each `shared/<x>`
   extractable as a package.
7. **Tests.** A test may also import `App.tsx` and `src/test/`; otherwise the rules of its folder apply, so
   tests outside `features/functional/` reach that domain only through `src/test/`. Tests are exempt from rule
   5 only: `core/intervals/logic/playbackPlan.test.ts` builds its fixtures with `core/audio/envelope`. Only
   tests and the helpers in `src/test/` import `src/test/`, and the helpers may import anything.

No new dependency: the local rule needs no resolver configuration (relative specifiers resolve against the
importing file) and states the static-only entry rule and the test exceptions directly. A path-zone plugin
(`eslint-plugin-import-x`'s `no-restricted-paths`) remains an option if the rules grow.

### Placement rule

Decided from the real import graph, never from the file name:

1. Imported by one feature only → that feature.
2. Imported by several features, or by the shell and a feature → `core/` if it is specific to this app,
   `shared/` if it is app-agnostic.
3. Imported only by the shell → `shell/`.

A test counts as an importer at the place of the module it tests.

**Shared or core.** For each file: would it compile and make sense, unchanged, in a different app? If not, it
belongs to `core/` (or a feature), even when it looks generic. Examples: `audio/engine.ts` and
`audio/envelope.ts` read this app's `Settings` type, and `useMicPitch.ts` this app's microphone states, so
they are in `core/audio/`; `context.ts`, `midi.ts`, `pitch.ts` and `piano.ts` are in `shared/audio/`.

### Where the graph moved files away from the first sketch

| Module | Sketch | Placed in | Reason from the graph |
|---|---|---|---|
| Interval model: `intervals`, `modes`, `levels`, `question`, `adaptive`, `score`, `stats`, `session`, `mastery`, `pool`, `playbackPlan`, `scale`, `shortcuts`, `usePlayback`, `AnswerButtons`, `ModeIcon` | `features/intervals/` | `core/intervals/` | The settings model imports levels, intervals and modes; storage imports adaptive and stats; `usePersistentState` imports session; onboarding's placement test uses `AnswerButtons`, `usePlayback` and `question`; `mastery.test.ts` uses `pool` |
| `piano.ts` (keyboard), `voices.ts`, `RangeLabel` | `core/` (unnamed) | `core/music/` | Used by settings, i18n labels, onboarding, intervals, the piano and the shell |
| `engine`, `envelope`, `useMicPitch` | `shared/audio/` | `core/audio/` | They import `core/settings` and `core/singing` (shared-or-core test) |
| `tuner.ts` | `features/tuner/` | `core/singing/logic/` | `useVoiceMeters` and the range check also read it |
| `usePersistentState` | `shell/` | `core/storage/app/` | `features/intervals/app/useIntervalTraining.ts` imports it |
| `theme.ts` | `core/theme/` | `shell/` | Only `App.tsx` and `Look` import it; `palettes.ts` stays in `core/theme/logic/` (settings use it) |
| `NoteText` | `core/ui/` | `features/onboarding/` | Only the range check and its sheet use it (all three moved to `core/` when Voice needed the range check) |
| `storage.ts` | split into `shared/storage/` and `core/storage/` | whole in `core/storage/` | The generic part uses two private helpers (`isRecord`, `defaultStorage`) that the app part also uses: splitting needs new exports, more than moving declarations |
| `days`, `hold`, `announce` | `shared/logic/` | `shared/logic/` | As sketched: no imports, no app types |

### Naming convention

File names do not change when files move.

- Non-component modules (logic, reducers, storage, data) are named by their role and take their meaning from
  the folder, so the same name may repeat across features: `core/intervals/logic/levels.ts`,
  `features/functional/logic/levels.ts`.
- React components and hooks keep repo-wide unique names, and their file is named after the main export.
  This keeps React DevTools, stack traces, editor tabs and identifier searches unambiguous. The existing
  prefixes prevent collisions: `FunctionalExercise` / `Exercise`, `FunctionalSingExercise` / `SingExercise`,
  `FunctionalStats` / `Stats`.

### CLAUDE.md layout

Claude Code loads the root `CLAUDE.md` in every session and a nested `CLAUDE.md` only when it works on files in
that folder. The root keeps what applies everywhere: commands, language, definition of done, general test
rules, this layout in short, cross-cutting rules (security headers, microphone, persistence, PWA) and the
layout and UI rules, and ends with an index of the nested files. Each area keeps its own rules next to its
code (`src/features/<name>/CLAUDE.md`, `src/core/<name>/CLAUDE.md`, `src/shell/`, `src/landing/`,
`src/test/`, `e2e/`). A rule that applies to several areas stays in the lowest common folder. The rules of
the interval model live in `src/features/intervals/CLAUDE.md`; `src/core/intervals/CLAUDE.md` points there.

### Presentation pages

The six presentation pages are generated from `src/landing/` alone: `vite.config.ts` resolves a virtual
`<id>/index.html` entry per locale instead of six one-line stub files at the repository root. The build output
is byte-identical.

## Per-app concerns

These belong to this app and stay with it if `src/` is ever split into packages:

- the web manifest and the service worker configuration (`vite.config.ts`), `public/` icons and
  `public/theme-init.js`;
- the CSP and headers (`vercel.json`) and the preview headers derived from them;
- the storage keys (`ear-training-intervalli:*`) and their migrations (`core/storage/`,
  `features/functional/storage.ts`);
- the dictionaries (`core/i18n/locales/`) and the locale metadata;
- the presentation pages, their copy and the SEO origin (`src/landing/`, `scripts/seo.ts`);
- the palettes, logos and favicons (`core/theme/`, `src/index.css`, `public/`).

## Path to a monorepo

Not now. If this app becomes one of several on a shared platform, the folders move without redesign:

- `src/shared/<x>/` → `packages/<x>/`, one package each.
- `src/main.tsx`, `src/App.tsx`, `src/shell/`, `src/features/` and `src/core/` → `apps/bears/`.
- A `core/` module becomes a package only once a second app needs it.
- Package names replace relative imports across packages, so no path alias (`@/…`) and no workspaces are
  introduced before then.

## Follow-ups

- **i18n.** `TranslationKey` is derived from this app's English dictionary, so the engine is not app-agnostic
  and `core/i18n/` stays whole. Making the engine generic over its key type would let it move to `shared/`,
  with each app or feature bringing its dictionaries.
- **Storage.** Export `isRecord` and `defaultStorage` (or move them), then split `storage.ts` into
  `shared/storage/` (`versionedStore`, `Migrations`, `StorageLike`) and `core/storage/` (keys, versions,
  migrations, load and save).

## Consequences

- A feature's logic, hooks, components and flow tests are in one folder; adding a feature adds one folder
  plus its entry in `App.tsx` or the shell.
- `core/intervals/` is large: the settings model, storage and onboarding depend on the interval model. Moving
  more of it into `features/intervals/` needs code changes (for example, App passing the placement test's
  playback to onboarding).
- The boundaries are checked on paths, so later moves cannot silently disable them.
