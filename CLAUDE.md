# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Mobile-first PWA for interval ear training (React 19 + TypeScript + Vite + Tailwind 4). No backend: only settings persist, in `localStorage`. No audio files or audio libraries: all sound is synthesized with the Web Audio API. README.md has the feature overview (Answer / Sing / Voice / Piano modes) and Vercel deploy steps.

## Commands

```bash
npm run dev          # dev server on :5173 (add `-- --host` to test on a phone)
npm run build        # tsc -b && vite build (type-check is part of the build)
npm run lint         # ESLint
npm test             # Vitest, one run (node environment, src/**/*.test.ts only)
npx vitest run src/logic/question.test.ts          # single test file
npx vitest run -t "name fragment"                  # single test by name
```

The service worker is only registered in the production build (`npm run build && npm run preview`), not in `dev`. `scripts/generate-icons.mjs` regenerates the PNG icons from `public/favicon.svg` and requires Playwright.

## Language

Write commit messages and code (identifiers, comments, test names, log and error messages) in English. Only user-facing strings are localized, in both `it` and `en` in `src/i18n/translations.ts`. Existing Italian comments and test names may still be found: write new ones in English and translate the ones you touch.

## Definition of done

Before considering any change complete, run `npm run lint` and `npm test` (and `npm run build` when types or components changed) and fix every failure. When fixing a bug, add a regression test for it, keeping the testable logic in the pure modules.

## Architecture

- **Pure logic vs. UI split.** `src/logic/*` (intervals, levels, modes, question generation, voice ranges, singing/cents math, sung-note segmentation and attempt evaluation, sing scoring and session, passing scales, 88-key piano model and keyboard strips) and `src/audio/{pitch,midi,envelope,piano}.ts` are framework-free and unit-tested. Tests run in the `node` environment, so anything touching DOM or `AudioContext` (`audio/engine.ts`, `useMicPitch.ts`, components) is not covered by tests; keep testable logic in the pure modules. RNG is injectable (`Rng` in `logic/question.ts`) for deterministic tests.
- **State lives in `App.tsx`.** `AppContent` owns the current round, session stats, error streak, settings, and the microphone (`useMicPitch`). The mic is started on the "Start" tap (user gesture) and stopped on return to the start screen or page backgrounding. Mic frames reach `SingExercise` through a ref-registered `FrameHandler` rather than props/state, to avoid re-rendering per audio frame.
- **Practice = `choose` (answer buttons) or `sing` (mic).** `logic/modes.ts` maps practice + mode to playback direction; `poolKey()` in `App.tsx` identifies the question pool so changing it resets the previous-start de-duplication.
- **Sing levels** (`logic/levels.ts`) are a separate progression stored in `singLevel` / `singCustomIntervals`: 1 = unison + M2, 2 = + m2, m3, M3, 3 = + P4, P5, P8, 4 = all. Unison (`P1`, 0 semitones) exists only in singing (`CHOOSE_INTERVAL_IDS` excludes it from answers, listening levels and the listening custom list). With levels 1–4 the level decides the direction (`singDirections`: 1 ascending only; 2 ascending, plus descending once `DESCENDING_UNLOCK_RUN` rounds in a row scored ≥ 2 in the session; 3–4 both) and the direction chip is hidden; with `custom` the user's direction applies (`singPool`).
- **Audio engine** (`audio/engine.ts`): single lazily-created `AudioContext` + master gain, a `Set` of live voices for `stopAll`, and `unlockAudio` for mobile autoplay policy. Timbres are `sine | triangle | piano`; the piano voice (`audio/piano.ts`) reduces partials as polyphony grows to stay light on mobile.
- **Pitch detection and sing attempts**: YIN in `audio/pitch.ts`. The app plays the start note and the user sings **only the target note**. Mic permission is still asked on "Start", but an attempt is recorded only after the user taps the mic button, and ends on silence (`END_SILENCE_MS`) or a second tap; before that the user can listen and hum freely. `logic/attempt.ts` segments the voice into stable notes and compares the **last** note with the target, octave-folded (`evaluateAttempt`; earlier notes, e.g. the start note, are ignored); the grade depends only on the pitch error (`hit` = |error| ≤ tolerance, `close` ≤ `CLOSE_FACTOR` × tolerance). Feedback while singing: with `singGuide` (default) a vertical lane shows the target band and a dot following the voice (`guidePosition`, octave-folded so the band follows the user's octave); without it only the volume ring pulses. The result shows a keyboard strip (start, target, sung), the cents error against the tolerance and a button that plays the sung note then the right one.
- **Sing hints and scoring** (`logic/score.ts`, `logic/scale.ts`): icon-only hints — replay the start note (free), passing scale, live guide for this round (only when unguided), target note; "compare" also reveals the answer, so it counts as a hint. Points per round: 3 = right at the 1st attempt without hints, 2 = within 3 attempts without hints, 1 = right with hints, 0 = after the 3rd attempt, skipped or never right (`pointsFor`, `afterAttempt`, `afterHelp`). A round is recorded at its first hit, or with 0 points when left after at least one attempt; rounds left without attempts are not recorded. Stars (`secondary`) show the points still available, then those earned. The lower-level suggestion in singing is based on points (`isStruggling`: last `STRUGGLE_WINDOW` rounds ≤ `STRUGGLE_MAX_POINTS`), in listening on consecutive errors.
- **Home screen** is a two-page horizontal `scroll-snap` pager (`components/HomePager.tsx`): Training (`Start`) and Piano.
- **Settings persistence** (`storage.ts`): versioned (`SCHEMA_VERSION`, key `ear-training-intervalli:settings`), validated on load with `is*` type guards imported from the logic modules. When adding a setting, update the `Settings` type, `DEFAULT_SETTINGS`, the load-time validation, and bump/handle the schema version if the shape changes incompatibly.
- **Statistics** (`logic/stats.ts`, pure and tested): history aggregated per local day → practice → interval, as `[attempts, correct]` for `choose` and `[rounds, first, within3, helped]` for `sing` (totals expose `points` / `maxPoints`: listening scores 1 per right answer, singing 3/2/1), stored under its own key (`ear-training-intervalli:stats`, `STATS_VERSION`, bumped without migration when the shape changes) via `loadStats`/`saveStats` in `storage.ts`, so a reset never touches settings. `App.tsx` records every answered/sung round in `recordResult`; `components/Stats.tsx` (header button) shows day streak, totals, a 30-day cumulative chart of points (right answers / stars; hand-made SVG, no chart library) and per-interval score, with a reset behind `ConfirmDialog`.
- **i18n** (`src/i18n`): Italian and English dictionaries in `translations.ts`, `useI18n()` hook, language defaults to the browser's. `translations.test.ts` enforces that both dictionaries have identical keys and identical `{placeholder}` sets, so add every string to both languages.
- **PWA install** (`useInstallPrompt.ts`, `logic/install.ts`): the install button lives in the `Settings` modal (shown only when the browser offers `beforeinstallprompt` and the app is not already installed).
- **Security headers** (`vercel.json`): strict CSP (`script-src 'self'`, `style-src 'self'`, no external origins, `frame-ancestors 'none'`), `Permissions-Policy` allowing only the microphone, plus nosniff/referrer/COOP/HSTS. Don't add inline `<script>`/`<style>` to `index.html` or third-party origins (fonts, CDNs, analytics) without updating the CSP; the pre-render theme script lives in `public/theme-init.js` for this reason. React `style={...}` props are fine (applied via CSSOM).
- **Theme** (`theme.ts`): the stored preference is `system|light|dark`, but "system" is only the default and never shown as an option; the picker lives in the `Settings` modal and offers light/dark only, highlighting the effective theme. Language works the same way.

## Layout and UI rules

- **Simplicity first.** Show only what the user needs at that moment; one clear action per screen, minimal controls, no visual clutter. Mobile-first.
- **Empathy.** Tone and feedback are warm and encouraging, never punishing: a wrong answer or an out-of-tune note is part of learning, not a failure. Suggestions (e.g. dropping to the previous level after repeated errors) are offered gently, not forced.
- **Colour roles.** Use only the semantic tokens in `src/index.css`, each with one meaning: `accent` (blue) = actions, selection, focus and playback (primary buttons, chosen options, piano keys, chart of progress, the target note: guide band, target key in the result strip, tolerance zone); `secondary` (amber) = the user's own progress and voice, plus gentle hints: day-streak flame (pops when the streak grows), streak tile when it equals the record, sing stars, the voice in sing mode (guide dot, volume ring, sung-note marker), the lower-level suggestion banner (its accept button stays `accent`, being an action); `success` / `danger` = only the outcome of an answer or attempt and destructive actions. Don't use `secondary` for buttons or outcomes, nor to flag weaknesses (it is a reward/hint colour, not a warning). Neutrals (`bg`, `surface`, `surface-2`, `line`, `ink`, `muted`) for everything else.
- **Header.** Day streak (flame + number, from `currentStreak`), statistics button, settings button. There is a single streak (consecutive practice days); no in-session streak. Every setting or action (theme, language, install, sound, etc.) goes in the `Settings` modal.
- **No didactic descriptions.** Don't add explanatory captions, instructions or helper paragraphs to the interface. Labels are short; the UI should be self-explanatory through layout, icons and state. Apply this to both `it` and `en` strings in `src/i18n/translations.ts`.
