# Prompt: add functional test suites (E2E + component) and run them in CI

You are working in the `bears` repository: a mobile-first PWA for interval ear training (React 19, TypeScript, Vite 8, Tailwind 4, Vitest 5, no backend). Read `CLAUDE.md` first and follow it: English for code, comments, test names and commit messages; definition of done (`npm run lint`, `npm test`, `npm run build` must pass); no app behaviour changes unless this prompt asks for them.

Today the only tests are unit tests of the pure modules (`src/**/*.test.ts`, Vitest `node` environment, configured in `vite.config.ts`). There is no CI workflow (`.github/` does not exist). Your job is to add two new, separate functional suites and a CI workflow that runs every suite as its own job.

## Goal

| Suite | Tool | Where | Command | Covers |
|---|---|---|---|---|
| Unit (exists) | Vitest, `node` env | `src/**/*.test.ts` | `npm run test:unit` | pure logic |
| Component / integration (new, "B") | Vitest + Testing Library, `happy-dom` env | `src/**/*.test.tsx` | `npm run test:component` | `App.tsx` state machine and components, audio and mic mocked |
| End-to-end (new, "A") | `@playwright/test`, Chromium | `e2e/**/*.spec.ts` | `npm run test:e2e` | real production build: real audio engine, real pitch detection fed by a fake mic, layout, CSP, service worker |

`npm test` keeps working and runs unit + component (both Vitest projects). E2E is never run by `npm test`.

## Constraints

- **No changes to app behaviour.** Do not add test hooks, `data-testid`, globals or debug code to `src/` unless a scenario below cannot be done otherwise; if so, stop and explain before adding it. Query elements by role and accessible name (the app already has good ARIA: `role="tab"`, `radiogroup`, `status`, `alert`, `aria-label`s).
- **Deterministic tests.** No fixed sleeps (`waitForTimeout`) except where a real audio duration has to elapse, and then derive the wait from the app's constants (import them from `src/logic/*`). Use web-first assertions and `expect.poll`.
- **Language.** Fix the UI language in every test (seed `language: 'en'` in settings and set `locale: 'en-US'` in Playwright). Take strings from `src/i18n/translations.ts` (import the `en` dictionary) instead of hard-coding them, so copy changes do not break selectors.
- **Reuse the pure modules from Node.** Both suites may import `src/logic/*` and `src/storage.ts` (no `import.meta` in them). Build seeded `localStorage` values with the app's own functions: `saveSettings` / `saveStats` / `sanitizeSettings` accept a `StorageLike`, so write into a `Map`-backed fake storage and copy the entries into the page. Never hand-write the JSON envelopes.
- **Type-checking and lint.** New test code must be type-checked by `npm run build` (`tsc -b`) and linted by `npm run lint`. Give `e2e/` its own `tsconfig.e2e.json` (Node + DOM libs) and add it to the `references` of `tsconfig.json`; extend `eslint.config.js` with Node globals for `e2e/**` and `playwright.config.ts`.
- **Cloud sandbox note.** If you run in a Claude Code cloud container, Chromium is preinstalled at `/opt/pw-browsers/chromium` with Playwright 1.63.0: pin `@playwright/test` to `1.63.0` and do **not** run `npx playwright install` there. If the versions ever differ, support an optional `PW_CHROMIUM_PATH` env var in `playwright.config.ts` as `launchOptions.executablePath`.

## Suite B: component / integration tests (Vitest + Testing Library)

### Setup

1. Dev dependencies: `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `happy-dom`.
2. In `vite.config.ts`, replace the single `test` block with Vitest `projects`:
   - `unit`: `environment: 'node'`, `include: ['src/**/*.test.ts']` (unchanged behaviour);
   - `component`: `environment: 'happy-dom'`, `include: ['src/**/*.test.tsx']`, `setupFiles: ['src/test/setup.ts']`.
3. `src/test/setup.ts`: `@testing-library/jest-dom/vitest`, `cleanup` after each test, `localStorage.clear()` before each test, and the polyfills happy-dom lacks and the app uses: `window.matchMedia` (configurable `matches`, used by `theme.ts`, `HomePager.tsx`, `useInstallPrompt.ts`), `ResizeObserver` (`HomePager`, `Piano`), `Element.prototype.scrollTo`, `HTMLCanvasElement.prototype.getContext` returning a no-op 2D stub (`Tuner`), `requestAnimationFrame`. Add only what is actually needed.
4. Shared helpers in `src/test/`:
   - `seed.ts`: `seedSettings(patch)` / `seedStats(attempts)` built on `sanitizeSettings`, `saveSettings`, `recordAttempt`, `saveStats` (default patch: `onboarded: true`, `language: 'en'`).
   - `audio.ts`: `vi.mock('../audio/engine')` factory recording every `playInterval`, `playNote`, `playSequence`, `stopAll`, `unlockAudio` call; play functions resolve to a short duration.
   - `mic.ts`: `vi.mock('../audio/useMicPitch')` with a fake hook whose `start()` resolves `true` (or `false` with status `denied` when configured) and that exposes `emit(frequencyHz | null, level?)` to call the registered `onFrame` with `{ frequency, clarity: 1 }` and a controllable `time`. Drive time with fake timers and an explicit clock so `END_SILENCE_MS` (900 ms), `MIN_NOTE_MS` (250 ms) and `QUIET_AFTER_START_MS` (250 ms, in `SingExercise.tsx`) are crossed deterministically. Note that `SingExercise` reads `performance.now()` too: fake it consistently with `vi.useFakeTimers({ toFake: [..., 'performance'] })`.
   - Fixed questions: `vi.mock('../logic/question', ...)` keeping the real module but wrapping `generateQuestion` so a test can queue the next questions (interval, direction, `startMidi`, `endMidi`). This is what makes the target known before answering or singing.
5. Render `<App />` from `src/App.tsx` for flow tests; render single components only when a flow test would be much heavier.

### Scenarios (one `describe` per area; file names in brackets)

**Listening flow** [`src/App.listening.test.tsx`]
- Start plays the interval (engine mock receives `playInterval(start, end, direction)` of the queued question); a correct answer shows the success feedback naming the interval, records a `choose` attempt in `ear-training-intervalli:stats`, and the day-streak flame appears in the header with `1`.
- Wrong answer: feedback names the right interval and the chosen one.
- With `level: 2`, `ERROR_THRESHOLD` (3) wrong answers in a row show the "lower level" `SuggestionBanner` (`role="status"`); accepting sets `level: 1` and starts a new question; dismissing hides it and resets the count (it reappears only after 3 more misses).
- At level 1 no lower-level banner, ever.
- Level-up: with stats seeded so level 1 is mastered (`MASTERY_RULES.choose`: 10 results ≥ 80 % spanning 2 days), the "next level" banner appears only after the current round is answered, never before; "Stay here" hides it for the rest of the session; the lower-level banner wins when both apply.
- Changing a setting that changes the pool (e.g. level) during a round replaces the question without playing it.

**Singing flow** [`src/App.sing.test.tsx`]
- Start asks for the mic (fake `start` called once, inside the Start click) and plays only the start note (`playNote(startMidi)`).
- Hit at the 1st attempt without aids: 3 stars, round recorded with 3 points, "Next" focused.
- Miss then hit: 2 points. Three misses: round ends with 0 points.
- Any aid (target note, passing scale, live guide when unguided) or "compare" caps the round at 1 point; replaying the start note is free.
- A note outside tolerance but within `CLOSE_FACTOR` × tolerance is graded `close` and still counts as a miss.
- Octave folding: singing the target one octave lower is a hit.
- Silence only: no attempt is counted (`sing.noVoice`), stars unchanged.
- Leaving a round after ≥ 1 attempt and no hit records 0 points; leaving without attempts records nothing.
- Descending unlock at `singLevel: 2`: after `DESCENDING_UNLOCK_RUN` (3) rounds in a row with ≥ 2 points, descending questions become possible (assert through the pool passed to the wrapped `generateQuestion`).
- Struggle banner at `singLevel ≥ 2`: last `STRUGGLE_WINDOW` (4) rounds totalling ≤ `STRUGGLE_MAX_POINTS` (3) show the lower-level suggestion.
- Mic denied: fake `start` returns `false` with status `denied`; the `sing.micDenied` message is shown and the record button does nothing.

**Onboarding** [`src/components/Onboarding.test.tsx` or via `App`]
- Fresh storage shows onboarding instead of the home pager, header actions hidden.
- Pick a voice card, then an experience: `voices` and `level` / `singLevel` follow `levelsForExperience` (unsure/beginner → 1/1, intermediate → 2/2, advanced → 3/3); the home opens on the Training tab.
- Skip at the first step: defaults kept, `onboarded: true`. Skip at the experience step: the chosen voice is kept.
- Range check: with the fake mic, hold a low and a high note for `HOLD_MS` each; the voice comes from `voiceForRange`.
- Settings → "run the first setup again" shows onboarding again.

**Settings, themes, statistics** [`src/components/*.test.tsx`]
- Language switch re-renders in Italian and persists.
- Themes sheet: light/dark radio sets the `dark` class on `<html>`; palette sets `data-palette`; both persist.
- Custom level: choosing "Custom" opens `IntervalSheet`; you cannot go below `MIN_CUSTOM_INTERVALS`; reopening "Custom" while selected opens the sheet again.
- Statistics: totals and per-interval scores reflect seeded stats; reset asks for confirmation (`ConfirmDialog`), cancel keeps data, confirm clears stats and adaptive scores but not settings.

**Piano** [`src/components/Piano.test.tsx`]
- Pressing two keys shows both note names and the interval (`intervalBetween`, compound intervals as interval + octaves).
- After an exercise, going home and opening the Piano tab shows the "last question" chip; tapping it plays the question.

## Suite A: end-to-end tests (Playwright)

### Setup

1. Dev dependency `@playwright/test@1.63.0`. `playwright.config.ts` at the root:
   - `testDir: 'e2e'`, `fullyParallel: true`, `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 1 : 0`, reporter `list` locally and `[['github'], ['html', { open: 'never' }]]` in CI, `trace: 'retain-on-failure'`.
   - `webServer`: `npm run build && npm run preview -- --port 4173 --strictPort` (reuse an existing server locally), `baseURL` `http://localhost:4173`.
   - Chromium only, `locale: 'en-US'`, launch args `--autoplay-policy=no-user-gesture-required`. Do **not** set `bypassCSP`.
   - Projects: `phone` (a portrait phone device, e.g. Pixel 7), `phone-landscape` (the same device with a short landscape viewport, e.g. 915×412, matching the app's `short-landscape:` variant), `desktop`. Scenarios that are layout-independent run only on `phone` (use tags such as `@layout` and project `grep`/`grepInvert`).
2. **Mirror the production headers in `vite preview`.** In `vite.config.ts`, read `vercel.json` and set `preview.headers` from its `/(.*)` rule, removing `upgrade-insecure-requests` from the CSP and dropping `Strict-Transport-Security` (the preview runs on plain http://localhost). Comment why. The dev server stays as it is.
3. **Fixtures** in `e2e/fixtures.ts` (extend `test`):
   - `seed`: writes settings / stats / adaptive into `localStorage` with `page.addInitScript` before the first navigation, using the app's own `saveSettings` / `saveStats` on a `Map` storage (see Constraints). Default: `onboarded: true`, `language: 'en'`, `voices` fixed.
   - `seededRandom`: `addInitScript` replacing `Math.random` with a seeded PRNG (e.g. mulberry32), so question sequences are stable between runs. Do not rely on knowing the generated question from the seed: read it from the UI as described below.
   - `fakeVoice`: `addInitScript` replacing `navigator.mediaDevices.getUserMedia` with a function that creates its own `AudioContext`, an `OscillatorNode` (`sine`) → `GainNode` → `MediaStreamAudioDestinationNode`, and resolves with its `stream`. Expose `window.__fakeVoice = { sing(hz), silence(), deny() }` (gain 0 for silence; `deny()` makes the next call reject with `new DOMException('denied', 'NotAllowedError')`). The test side wraps it: `voice.sing(midiToFrequency(target))`, `voice.silence()`. This exercises the real `useMicPitch` → YIN (`detectPitch`, clarity ≥ 0.85) → `segmentNotes` → `evaluateAttempt` pipeline. Verify early, with a throwaway test, that a stream from one `AudioContext` feeds `createMediaStreamSource` in the app's other context in headless Chromium; if it does not, fall back to `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream --use-file-for-fake-audio-capture=<generated wav>` and adapt the scenarios.
   - `cspViolations`: collects `securitypolicyviolation` events (via `addInitScript` listener pushing to a window array) and console messages containing `Content Security Policy`; an `afterEach` fails the test if any were seen.
   - `pageErrors`: fails the test on any `pageerror`.
4. **Reading the target note.** The question is not shown before answering. In singing, after an attempt the result keyboard strip has `aria-label` `Keyboard: start {start}, target {target}, sung {sung}` (`sing.keys`, note names from `noteName`, e.g. `C#4`); parse it and convert back to MIDI with a helper built on the app's `noteName`. In listening, the feedback text (`exercise.was`) names the right interval after answering.
5. **Timing.** A sung note must last more than `MIN_NOTE_MS` after the `QUIET_AFTER_START_MS` window; the attempt ends `END_SILENCE_MS` after silence. Sing ≥ 600 ms, then `silence()`, then wait for the result with an expectation (not a sleep). Do not use `page.clock` in mic scenarios: the app times attempts with `performance.now()` and audio clocks.
6. **Selectors.** `getByRole('tab', { name: en['pager.tuner'] })`, `getByRole('button', { name: en['sing.record'] })`, etc. Keep them in small page-object helpers per screen (`e2e/pages/*.ts`) only if they are reused.

### Scenarios

**Smoke** [`e2e/smoke.spec.ts`] (all projects)
- App loads with no page errors and no CSP violations; the home opens on the Training tab; Tuner and Piano tabs switch pages.
- No horizontal overflow on any home page: `document.documentElement.scrollWidth <= window.innerWidth` (regression guard for the `sr-only` / `relative` panel rule in `CLAUDE.md`).
- `@layout` in `phone-landscape`: the main action of each screen is in the viewport without scrolling (`toBeInViewport()`): Start on Training, the start button on Tuner, the answer buttons and replay in a listening round, the record button in a singing round, the voice cards in onboarding.

**Onboarding** [`e2e/onboarding.spec.ts`]
- Fresh storage: onboarding → pick a voice → pick "intermediate" → home on Training; reload: onboarding not shown, settings persisted (`level` and `singLevel` 2).
- Range check with the fake voice: "Measure", hold a low note, then a high note, for longer than `HOLD_MS`; the suggested voice matches `voiceForRange` for those notes.

**Listening** [`e2e/listening.spec.ts`]
- Start → answer any button → feedback appears (success or danger) and names the interval; "Next" plays a new round; header shows the day-streak flame with `1` after the first answer; the Statistics sheet shows 1 attempt.

**Singing** [`e2e/singing.spec.ts`]
- Start (mic permission via the fake) → record → sing a fixed frequency and read the strip. If it was a hit by chance (deterministic with the seeded RNG, so pick a seed where it is not), take the next round. On a miss, read the target from the strip, record again and sing the target: graded hit, 2 stars, "Next" focused. (The 3-star path needs the target before the first attempt, so it lives in suite B.)
- Three wrong attempts: round ends with 0 stars.
- Octave folding: hitting the target an octave below counts as a hit.
- Mic denied (`deny()` before Start): the `sing.micDenied` message is visible; no crash.
- Recording stops on a second tap of the record button.

**Tuner** [`e2e/tuner.spec.ts`]
- Tap the start button; sing A4 (440 Hz): the note name shows `A4` and the tuner region (`aria-label` `pager.tuner`) has `data-status="in"`; 440·2^(−40/1200) gives `flat`, +40 cents gives `sharp` (default tolerance 25 cents; account for `TUNER_SMOOTHING` with `expect.poll`); silence → after `TUNER_HOLD_MS` the status becomes `stale`; switching to another tab stops the mic (the fake stream's track is stopped: expose its `readyState` through `__fakeVoice`).

**Piano** [`e2e/piano.spec.ts`]
- Tap two keys: the readout names both notes and the interval.
- After a listening round, go home, open Piano: the last-question chip is visible and tapping it plays (no error).

**Preferences** [`e2e/preferences.spec.ts`]
- Themes sheet: choose dark and each palette; `<html>` gets `dark` and `data-palette`; reload keeps them and there is no flash (the attribute is already set at `domcontentloaded`, applied by `public/theme-init.js`).
- Settings: switch language to Italian; the UI text changes and persists after reload.
- Statistics reset: cancel keeps data, confirm clears it; settings untouched.

**PWA** [`e2e/pwa.spec.ts`] (phone only)
- After the first load, wait for `navigator.serviceWorker.ready`, go offline with `context.setOffline(true)`, reload: the app renders and a listening round can be started.
- The manifest is served and valid JSON with the expected `name`.

## Scripts (`package.json`)

```json
"test": "vitest run",
"test:unit": "vitest run --project unit",
"test:component": "vitest run --project component",
"test:watch": "vitest",
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui"
```

Add `playwright-report/`, `test-results/` and `blob-report/` to `.gitignore`.

## CI (`.github/workflows/ci.yml`)

- Triggers: `pull_request` (all branches) and `push` to `main`, `develop`, `preview`. `concurrency` per ref with `cancel-in-progress: true`. `permissions: contents: read`.
- Node from `package.json` engines or 22, `actions/setup-node` with `cache: npm`, `npm ci` in every job.
- Separate jobs so each suite reports its own status on the PR:
  1. `lint`: `npm run lint`.
  2. `typecheck-build`: `npm run build`; upload `dist/` as an artifact.
  3. `unit`: `npm run test:unit`.
  4. `component`: `npm run test:component`.
  5. `e2e`: `needs: [typecheck-build]`; cache `~/.cache/ms-playwright` keyed on the Playwright version; `npx playwright install --with-deps chromium`; download `dist/` and run Playwright against `vite preview` without rebuilding (make `webServer.command` skip the build when `CI` and `dist/` exist, or use a separate `preview` command); upload `playwright-report/` and traces with `if: failure()` (`retention-days: 7`). Use `--shard` only if the suite grows past a few minutes.
- Pin actions to major versions (`actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4`, `actions/download-artifact@v4`, `actions/cache@v4`).

## Documentation

Update `CLAUDE.md`: the commands block (new scripts), the "Definition of done" (run `test:component` when components or `App.tsx` change and `test:e2e` before merging flows, layout, CSP or PWA changes; add a component or E2E regression test for UI bugs), and the architecture note that says components are not covered by tests. Add a short "Tests" section to `README.md`.

## Delivery

- Work in small commits: (1) Vitest projects + setup + helpers, (2) component scenarios, (3) Playwright config + fixtures + preview headers, (4) E2E scenarios, (5) CI workflow, (6) docs.
- Before finishing, run `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` and report the results honestly: which scenarios pass, which were dropped or changed and why (e.g. if the fake mic approach did not work), and the wall-clock time of each suite.
- Run the E2E suite at least 3 times in a row (`--repeat-each=3`) and fix any flaky test instead of adding retries or sleeps.
