# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Mobile-first PWA for interval ear training (React 19 + TypeScript + Vite + Tailwind 4). No backend: settings, statistics and adaptive scores persist, in `localStorage`. No audio files or audio libraries: all sound is synthesized with the Web Audio API. README.md is the developer entry point (quick start, commands, structure, testing, Vercel deploy steps); docs/features.md has the feature overview, and CONTRIBUTING.md the contributor workflow.

## Commands

```bash
npm run dev          # dev server on :5173 (add `-- --host` to test on a phone)
npm run build        # tsc -b && vite build (type-check is part of the build)
npm run lint         # ESLint
npm test             # Vitest, one run: unit + component projects
npm run test:unit    # unit tests only (node environment, src/**/*.test.ts)
npm run test:component  # component tests only (happy-dom, src/**/*.test.tsx)
npm run test:e2e     # Playwright end-to-end tests on the production build (builds, then `vite preview` on :4173)
npm run test:e2e:ui  # the same in Playwright's UI mode
npx vitest run src/core/intervals/logic/question.test.ts          # single test file
npx vitest run -t "name fragment"                  # single test by name
npx playwright test e2e/singing.spec.ts --project phone   # single E2E file on one project
PW_WEBKIT=1 npx playwright test --project webkit          # @engines tests on WebKit (opt-in, needs `npx playwright install webkit`)
PW_FIREFOX=1 npx playwright test --project firefox        # @engines tests on Firefox (opt-in, needs `npx playwright install firefox`)
```

CI (`.github/workflows/ci.yml`) runs lint, build, unit, component, E2E, WebKit E2E and Firefox E2E as separate jobs. Pin every action to a full commit SHA with its tag in a trailing comment (`uses: owner/action@<sha> # vX.Y.Z`). Dependabot updates actions and npm packages weekly, except `@playwright/test` (by hand, see **Maintenance**). Never `npm audit fix --force` for the build-time advisories under `vite-plugin-pwa` (it downgrades it; `npm audit --omit=dev` is clean): upgrade when a fix is released.

The service worker is only registered in the production build (`npm run build && npm run preview`), not in `dev`. `scripts/generate-icons.mjs` regenerates the PNG icons from `public/favicon.svg`, `scripts/generate-og-image.mjs` the link preview images (`public/og-image*.png`); both require Playwright.

## Language

Write commit messages and code (identifiers, comments, test names, log and error messages) in English. Only user-facing strings are localized, in every language (one module per language in `src/core/i18n/locales/`, English in parts, registered in `src/core/i18n/translations.ts`; see **i18n** below). Static presentation copy lives in `src/landing/locales/`, with one typed module per language. Italian words that are data (the `ear-training-intervalli:*` storage keys) stay.

GLOSSARY.md defines the domain words (round, answer, set, domain, practice, mode, direction): read it before naming anything or writing copy.

## Definition of done

Before considering any change complete, run `npm run lint` and `npm test` (and `npm run build` when types, components or tests changed: it type-checks `e2e/` too) and fix every failure. `npm test` includes the component tests: they must pass whenever components, `App.tsx` or an `app/` folder change. Run `npm run test:e2e` before merging changes to flows, layout, CSP/headers or the PWA (it builds first). After any change of a screen's text or layout, run `npx playwright test --grep "@landscape|@layout"` as soon as the change is written: it is the targeted check for overflow in short landscape (about 1.5 minutes). When fixing a bug, add a regression test for it: a unit test when the logic is in the pure modules (keep it there when possible), a component or E2E test for UI bugs.

## Tests

| Suite | Files | Runs in | Fakes |
|---|---|---|---|
| Unit | `src/**/*.test.ts` | Vitest, `node` | `FakeAudioContext` for the playback engine only (decision D-C) (inject `Rng`, e.g. `seededRng` from `src/test/rng.ts`; pass a `Map`-backed `StorageLike`) |
| Component | `src/**/*.test.tsx` | Vitest, `happy-dom`, Testing Library | `src/test/setup.ts` mocks `core/audio/engine.ts`, `core/audio/useMicPitch.ts` (except in its own test, which runs on `FakeAudioContext`) and `virtual:pwa-register/react`, and wraps `generateQuestion`, `generateFunctionalQuestion`, `generateMelodyQuestion` and `generateChordQuestion` |
| E2E | `e2e/**/*.spec.ts` | Playwright, Chromium (plus WebKit and Firefox for `@engines` tests with `PW_WEBKIT=1` / `PW_FIREFOX=1`), production build via `vite preview` (headers from `vercel.json`) | only `getUserMedia` and `Math.random` |

**Rules for every test.** Query by role and accessible name; never add `data-testid`, globals or test hooks to `src/` (if a scenario seems impossible without one, ask first). Take strings from the dictionaries (`en` / `t()` / `t.plural()` from `src/test/i18n.ts` or `e2e/helpers.ts`, language names from `LANGUAGE_NAMES`, note names from `noteName()`), never hard-coded, and fix the language (`language: 'en'` is in the seed defaults; Playwright uses `locale: 'en-US'`). Import thresholds and timings from the `logic/` modules instead of copying numbers (e.g. `PAIR_SET_SIZE` from `features/intervals/logic/set.ts`, `QUIET_AFTER_START_MS` from `core/singing/logic/attempt.ts`). Build stored data with the app's own functions (`sanitizeSettings`, `saveSettings`, `recordAttempt`, `saveStats`, `saveAdaptive`), never hand-written JSON.

**Maintenance.**
- A new feature or a UI bug fix gets a component test; add an E2E test when it involves the real audio engine or microphone, layout (short landscape, overflow), CSP/headers, theme-init or the PWA.
- Renaming a string needs no test change; changing a role, an accessible name's key or the structure of a dialog does: run the suites and update the selectors in the same change.
- A new setting needs nothing in the seed helpers (they go through `sanitizeSettings`), but the test for it does.
- Coverage is not enforced. To measure it: `npm i --no-save @vitest/coverage-v8@<vitest version> && npx vitest run --coverage --coverage.include='src/**/*.{ts,tsx}' --coverage.exclude='src/**/*.test.*' --coverage.exclude='src/test/**'`.

## Architecture

The production build splits the heavy sheets, Onboarding, Piano, Tuner, Degrees and Voice views. Home navigation keeps a panel mounted once visited, and the app preloads the view chunks when idle. Icons the first screen needs are in `core/ui/components/icons.tsx`; one that only lazy views show goes in `viewIcons.tsx`, out of the startup bundle. The English dictionary is in it too: every string costs, except those of Voice, the setup, Settings and Stats, which load with their views (`src/core/i18n/CLAUDE.md`). To measure startup JavaScript consistently, run the production build and `node scripts/check-bundle-size.mjs --measure`. The CI budget counts gzip for the module entry and the static modulepreloads declared by `dist/index.html`.

Module details (constants and their values, algorithms, props, data shapes) are documented in each module's header and JSDoc comments: read them before changing a module and keep them current. This section keeps the map and the rules that span modules.

### Source layout

- **Layers**, top to bottom, under `src/`: `main.tsx` + `App.tsx` → `shell/` (app chrome and wiring) → `features/<name>/` → `core/<name>/` (app-specific, shared by features) → `shared/<name>/` (app-agnostic). In a feature or core module: `logic/` (pure), `app/` (hooks), `components/`, `flows/` (App flow tests). `src/landing/` and `src/test/` are outside the layers. See [ADR 0001](docs/decisions/0001-source-layout.md).
- **Dependency rules** (`boundaries/layers` in `scripts/eslint-boundaries.js`, on file paths): no import from a higher layer or from another feature; outside a feature, static imports go through its `index.ts` (lazy views: dynamic import); `shared/` imports only `shared/`; a test may also import `App.tsx` and `src/test/`. Boundary (D18, enforced by the `boundaries/layers` rule in `eslint.config.js`): `src/features/functional/**` imports only shared infrastructure (`src/shared/`, and `src/core/` except `core/intervals/`: audio, i18n, storage, settings, the day helpers `shared/logic/days`, the neutral singing modules of `core/singing/` such as `attempt`, `mic`, `points`, `singing`, `useMicFrames` and `useSingAttempt`, shared components), never interval-domain logic or hooks (`src/features/intervals/`, `src/core/intervals/`); nothing else imports from `src/features/functional/` except `App.tsx`, the only bridge, and the test helpers. **Intervals import boundaries.** ESLint keeps `logic/`, `app/` and the audio modules independent of view components. Pure logic may import the MIDI utility (`shared/audio/midi`) but cannot import application hooks. `core/settings/logic/settings.ts` maps settings into playback options. Playback and capture each manage their own lifetime. Modules under `logic/`, `app/` and the audio folders never import from `components/`.
- **Placement**, from the import graph, never the file name: used by one feature → that feature; by several, or by the shell and a feature → `core/` (app-specific) or `shared/` (would work unchanged in another app); by the shell only → `shell/`.
- **Naming.** A move never renames a file. Modules are named by role, so a name may repeat across folders (`levels.ts`); components and hooks keep repo-wide unique names, and the file is named after the main export (`FunctionalExercise` / `Exercise`).

### Cross-cutting rules

- **Map.** `src/{shared,core,features}/*/logic/`: framework-free, unit-tested rules, one module per topic (levels, question generation with injectable `Rng`, adaptive weights, mastery, attempt evaluation, sing score, question pool, session results and level suggestions, statistics, tuner, piano, voices, palettes…); `src/shared/audio/{pitch,midi,piano}.ts` and `src/core/audio/envelope.ts` are pure too (`envelope.ts`: gain schedules and total durations of the notes, applied by the engine, plus the piano partial budget, per note for schedules planned up front, and the cadence timbre). Keep testable logic there. `App.tsx` and its hooks (`src/shell/app/*`, `src/core/storage/app/usePersistentState.ts`, `src/features/intervals/app/*`) hold all app state (`usePersistentState`: settings, statistics and adaptive scores; `useIntervalTraining`: rounds, draws, session and result recording, composed from playback, capture and level suggestions; `useDayStreak`: the shared streak). `src/{shell,core,features}/*/components/`: screens, sheets, dialogs (every modal is a `Modal`, variant `sheet`, `panel` or `dialog`, on `useModalDialog`). `core/storage/storage.ts`, `shell/theme.ts`, `src/core/i18n/`, `shell/app/useInstallPrompt.ts`.
- **Microphone.** Started only inside a user gesture (Training's Start, Degrees' Start in Sing, Start in Voice, the Tuner's Start, onboarding's "Measure"; the Listen / Sing toggles never start it) and stopped on return home, when its page or step leaves the view, and when the app goes to the background; `useMicPitch` discards a start whose permission arrives after a stop, so the microphone never stays on unseen. Per-frame data (mic frames, guide dot, hold ring, tuner chart) goes through refs, a registered `FrameHandler` or a canvas, never React state: the exercise, the Degrees sing exercise (`useFunctionalSing`) and onboarding own a `useMicFrames()` microphone and the screen that reads it registers with `useFrameHandler` (a stable wrapper whose latest handler is published in a layout effect, before the next microphone frame). The status messages (requesting, denied, missing, busy, unsupported, error) come from `micMessage()` (`core/singing/logic/mic.ts`) on every screen; in an exercise `RecordBar` turns an error into ways on (try again, listen instead, hear the answer, skip).
- **Persistence** (`core/storage/storage.ts`): three interval keys, `ear-training-intervalli:{settings,stats,adaptive}`, plus one key each for Degrees and Voice in their features (old name kept on purpose; `public/theme-init.js` reads the settings key too), each versioned with a migrations table and validated on load with `is*` guards from the logic modules: a version bump never resets user data. Opening the app leaves future versions untouched. An explicit change can replace them (never in Voice: `keepNewer`), and a failed save first shows the notice on that change. A new setting: update `Settings`, `DEFAULT_SETTINGS` and `sanitizeSettings`; an incompatible change of shape: bump the version and add a migration.
- **PWA.** Updates (`registerType: 'prompt'`): `shell/components/UpdateNotice.tsx` registers the service worker (no injected script: CSP untouched) and stays hidden during exercises, so an update never interrupts one. The manifest has no `orientation` (WCAG 1.3.4) and `lang: 'en'`; its `theme_color` / `background_color` equal the light default `--bg` and `index.html`'s `theme-color`: update all three together.
- **Security headers** (`vercel.json`): strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self'` (no `data:` images), no external origins, `frame-ancestors 'none'`), `Permissions-Policy` allowing only the microphone, nosniff/referrer/COOP/HSTS, and cache headers (`/assets/*` immutable, `/sw.js` `no-cache`). `vite preview` applies the same rules (`vite.config.ts`, which understands only literal paths and `(.*)` in `source`), so E2E tests catch CSP violations. Vercel Web Analytics and Speed Insights (`<Analytics />`, `<SpeedInsights />` in `main.tsx`) are same-origin in production (`/_vercel/insights/*`, `/_vercel/speed-insights/*`): no CSP change; both are declared in the privacy notice (`privacy.analytics`). Don't add inline `<script>`/`<style>` to `index.html` or third-party origins (fonts, CDNs, analytics) without updating the CSP: the pre-render theme script is `public/theme-init.js` for this reason, and the Nunito font is self-hosted from `@fontsource/nunito` (imported in `main.tsx`, precached as `woff2`). React `style={...}` props are fine (applied via CSSOM).

## Layout and UI rules

- **Simplicity first.** Show only what the user needs at that moment; one clear action per screen, minimal controls, no visual clutter. Mobile-first.
- **Empathy.** Tone and feedback are warm and encouraging, never punishing: a wrong answer or an out-of-tune note is part of learning, not a failure. Suggestions (e.g. dropping to the previous level after repeated errors) are offered gently, not forced.
- **Colour roles.** Use only the semantic tokens in `src/index.css`, each with one meaning (the hues named here are the default palette's; the others keep the roles):
  - `accent` (blue) = actions, selection, focus and playback (primary buttons, chosen options, piano keys, chart of progress, the target note: guide band, tuner band and centre line, target key in the result strip, tolerance zone). Fills behind text and primary buttons use `accent`; focus outlines and the selection ring use `accent-text`; graphics (bars, points, set marks, sliders, the guide band and tolerance edges, the progress chart) use `accent-strong` (the light `accent` is too pale for them); the target/start keys use `accent-key` (piano keys stay white and black in every theme; their focus ring is neutral).
  - `secondary` (amber) = the user's own progress and voice, plus gentle hints: day-streak flame, sing stars, the voice (guide dot, volume ring, sung-note marker, tuner dot and trail), the level suggestion banner (its accept button stays `accent`, being an action; "Stay here" is neutral `muted`). Never for buttons or outcomes, nor to flag weaknesses (it is a reward/hint colour, not a warning).
  - `success` / `danger` = only the outcome of an answer or attempt and destructive actions (the tuner grades nothing: no `success`/`danger` there).
  - Neutrals (`bg`, `surface`, `surface-2`, `line`, `ink`, `muted`) for everything else.
- **Shape and surfaces** (tokens in `src/index.css`, class strings in `core/ui/components/styles.ts`). Radii: `rounded-chip` (14), `rounded-button` (20), `rounded-card` (28), `rounded-sheet` (32) and full. Surfaces are a 1 px `line` and `shadow-card`, never a dark outline. Only the one main action of a screen (Start, play, Next) has the gradient (`bg-brand`) and `shadow-main`. Hover and press are a light fill, never an accent border. What is selected takes `selectedClass`: a soft accent fill plus a 1.5 px ring. Labels are at least 12 px, controls at least 44 px. One face everywhere: bold for text, extra bold for titles.
- **The "?" bubble** (`HelpToggle`) explains an idea on demand: one or two short sentences, text only, never on a primary action and never the only source of something essential.
- **Exercises.** One frame for all: `ExerciseTopRow` (Home, score, Skip; no Stats or Settings), then `ExerciseColumns` with the question or the outcome, what is answered or shown, and one wide main action (`NextButton`, the record button). After the answer the outcome replaces the question; controls that no longer matter leave.
- **Short landscape** (`short-landscape:` variant, phones turned sideways): the main action of every screen must be visible without scrolling; lay sections side by side (Training: Start, with the setup beside it; exercises: `ExerciseColumns`; onboarding: voice cards on one row) rather than stacking them.
- **Less text, clearer UI.** Prefer layout, icons and state to words, and short labels to sentences. Add text only when those cannot carry the meaning: then one short line (a sentence at most), next to the control it explains, never a paragraph, a list of steps or a tutorial that must be followed (an optional one-tap action, such as hearing examples, is fine). Icon buttons whose meaning is not obvious (e.g. the sing hints) may carry a visible label of one or two words under the icon, since touch shows no tooltip. Keep every string short in every language (German is the longest). The accepted exceptions are legal text (the short privacy notice, `privacy.*`, opened from Settings) and the static presentation pages `/en/` and `/it/`, which are outside the app and describe it for search engines.

## Nested CLAUDE.md files

Each folder below has a `CLAUDE.md`, loaded when Claude Code works in it. A task that starts from `App.tsx` or the shell reads those of the areas it touches.

- `src/shell/`: home pager, tab bar, header, streak, Settings order
- `src/features/intervals/`: interval exercises and the `src/core/intervals/` model
- `src/core/intervals/`: pointer to the intervals file
- `src/features/functional/`: Degrees domain
- `src/features/voice/`: Voice section, range question
- `src/features/piano/`: free Piano
- `src/features/tuner/`: Tuner
- `src/features/onboarding/`: setup, range check, placement
- `src/features/stats/`: Stats sheet, reset
- `src/core/singing/`: neutral singing modules (SP-4)
- `src/core/audio/`: engine, microphone hook
- `src/core/i18n/`: dictionaries, plurals, note names
- `src/core/storage/`: interval keys, settings model
- `src/core/theme/`: palettes, logos
- `src/landing/`: presentation pages, SEO
- `src/test/`: component-test helpers
- `e2e/`: end-to-end tests

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (`ptrpiero/bears`), through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root, ADRs in `docs/decisions/` (not `docs/adr/`). See `docs/agents/domain.md`.
