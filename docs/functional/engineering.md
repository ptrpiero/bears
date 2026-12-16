# Functional ear training (#109): engineering feasibility review and technical breakdown

> Historical record of the epic's planning: paths are those of the code at the time of writing. The current layout is in [ADR 0001](../decisions/0001-source-layout.md).

Author: senior front-end engineer (fourth expert, after PM, musicologist-pedagogue and designer).
Base: `main` at `1d7b02b` (after the #110–#115 refactor). Every file, function and constant named here was checked
against that code. Nothing in the repository was changed. The scratch experiments are in
`eng-scratch/` (see Appendix).

**Assumptions** (stated, not asked):
- The epic's product-owner decisions are binding. Where the three inputs disagree, I give a technical recommendation and
  mark it **PO decision** when it is not mine to make.
- Phase 1 = PM scope (listening, major, levels 1–3 from the musicologist, varying cadences, key every round) plus the
  items I recommend pulling in because they cost little (see §2).
- "Domain logic" = `src/logic/{intervals,levels,modes,question,pool,adaptive,mastery,session,score,attempt,stats,scale,singing}.ts`.
  Shared infrastructure = `audio/*`, `i18n/*`, `theme.ts`, `logic/palettes.ts`, `logic/settings.ts` (the `Settings`
  type), `storage.ts` (`versionedStore`), presentational components (`Header`, `Modal`, `OptionSheet`, `SessionBar`,
  `SuggestionBanner`, `SaveNotice`, `Waveform`, `icons`), `HomePager`.

---

## 0. Summary

| Topic | Verdict |
|---|---|
| Polyphonic cadence playback | **Feasible with changes**: one new engine function (`playSchedule`) and a fix to the per-voice partial budget, which would otherwise thin out the later chords of a cadence scheduled up front. By-ear spike on real phones first. |
| Resolution with buttons lit in time | **Feasible**: a pure timeline gives segment times, the hook turns them into ≤ 10 timeouts per playback (no per-frame React state), offset by the output latency. |
| 4-tab pager | **Feasible with changes**: equal-width tabs truncate it/fr/de labels at 390 px (measured). Content-sized columns (`repeat(4, auto)`) + icon above a 12 px label fit all 6 languages down to 320 px with ≥ 10 px margin. The indicator must then be measured (refs, no state). |
| Stats domain switch | **Feasible**: `Stats.tsx` gets a second radiogroup and renders a functional section passed in by `App` (no functional import in `Stats`). |
| Shared streak | **Feasible, S**: move the day-key helpers to a neutral `logic/days.ts`, compute the streak over a set of day keys, `App` passes the union. |
| Reset of both domains | **Feasible, S**: the reset lives only in the Stats sheet (`Stats.tsx` → `store.resetStats`); Settings has no reset (the epic's "Settings / Stats" is inaccurate). Copy needs no change. |
| Own storage key | **Feasible, S**: `versionedStore<T>()` in `storage.ts` is generic and exported. One key, v1, empty migrations. Needs a per-answer log from v1 (mastery needs it). |
| Keys 1–7, compare mode, level-up in session | Feasible, S each once the loop exists. |
| Musicologist's mastery numbers | Feasible to code, but **they miss the PM's time target** at levels 2–3 (simulated): §1.10. |
| i18n | Feasible. Degree numerals are not dictionary entries. **Do not show key names** in phase 1: the locales' sharps-only note names would spell "A♯ major" for B♭ major. |
| PWA / CSP | Nothing new to precache, no CSP change. |
| Designer claim: short-landscape interval exercise | **Confirmed, and worse**: at 844×390 the sticky bottom bar covers the answer row, so **taps on the visible answers do nothing**, and Skip is fully below the fold. |
| Designer claim: Italian labels already cut with 3 tabs at 390 px | **Not confirmed**: 84/89 px and 85/89 px fit. They are cut with **4** equal tabs (84/60, 85/60). |

---

## 1. Feasibility review

### 1.1 Polyphonic cadence playback (`src/audio/engine.ts`)

**Today.** The engine has `playNote`, `playInterval` (2 notes; harmonic = same start, `HARMONIC_HEADROOM` 1.6),
`playSequence` (monophonic, every note scheduled up front with `sequenceTiming`), `startHeldNote` (piano keyboard,
`HELD_HEADROOM` 2) and `stopAll`. Each note is a `Voice` in the module's `voices` set. Piano voices get
`partialBudget()` partials (10, 7 when ≥ 4 voices are in the set, 4 when ≥ 8). Gains go through `peakGain(volume, n)`
→ `master` (0.8) → compressor (−12 dB, 4:1) → destination. There is no chord or multi-voice sequence API, and no
timing information for the UI beyond the returned total duration.

**Verdict: feasible with changes.**

1. **New generic function**, existing ones unchanged:
   ```ts
   export interface ScheduledNote { midi: number; at: number /* s from t0 */; duration: number /* held, s */; gain?: number /* relative, default 1 */ }
   export interface ScheduleResult { total: number /* s, last release included */; startsInMs: number /* until t0 reaches the speaker */ }
   export async function playSchedule(notes: readonly ScheduledNote[], options: Pick<PlayOptions, 'volume' | 'timbre'>): Promise<ScheduleResult>
   ```
   It calls `stopAll()`, `ensureRunning`, computes `t0 = currentTime + 0.06`, and calls the existing `scheduleNote` for
   each note with `peakGain(volume, 1) * gain`. Cadence, question note, resolution path (with its soft tonic triad)
   and compare playback all use it. The functional domain builds the `notes` in pure code (§1.2); the engine knows
   nothing about cadences.
2. **Fix the partial budget for up-front scheduling.** `partialBudget()` reads `voices.size` when a voice is *built*.
   A cadence scheduled in one go adds all its voices (16 for I–IV–V–I) before any of them sounds, so the third and
   fourth chords (the final tonic included) would get 4 partials instead of 7–10. The final chord is the one that
   matters most. Fix: a pure `overlapBudget(notes, releaseOf)` in `audio/envelope.ts` counts the notes sounding at
   each note's onset (release tails included) and maps it with the same thresholds. `scheduleNote` /
   `buildPianoSources` take an optional `maxPartials`. Unit tested in `envelope.test.ts`.
3. **Voice count and legato.** The musicologist wants legato chords and each chord released before the next. In the
   engine, `duration` is the key-down time and the release follows (`noteRelease`: piano 0.12–0.32 s by register,
   triangle 0.12 s). The timeline sets a chord's held time to `step − release`, so tails end at the next onset: at most
   4 voices plus 4 short tails, i.e. 7 partials per piano voice, about 40 oscillators. That is lighter than a
   multi-finger chord on the Piano page today.
4. **Gain staging.** The PM wants no audible clipping at the loudest volume. With per-voice gain 1/√4 (musicologist), 4
   voices in phase sum to at most 2× a single note's peak: at volume 1 that is 0.9·2·0.8 = 1.44 before the compressor
   (+3.2 dBFS), which the 4:1 compressor above −12 dB brings to about −8 dBFS. There is no hard clipping, but the
   compressor may pump. The question note is at "soprano level" (`gain` ≈ 0.5), so it is quieter than an
   interval-practice note. That is acceptable (the musicologist asks for equal loudness) but must be checked by ear.
5. **Phone speakers.** Cadence bass MIDI 43–61 (98–277 Hz; I verified the voicings: bass `T−12…T−5`, upper
   `T−1…T+14`, overall 43…80 for tonics 55…66) lies below most phone speakers' response. Piano and triangle carry it
   through harmonics. **Sine does not.** Options for users who chose `timbre: 'sine'`: play the cadence with
   `triangle` (musicologist), or double the bass an octave up. PO decision; the spike decides by ear.
6. **iOS constraints.** All existing infrastructure applies unchanged:
   - `unlockAudio()` runs in the Start gesture. Next, Cadence, Note, the answer tap and the resolution button are all
     gestures.
   - `setAudioSession('playback')` ignores the silent switch, and `useMicPitch` resets it after the Tuner.
   - `ensureRunning` handles the `interrupted` state.
   - `visibilitychange` calls `stopAll()` and suspends.

   The new risk is small: a 4–5 s scheduled sequence is cut when the app goes to the background, which is the
   intended behaviour. **Try on a real iPhone** (CLAUDE.md maintenance rule): playback after visiting the Tuner,
   after a phone call (`interrupted`), and in standalone mode.
7. **Test seam.** `src/test/audio.ts` mocks the engine with `satisfies typeof Engine`, so adding `playSchedule` fails
   the build until the mock has it (`vi.fn(async () => ({ total: FAKE_DURATION, startsInMs: 0 }))`). `engine.ts`
   stays E2E-only (0% coverage by design). Its pure parts (`overlapBudget`, timing) are unit tested.

**Spike first (SP-1):** a throwaway preview build that plays each cadence × position + note on tap. The musicologist and
2 testers check on an iPhone and an Android phone, on the speaker. Outputs: the variants kept, the tempo, the sine
decision, the gain of the question note.

### 1.2 Resolution playback with buttons lit in time

**Verdict: feasible.** Rule respected: per-frame data never goes into React state. Here the updates are per *step*: at
most about 10 per playback.

- **Pure timeline** (`functional/logic/timeline.ts`) returns `{ notes: ScheduledNote[]; segments: Segment[] }`, with
  `Segment = { part: 'cadence' | 'note' | 'resolution' | 'compare'; degree?: DegreeId; from: number; to: number }`.
  Constants come from the musicologist: chord 0.65 s, final chord 1.2 s, gap 0.9 s, note 1.0 s, path steps 0.3 s,
  final tonic 0.8 s plus a soft triad. Unit tested, including the musicologist's "note starts 0.9 s ± 0.05 after the
  final chord ends" (measured from the start of the release).
- **Hook** (`functional/app/useFunctionalPlayback.ts`) follows the token pattern of `app/usePlayback.ts`. After
  `playSchedule` resolves with `startsInMs`, it sets one `setTimeout` per segment boundary, which updates
  `sounding: { part, degree } | null`. A newer playback or `stop()` bumps the token and clears the timers.
  - `playing` (the Cadence/Note buttons' state) is derived from `sounding.part`.
  - The `DegreeRow` reads `sounding.degree` for the accent highlight.
- **Sync accuracy.** Timer jitter is about 4–16 ms, which is fine for 300 ms steps. Output latency matters more: up to
  100–200 ms with Bluetooth, and the Android speaker path often 30–80 ms. The engine adds
  `ctx.outputLatency ?? ctx.baseLatency ?? 0` to `startsInMs`. `getOutputTimestamp()` is an option if the spike shows
  drift.
- **Tests.**
  - Unit: segment times, path degrees, a pure `highlightPlan(segments, startsInMs)`.
  - Component: Testing Library must not fake `setTimeout`, and real timelines last seconds, so assert only the
    immediate state (first step highlighted right after the answer, the engine called with the path's MIDI notes) and
    that Next clears it.
  - E2E (real engine): `expect.poll` on the key's state, if the designer accepts exposing the sounding key as
    `aria-current="true"` (semantic, not a test hook). Otherwise the highlight timing stays a unit test plus a manual
    check.

### 1.3 Four-tab pager (`src/components/HomePager.tsx`)

`HomePager` already sizes the tablist, indicator and panels by `count` (`repeat(count, minmax(0, 1fr))`, indicator
width `1/count`, `translateX(progress*100%)`), so a 4th page entry works mechanically. Arrow keys, Home/End, swipe and
`inert` need no change. **The labels do not fit with equal columns**: measured in Chromium with the app font (§5.2):

| Layout | Labels cut |
|---|---|
| 3 tabs, today | none at 390, 360 or 320 px |
| 4 equal tabs, today's style (icon beside, 14 px) | it Accordatore and Allenamento, fr Accordeur and Exercices, de Stimmgerät at 390 px; it and de at 360 and 320 px |
| 4 equal tabs, designer's style (icon above, 12 px) | it Allenamento at 360 px (73/72; **the designer's "nothing cut at ≥ 360 px" fails**); it Accordatore and Allenamento, de Stimmgerät at 320 px |
| **4 content-sized tabs** (`repeat(4, auto)`), icon above, 12 px | **none**; worst margin 10 px (it at 320 px: 72/82, 73/83); narrowest tab ≈ 50 px ≥ 44 px |

**Verdict: feasible with changes.**
- Use content-sized columns; the free space is still shared equally because `auto` tracks stretch.
- Put the icon above the label (`flex-col`, `text-xs`) and keep `min-h-11`.
- The indicator can no longer be `width: 1/count`. In `onScroll`, interpolate `left`/`width` between the two
  neighbouring tabs' `offsetLeft`/`offsetWidth` and write them through the existing `indicator` ref: no React
  state, CSSOM only, CSP-safe.
- Add `onPageChange?(index)` (needed by the Stats sheet's initial domain, §1.4).
- `e2e/languages.spec.ts` keeps its "no truncation at 320 px" rule (count 3 → 4). The PM's FE1-01 criterion holds,
  and the designer's "ellipsis accepted at 320 px" is not needed.
- Existing E2E that list the 3 pages must be updated: `navigation.spec.ts` (`PAGES`, End → 4th page), `smoke.spec.ts`,
  `layout.spec.ts`, `languages.spec.ts`, `pages/home.ts`.

### 1.4 Stats sheet domain switch (`src/components/Stats.tsx`)

**Today.** `Stats({ openedAt, history, practice, onReset, onClose })` shows a practice radiogroup, tiles (`Tile`), the
empty card (`Empty`), `GrowthChart` and the per-interval list, then the reset button behind `ConfirmDialog`. The
button shows when `!isEmptyHistory(history)`.

**Verdict: feasible, M.**
- New props: `functional: { hasData: boolean; content: ReactNode }` and `initialDomain: 'intervals' | 'degrees'`.
  - `App` builds `content` with `<FunctionalStats …/>` from `src/functional/components`, so `Stats.tsx` imports no
    functional code and the two data sources stay separate (epic).
  - The existing practice radiogroup is shown only under Intervals.
- Reset button visible when `!isEmptyHistory(history) || functional.hasData`.
- Initial domain: "Degrees" when opened during a functional exercise or while the Degrees page is active (`App` tracks
  the page via `onPageChange`).
- Reuse: move `Tile`, `Card`, `Empty` (and later a generalised `GrowthChart(series, label)`) into a shared
  `components/statsParts.tsx`. `GrowthChart` hard-codes `stats.correct.${practice}` and the gradient id `stats-area`.
  Give it a `label` function and a `useId()` gradient id when it is reused (phase 2 if the chart is deferred).
- Component tests: empty and filled section, initial domain, switch, reset visibility with only functional data.

### 1.5 Shared day streak (`src/app/useDayStreak.ts`, `src/logic/stats.ts`)

**Today.** `useDayStreak(history)` computes `currentStreak(history, keyToDate(today))` from `logic/stats.ts`. It
refreshes `today` on results (`markDay`), on visibility, on focus and at midnight. `flamePops` grows when `dayStreak`
grows.

**Verdict: feasible, S.**
- New neutral module `src/logic/days.ts`: `dayKey`, `keyToDate`, `addDays`, `msUntilNextDay`, `isValidDayKey`
  (moved), plus `streakFromDays(days: ReadonlySet<string>, today: Date)`. The functional domain needs these day
  helpers too and must not import `logic/stats.ts`.
- `stats.ts` imports and re-exports them, so existing imports keep working, and adds `practiceDays(history): string[]`.
  `currentStreak` delegates to `streakFromDays`.
- `useDayStreak(days: ReadonlySet<string>)`. `App` memoises `new Set([...practiceDays(history),
  ...functional.practiceDays])` and calls `markDay(date)` for functional results too, so the flame pops for either
  domain.
- `useDayStreak` and the header never import functional logic, only day keys (epic). Existing streak tests keep
  passing; a unit test covers `streakFromDays`.

### 1.6 Statistics reset of both domains

- **Where it lives:** only in the Stats sheet. `Stats.tsx` → `ConfirmDialog` → `onReset` → `usePersistentState().resetStats`
  (`emptyHistory()` + `emptyScores(Date.now())`). `Settings.tsx` has no reset. The privacy notice refers to it
  through `{reset}`.
- **Verdict: feasible, S.** `App` passes `onReset={() => { store.resetStats(); functional.resetProgress(); }}`.
  `resetProgress` is pure (`functional/logic/data.ts`): it clears history, the recent log and adaptive scores, and
  **keeps the chosen level** (PM Q3 and designer: a preference, like the interval levels in Settings).
- Copy: "Reset all statistics?" and `privacy.storage` ("clears statistics and progress") already cover both domains in
  all 6 languages. No change.

### 1.7 Separate storage key with versioning (`src/storage.ts`)

**Today** (after #111): `versionedStore<T>(spec)` gives `load`/`save` with `migrate()`, `read`/`write` envelopes,
`sanitize`, `empty` and `onUnknownVersion`. `load` never throws; `save` returns false on quota or blocked storage.
`usePersistentState` saves in effects and shows `SaveNotice` once via a private `checkSaved`.

**Verdict: feasible, S.**
- `src/functional/storage.ts`: `FUNCTIONAL_KEY = 'ear-training-intervalli:functional'` (old prefix kept on purpose,
  as for the others), `FUNCTIONAL_VERSION = 1`, `FUNCTIONAL_MIGRATIONS = {}`,
  `read: (s) => s.data, write: (d) => ({ data: d })`, `sanitize: sanitizeFunctionalData`, `empty: emptyFunctionalData`.
- **SaveNotice:** lift the save-notice state out of `usePersistentState` into a tiny `app/useSaveNotice.ts` (or export
  `checkSaved`), so the functional store reports failures to the same notice. Small refactor, no behaviour change.
- **Shape v1:**
  ```ts
  type Mode = 'major' | 'minor';                 // key quality, from v1 (PM R6)
  type QuestionKind = 'degree' | 'melody' | 'chord';
  type DegreeId = '1' | 'b2' | '2' | 'b3' | '3' | '4' | '#4' | '5' | 'b6' | '6' | 'b7' | '7';  // relative to major (musicologist)
  type Tally = [attempts: number, correct: number];
  interface FunctionalData {
    level: FunctionalLevel;                                                              // preference, kept by the reset
    history: { days: Record<string /* YYYY-MM-DD */, Partial<Record<Mode, Partial<Record<QuestionKind, Partial<Record<DegreeId, Tally>>>>>>> };
    recent: Array<[mode: Mode, level: number, asked: DegreeId, answered: DegreeId]>;     // newest last, capped (200)
    adaptive?: …                                                                          // phase 2: optional field, no version bump needed
  }
  ```
  The `recent` log is required by the musicologist's mastery rule: recall over the last 8 times a degree was asked,
  precision over the last 8 times it was *answered*, and "≥ 20 answers in the level". None of these can be computed
  from day-aggregated tallies like the interval `StatsHistory`.
- **Sanitize field by field:**
  - an invalid `level` falls back to 1 without touching the history;
  - invalid day keys (`isValidDayKey`) and tallies are dropped one by one;
  - `recent` entries with unknown ids are filtered.
- **Size:** a year of daily use is about 30 KB worst case, plus about 4 KB for `recent`. One `setItem` per answer is fine.
- Unit tests in `src/functional/storage.test.ts` with a `Map`-backed `StorageLike`:
  - round trip;
  - partial or garbage data repaired;
  - unknown or future version → empty;
  - a failing `setItem` → `false`;
  - the existing keys untouched (loading old data alone works and the functional key starts empty).

### 1.8 Keyboard shortcuts 1–7

**Feasible, S.** `onKeyDown` on the exercise `<section>`:
- ignore `repeat`, `isComposing` and modifier keys;
- `e.key` `'1'…'7'` maps to the diatonic degree;
- only degrees of the level act; an answered round plays the compare instead.

The header sheets render at `App` level, outside the section, so their key events never reach it: WCAG 2.1.4's "only
while focused" holds by construction. Component test with `user.keyboard('5')`. PM: out of phase 1; designer: Could.
→ Phase 2, or a stretch item at the end of phase 1.

### 1.9 Compare mode (tap any degree after the answer)

**Feasible, S** once resolution playback exists: same `playSchedule`, with the tapped degree's note in the round's key
and register, optionally plus its path.
- `onDegree(d)`: answered ? `playCompare(d)` : `answer(d)`. The guard sits in the handler, with a component test that
  stats, session totals and the recent log do not change.
- a11y: the group is renamed "Listen to the degrees", the keys stay enabled with `text-muted` (no 45% opacity), and
  focus still goes to Next.

### 1.10 Mastery and adaptivity rules (musicologist §5)

**Feasible to implement**, with one product conflict on the numbers. I simulated the rule: uniform degree pick, errors
spread over the other degrees, 2000 runs, ~10 s per round (`eng-scratch/mastery-sim.cjs`).

| Rule | Level (degrees) | User 85% right: median (p90) | User 90% right: median (p90) |
|---|---|---|---|
| Musicologist (recall ≥ 7/8, precision ≥ 6/8, ≥ 20 answers) | 1 (3) | 8 min (17) | 6 min (10) |
| | 2 (5) | **21 min (50)** | 13 min (23) |
| | 3 (7) | **46 min (123)** | 22 min (44) |
| Lighter (recall ≥ 6/8, same precision) | 1 / 2 / 3 | 6 / 12 / 19 min | 5 / 10 / 16 min |

- The PM's constraint ("85% → offer within ~10–15 min") holds with the musicologist's numbers **only at level 1**.
  Recommendation: put the numbers in `functional/logic/mastery.ts` as named constants. Start phase 1 with recall
  6/8, precision 6/8, ≥ 20 answers, and tune them after FE1-17. **PO decision** (pedagogue and PM).
- The precision rule (stops "always answer 5") is cheap with the `recent` log. Unit test as in the musicologist's US-7.
- **Adaptive EMA + confusion memory** (US-8): feasible. A pure scheduler with an injected `Rng` and a small queue of
  pending contrasts (y then x within 3–5 rounds), within the "≤ 2 in a row" rule. It duplicates about 150 lines of
  `logic/adaptive.ts` (accepted by the epic). **M.** Its effect cannot be seen in a 30-minute test with 3–7 items
  (PM) → phase 2. The v1 `recent` log means phase 2 starts with data.
- Phase 1 uses a balanced pick: no degree more than twice in a row, never the same MIDI note twice. Unit tested over
  seeded runs.

### 1.11 Level-up suggestion within a session

**Feasible, M.**
- `functional/logic/mastery.ts`: `isLevelMastered(recent, level)`, `pickFunctionalSuggestion(lower, up, roundDone)`.
  The rule is copied, not imported (epic).
- The hook evaluates after each answer and shows the next level only when the round is answered.
- "Stay here" is kept in memory as a set of declined levels (reset on reload), as `useLevelSuggestion` does.
- Reuse `SuggestionBanner`, whose prop type `LevelSuggestion` comes from `logic/mastery.ts` with
  `LevelNumber = 1|2|3|4`. Change it to a structural `{ kind: 'down' | 'up'; level: number }`: a one-line touch, and
  functional levels go up to 8.
- **Level down** (musicologist US-9: ≥ 5 wrong of the last 8, level ≥ 2): the same log, S. PM puts it in phase 2.
  Technically it is nearly free once the banner exists (§2).

### 1.12 i18n

- **Degree labels are numerals rendered as text, not dictionary entries.** Keys like `functional.degree.5 = "5"` would
  be identical in all 6 languages and fill `translations.test.ts`'s `SHARED` allowlists.
  - Accessible names use templates: `functional.degree` "Degree {n}" (it "Grado {n}", de "Stufe {n}"…).
  - Phase 2 needs one template per accidental (`functional.degree.flat` "Degree flat {n}",
    `functional.degree.sharp`), because word order differs by language ("Grado 3 bemolle").
  - The ♭/♯ glyphs stay `aria-hidden`.
- **Fonts:** the self-hosted Nunito is the `latin` subset (`@fontsource/nunito/latin-700.css`). It does not cover
  ♭ U+266D, ♯ U+266F or the combining caret U+0302, so they render in a fallback font. ♯ already does so in note names
  today. The combining caret over a fallback-font digit can be misplaced → keep the caret off the button faces
  (designer) and, if wanted, use an SVG caret. Check on the three engines.
- **Key names: do not show them in phase 1.** The designer's A5 line "B in C major" uses `noteName()`, whose locales
  are 12 *sharp* names, so the F, B♭, E♭, A♭, D♭ keys would read "A♯ major", "D♯ major"…, and in German "B-Dur" means
  B♭. Correct key names need a per-locale key-spelling table. The musicologist also advises against showing tonic
  names. This also removes 6 × 2 strings.
- **Plurals:** no new countable strings in phase 1. Reuse `stats.correct.choose` ("{n} correct") for a future chart;
  every count goes through `t.plural` (never `n === 1`).
- **SHARED allowlist entries needed:** fr "Cadence"/"Note", de "Note" if chosen. The "buttons for different actions start
  with different words" test should get Cadence and Note added.
- Tab label `pager.degrees` (designer: Degrees / Gradi / Grados / Graus / Degrés / Stufen). All fit with
  content-sized columns.

### 1.13 Accessibility

All feasible with existing patterns:
- polite `aria-live` feedback region (as `Exercise.tsx`), with the visible result selected by `:not([aria-live])` in
  tests;
- `autoPlay` off → `played: false`, focus on Note;
- focus on Next after the answer;
- empty degree slots `aria-hidden` and not buttons;
- the sr suffixes `answers.correctSuffix` / `answers.wrongSuffix`;
- outcome never shown by colour alone (check/cross icons);
- reduced motion through `motion-safe:` / `motion-reduce:`, as today.

Two choices:
- The designer moves focus to **Note on every new round, also with autoPlay on**. That differs from the interval
  exercise, which is fine inside the functional domain.
- The resolution **auto-plays only with autoPlay on** (PM), so it does not talk over the live-region announcement for
  screen-reader users.

### 1.14 Offline, PWA and CSP

- Nothing new to precache: all audio is synthesized, and the new code is in the JS bundle, matched by
  `globPatterns: ['**/*.{js,…}']` in `vite.config.ts`. No lazy chunk is needed: the domain is small. If one is added
  later, it is precached by the same glob.
- `UpdateNotice hidden` must also cover the functional exercise (`hidden={exerciseActive}` in `App.tsx`).
- CSP unchanged. Inline SVG icons in JSX, React `style` props and ref-written `style` (indicator, highlight) are CSSOM
  and allowed. No inline `<script>`/`<style>`, no new origin.
- E2E: extend `e2e/pwa.spec.ts` ("works offline once the service worker is ready") with a functional round offline.

### 1.15 Short-landscape exercise layout (designer §9)

**Feasible, M.**
- `short-landscape:grid short-landscape:grid-cols-[5fr_7fr]`: left = SessionBar + card; right = `DegreeRow`
  (`flex-1`, keys `h-full`, min 44 px) + feedback + Next/Skip at `min-h-13`.
- A `min-h-0` chain from `main` down so nothing scrolls, and **no sticky bar** in this variant: §5.1 shows why
  the sticky pattern breaks in short columns.
- E2E `@landscape` at 844×390 and 667×375 (`test.use({ viewport })`) with `toBeInViewport({ ratio: 1 })` **plus** the
  `expectNotCovered` helper from `layout.spec.ts`. The existing smoke test misses the interval bug because
  `toBeInViewport` is geometric only.

---

## 2. Conflicts between the three inputs (and the epic)

| # | Conflict | Technical view | Recommendation |
|---|---|---|---|
| C1 | Epic phase 1 "one cadence" vs PO "cadences vary" | Variation is pure logic, ~0 extra cost | Vary from phase 1 (3 cadences × 2 positions), as PM and musicologist say |
| C2 | Cadence every round (musicologist, PM) vs only on key change (designer A3 option) | If the key changes every round, the two are the same | Cadence and key change **every round**. **Drop the "New key" pill**: it would always be on, so it carries no information, and it saves a string and an accessible-name variant |
| C3 | Key exclusion: PM "≠ previous key" vs musicologist "≠ previous and not ±1 semitone" | Same function, one more filter | Musicologist's rule (a superset) |
| C4 | Compare mode: PM phase 2 (FE2-07), musicologist phase 1 (US-5), designer Should P1 | S once resolution exists, but it changes the post-answer key states (enabled, no opacity) and the group name. Adding it later means redoing those states and their tests | **Include in phase 1, on demand only** (tap a key; no automatic second path, which would lengthen rounds). PO decision |
| C5 | Adaptivity in phase 1: musicologist yes (US-8 with confusion memory), PM no | M; effect not observable in the test | **Phase 2**, but store the `recent` log from v1 so it starts with data |
| C6 | Level down in phase 1: musicologist yes (US-9), designer yes (US-12), PM phase 2 | S with the `recent` log and the existing banner | Include in phase 1 if the PM agrees (cheap); otherwise phase 2 |
| C7 | Mastery numbers (musicologist) vs PM's 10–15 min constraint | Simulation: levels 2–3 take a median 21–46 min at 85% | Named constants; start at recall 6/8. PO decision |
| C8 | Tab labels: PM "no truncation at 320 px in all 6 languages" vs designer "ellipsis accepted at 320 px", and the designer's "nothing cut at ≥ 360 px" fails with equal tabs (it 73/72) | Content-sized columns fit everything, keeping today's test rule | Content-sized columns + icon above + 12 px |
| C9 | Rename "Training" → "Intervals" (designer A7) | Not needed for fit once columns are content-sized; a pure copy change any time | Not in phase 1 (keeps the 6 locales and the presentation pages stable) |
| C10 | Pager after a functional exercise: designer "reopen on Degrees" vs epic "keeps opening on Training" (also the `HomePager` comment and CLAUDE.md) | Trivial either way (`initialPage` from the last domain) | **PO decision.** If accepted: app start still opens on Training, coming back from Degrees reopens on Degrees; update CLAUDE.md and `navigation.spec.ts` |
| C11 | Feedback text: designer A5 "B in C major", musicologist "nothing written, no tonic names", PM "right/wrong + correct degree" | The live region needs text. Key names would be misspelt with sharps-only locales (§1.12) | "Correct! It was 7" / "Not quite. It was 3" + "You chose 4". **No note/key line** |
| C12 | Resolution: musicologist "after every answer", designer "plays once by itself", PM "with autoPlay on" | autoPlay off = screen-reader mode | Auto only with autoPlay on; always replayable from the button |
| C13 | Stats phase 1: PM minimal (no chart, no best day) vs designer tiles + 30-day chart + best day | The chart needs `GrowthChart` generalised; tiles and best day are small own functions | Phase 1: tiles (Questions, Accuracy, Best day) + "By degree". Chart: phase 2 |
| C14 | Digit shortcuts: PM out, designer Could | S | Phase 2 or stretch |
| C15 | Sine timbre: musicologist "use triangle for the cadence", PM "existing settings apply as they are" | One line in the functional playback hook | Spike decides; if sine is inaudible on phones, override the cadence only |
| C16 | Note duration: musicologist fixed timings vs the user's `noteDuration` setting (0.4–2 s) | Either way | Cadence tempo fixed (functional constants), question note = `noteDuration` (default 0.9 ≈ the musicologist's 1.0 s) |
| C17 | Designer: playback stops when "a sheet opens" | The interval exercise does not do this today | Keep today's behaviour in both domains (consistency); revisit after the test |
| C18 | Musicologist table: I–V7–I "pitch classes 1 2 3 4 5 7" | The voicings omit the fifth of V7 (degree 2): the classes heard are 1 3 4 5 7 (`eng-scratch/voicings.cjs`) | Content fix only; 4 and 7 are both present, so the key stays clear |
| C19 | Epic: reset "Settings / Stats" | Only Stats has a reset | Nothing to build in Settings |

---

## 3. Proposed module structure

### 3.1 New folder `src/functional/` (imports nothing from interval domain logic; the interval domain imports nothing from it)

```
src/functional/
  logic/                      pure, unit-tested (node), injectable Rng, no React
    degrees.ts                DegreeId, DIATONIC / CHROMATIC ids, semitone offsets, isDegreeId, numeral + accidental parts
    keys.ts                   Mode, TONIC_MIN 55 / TONIC_MAX 66, pickTonic(previous, rng) (≠ previous, ≠ ±1)
    cadences.ts               CADENCES (id, mode, positions A/B as offset chords), pickCadence(rng), voiceCadence(c, pos, tonic) → MIDI chords
    levels.ts                 FUNCTIONAL_LEVELS {1: 1 3 5; 2: 1–5; 3: 1–7} + register 'narrow' | 'wide', isFunctionalLevel
    question.ts               FunctionalQuestion {mode, kind:'degree', tonic, cadenceId, position, degree, midi}; generateFunctionalQuestion({level, previous, recent, range, rng})
    resolution.ts             resolutionPath(degree, midi, tonic, mode) → [{degree, midi}] (+ final triad)
    timeline.ts               cadence / question / resolution / compare → {notes, segments}; timing constants; highlightPlan
    evaluate.ts               isCorrect(question, answer) (degree identity = octave-folded)
    stats.ts                  recordAnswer, totals, perDegree, bestDay, practisedDays, sanitizeHistory
    mastery.ts                MASTERY constants, isLevelMastered (recall + precision + min answers), isStruggling, pickSuggestion
    data.ts                   FunctionalData, emptyFunctionalData, sanitizeFunctionalData, appendRecent (cap), resetProgress (keeps level)
    adaptive.ts               phase 2: per-degree EMA + confusion memory
  storage.ts                  FUNCTIONAL_KEY 'ear-training-intervalli:functional', FUNCTIONAL_VERSION 1, FUNCTIONAL_MIGRATIONS {}, load/save via versionedStore
  app/
    useFunctionalStore.ts     load once, save on change → shared save notice; recordAnswer, setLevel, resetProgress, practisedDays
    round.ts                  reducer: new / answer / cadenceHeard / home
    useFunctionalPlayback.ts  playRound / playCadence / playNote / playResolution / playCompare via engine.playSchedule; `sounding` from segment timers; stop
    useFunctionalTraining.ts  composes round, session totals, suggestion, handlers (start, next, skip, answer, compare, accept/dismiss, home)
  components/
    FunctionalStart.tsx       Start circle (same look as Training) + level chip → OptionSheet; short-landscape side by side
    FunctionalExercise.tsx    SessionBar, SuggestionBanner, card (Cadence + Note), DegreeRow, feedback live region, Next/Skip; short-landscape grid
    DegreeRow.tsx             7 slots (12 in phase 2), states idle/correct/wrong/muted/sounding, empty slots aria-hidden
    FunctionalStats.tsx       section content for the Stats sheet (tiles, By degree)
```

Allowed imports from `src/functional/**`:
- `audio/engine`, `audio/midi`;
- `i18n/*`;
- `storage.ts` (`versionedStore`, `Migrations`, `StorageLike`);
- `logic/days.ts`;
- `logic/settings.ts` (type `Settings`: volume, timbre, autoPlay, noteDuration);
- shared components and icons.

**Enforce it in `eslint.config.js`** with `no-restricted-imports`:
- for `src/functional/**`, forbid `**/logic/{intervals,levels,modes,question,pool,adaptive,mastery,session,score,attempt,stats,scale,singing}`;
- for `src/{logic,app,components}/**`, forbid `**/functional/**`.

`App.tsx` is the only bridge.

### 3.2 Touch points in existing code (each one and why)

| File | Change | Why |
|---|---|---|
| `src/audio/engine.ts` | `playSchedule()`; optional `maxPartials` through `scheduleNote` / `buildPianoSources`; `startsInMs` with output latency | Chords and sequences of chords; partial budget for up-front scheduling; UI sync |
| `src/audio/envelope.ts` (+ test) | `overlapBudget`, `scheduleTotal` (pure) | Unit-testable engine policy |
| `src/test/audio.ts` | Mock `playSchedule` | `satisfies typeof Engine` |
| `src/logic/days.ts` (new) + `src/logic/stats.ts` | Move day helpers, add `streakFromDays`, `practiceDays`; re-export | Neutral day keys for both domains |
| `src/app/useDayStreak.ts` | Takes a `ReadonlySet<string>` of days | Union of both domains |
| `src/app/usePersistentState.ts` (+ `app/useSaveNotice.ts`) | Share the save-notice state | `SaveNotice` for a failed functional save |
| `src/App.tsx` | Functional store and training hooks; 4th `pages` entry; render `FunctionalExercise`; `exerciseActive` for `Header onHome`, `UpdateNotice hidden` and bottom padding; Stats props (`functional`, `initialDomain`, combined `onReset`); streak union; active page from `onPageChange` | The only bridge between the domains |
| `src/components/HomePager.tsx` | Content-sized columns, icon above, 12 px; measured indicator; `onPageChange` | 4 labels fit; Stats initial domain |
| `src/components/Stats.tsx` (+ `statsParts.tsx`) | Domain radiogroup, functional section slot, reset visibility; extract `Tile`/`Card`/`Empty` | Functional section without importing functional logic |
| `src/components/SuggestionBanner.tsx`, `SessionBar.tsx` | Structural prop types (`level: number`, local `SessionScore`) | Reuse without the interval `LevelNumber` / `SessionTotals` types |
| `src/components/icons.tsx` | `DegreeIcon`, `CadenceIcon`, `NoteIcon` | Tab and play buttons |
| `src/i18n/locales/*.ts` (6), `translations.test.ts` | `pager.degrees`, `functional.*`, `stats.section*`, `stats.byDegree`, `stats.degreeValue`; SHARED and actions lists | Six languages |
| `eslint.config.js` | Boundary rule | Keeps the separation |
| `src/test/setup.ts`, new `src/test/functional.ts`, `seed.ts`, `app.tsx` | Wrap `generateFunctionalQuestion` with a queue (`functionalQuestions.push(fq('5', …))`); `seedFunctional()` built with `recordAnswer` + `saveFunctional`; `degreesStart()`, `degreeKey(n)` helpers | Component tests by role and name, data from the app's own functions |
| `e2e/fixtures.ts`, `e2e/pages/home.ts`, new `e2e/pages/degrees.ts` | `seed({ functional })`; Degrees panel and Start; DegreeRow locators | E2E |
| `e2e/{navigation,smoke,layout,languages}.spec.ts` | 4 pages / tabs | Existing assertions list 3 |
| `CLAUDE.md`, `README.md` | Map, the separation rule, the new key, the new test helpers | Docs (presentation pages after the test, PM FE2-08) |

Untouched: the interval logic modules, `Exercise.tsx`, `AnswerButtons.tsx`, `Start.tsx`, `app/round.ts`,
`usePlayback.ts`, `useLevelSuggestion.ts`, the three existing storage keys and their shapes, `Settings`
(no new setting), `Onboarding`, `public/theme-init.js`, `vercel.json`, `vite.config.ts`.

---

## 4. Technical breakdown into stories

Sizes: S ≈ 1–2 days, M ≈ 3–5 days, L ≈ a week or more, tests included. Every story's DoD: `npm run lint`, `npm test`,
`npm run build`. `npm run test:e2e` when flows, layout or the PWA change. New and changed E2E pass
`--repeat-each=3` on all projects. PM IDs in brackets.

### Spikes (do first, in parallel)

| ID | Spike | Output | Size |
|---|---|---|---|
| **SP-1** | **Cadence audio by ear** [FE1-03]: `playSchedule` + the pure cadence timeline on a throwaway preview build with one "play cadence + note" button per variant. iPhone (Safari and installed PWA) + Android, on the speaker, at volume 100% and default | Variants kept; tempo; sine decision (C15); question-note gain; overlap/partials OK; no pumping. **Gate for all UI work** | M |
| **SP-2** | **Pager with 4 content-sized tabs**: implement `HomePager` columns + measured indicator, run `languages.spec` at 320 px on 4 tabs (stub 4th page in a branch) | Confirms §1.3 on CI's Chromium (commit 249244f shows CI lays text out a few px wider) | S |
| SP-3 | Mastery numbers (done here, §1.10) | PO picks the constants | — |

### Phase 1: listening probe

| ID | Story | Scope and files | Tests | Deps | Size | Risks |
|---|---|---|---|---|---|---|
| E1-01 | Neutral day keys + streak over day sets (refactor) | `logic/days.ts` (new), `logic/stats.ts`, `app/useDayStreak.ts`, `App.tsx` (passes `practiceDays(history)`) | Unit: `days.test.ts` (`streakFromDays`, DST, gap). Existing streak component tests unchanged | — | S | none |
| E1-02 | Engine: `playSchedule`, per-note partial budget, latency-aware start [FE1-03] | `audio/engine.ts`, `audio/envelope.ts`, `test/audio.ts` | Unit: `envelope.test.ts` (overlap budget, totals). E2E comes with E1-07 | SP-1 | M | Budget thresholds by ear |
| E1-03 | Functional pure logic [FE1-04, FE1-08 content] | `functional/logic/{degrees,keys,cadences,levels,question,resolution,timeline,evaluate}.ts` | Unit (seeded `Rng`): the musicologist's US-1..US-4 criteria (cadence ≥ 20% over 300 rounds; positions; 4 and 7 present; bass/upper ranges; gap 0.9 ± 0.05 s; tonic ≠ prev and ±1; every pitch class ≥ 5% over 600; tonic 55–66; level sets; narrow positions incl. 1@0/+12, 5@−5/+7; never the same MIDI twice; ≤ 2 same degree; resolution paths) | — | M–L | none (pure) |
| E1-04 | Functional data, storage key, store hook, SaveNotice [FE1-02] | `functional/logic/{data,stats}.ts`, `functional/storage.ts`, `functional/app/useFunctionalStore.ts`, `app/useSaveNotice.ts`, `usePersistentState.ts`, `test/seed.ts`, `e2e/fixtures.ts` | Unit: storage round trip, field-by-field repair, unknown/future version, failing save, old keys alone load, `resetProgress` keeps the level. Component: a failing functional save shows `SaveNotice` (storage spy) | E1-01 | M | Shape completeness (mode and kind from v1, R6) |
| E1-05 | 4th pager page + tab layout [FE1-01] | `HomePager.tsx`, `App.tsx` (page entry, empty start page first), `icons.tsx`, `pager.degrees` × 6, E2E page objects | Component: tab by role/name, opens on Training. E2E `@layout`: `navigation.spec` (arrows/Home/End/swipe/inert over 4), `languages.spec` (4 tabs, 6 languages, 320 px), `smoke` / `layout` lists; `@landscape` Start visible | SP-2 | M | Indicator measuring on resize/rotation (ResizeObserver already there) |
| E1-06 | Start page and level picker [FE1-08] | `FunctionalStart.tsx` | Component: chip shows level; sheet lists 3 levels with degree hints; pick persists in the functional key (not in settings); audio unsupported → alert. E2E `@landscape`: Start visible | E1-04, E1-05 | S | — |
| E1-07 | Exercise loop [FE1-05, FE1-06, FE1-14 basics] | `functional/app/{round,useFunctionalPlayback,useFunctionalTraining}.ts`, `FunctionalExercise.tsx`, `DegreeRow.tsx`, `App.tsx` (`exerciseActive`), `test/functional.ts`, `setup.ts` | Component (`renderApp()`, queued questions): start plays cadence+note (`engine.playSchedule` called with the cadence notes); answer right/wrong records once, buttons state, feedback (visible `:not([aria-live])` + live region); Next/Skip; Home stops audio (`engine.stopAll`) and records nothing; autoPlay off: nothing played, focus on Note; first Note tap plays the cadence when unheard; replays change no stats or totals; empty slots not in the a11y tree; `UpdateNotice` hidden (`pwa.newVersion()`). E2E: `degrees.spec.ts` real engine round, answer read from the feedback text, streak 1, `@engines`; `@layout` portrait/desktop; `@landscape` at 844×390 and 667×375 with `ratio: 1` + `expectNotCovered` for Cadence, Note, every key, Skip/Next | E1-02..E1-06 | L | Short-landscape height chain; `playing` state per part |
| E1-08 | Resolution feedback + playback highlight [FE1-07] | `timeline.ts` (paths, segments), `useFunctionalPlayback.ts` (`sounding` timers), `DegreeRow.tsx`, resolution replay button | Unit: `highlightPlan`, paths per degree. Component: after the answer the engine gets the path's MIDI notes, first step highlighted, button name "Resolution 4, 3, 2, 1"; autoPlay off → no auto play. E2E: optional `aria-current` poll (designer to accept) | E1-07 | M | Latency compensation varies by device (check in SP-1) |
| E1-09 | Compare by tapping after the answer [C4, PO] | `useFunctionalTraining.ts`, `DegreeRow.tsx` | Component: tap after answer plays and changes no stats, totals or recent log; group renamed; no opacity class needed (contrast via `palettes.test.ts` tokens) | E1-08 | S | — |
| E1-10 | Level-up (and level-down, C6) suggestion [FE1-09] | `functional/logic/mastery.ts`, `useFunctionalTraining.ts`, `SuggestionBanner.tsx` (structural type) | Unit: mastery rule incl. "always answer 5" cannot master, ≥ 20 answers, never at the last level; level down at ≥ 5/8 wrong, lower wins. Component: shown only after the round, accept (new round, focus Note), dismiss hides until reload | E1-04, E1-07 | M | Numbers (C7) |
| E1-11 | Shared streak + reset both domains [FE1-11, FE1-12] | `App.tsx`, `Stats.tsx` (reset visibility) | Component: functional result alone → streak 1 and flame pops; interval yesterday + functional today → 2; reset clears interval stats + adaptive + functional history + recent, keeps settings and the functional level; cancel changes nothing; reset visible with only functional data | E1-01, E1-04, E1-07 | S | — |
| E1-12 | Stats domain switch + functional section [FE1-10] | `Stats.tsx`, `statsParts.tsx`, `FunctionalStats.tsx`, `HomePager onPageChange`, `App.tsx` | Component: empty (tiles 0/–/– + `stats.empty`), filled (rows in scale order 1→7, untried "–", names "Degree 4: 9 of 18"), opens on Degrees from the Degrees page and during a functional exercise, otherwise Intervals; practice switch only under Intervals. E2E: extend `degrees.spec.ts` (row after one answer) | E1-04, E1-05 | M | `Stats.tsx` churn: extraction first, behaviour unchanged |
| E1-13 | Six languages [FE1-13] | 6 locale files, `translations.test.ts` | `translations.test.ts` (keys, placeholders, SHARED); component tests read strings via `t()` | all UI | S–M | Native review of "Cadence/Note/Degree" wording |
| E1-14 | Accessibility pass (+ optional digits 1–7, C14) [FE1-14] | `FunctionalExercise.tsx` | Component: focus order, announcements once, autoPlay off flow; digits (if in) only with focus inside | E1-07..E1-10 | S | Screen-reader check on VoiceOver/TalkBack (manual) |
| E1-15 | Offline/PWA check [FE1-15] | none expected | E2E: `pwa.spec.ts` offline functional round; CSP violations fail every test already | E1-07 | S | — |
| E1-16 | Docs + ESLint boundary [FE1-16] | `CLAUDE.md`, `README.md`, `eslint.config.js` | `npm run lint` | phase 1 | S | — |

Order: SP-1 ∥ SP-2 ∥ E1-01 ∥ E1-03 → E1-02, E1-04 → E1-05 → E1-06 → E1-07 → E1-08 → E1-09, E1-10, E1-11, E1-12 →
E1-13, E1-14, E1-15 → E1-16 → FE1-17 (user test).

**Outside the epic, file now** (§5.1): **BUG: interval exercise in short landscape.** Answers covered by the sticky bar
and not tappable; Skip below the fold. `Exercise.tsx` short-landscape two-column layout, no sticky bar in that variant.
Regression E2E `@landscape` at 844×390 and 667×375 with `expectNotCovered` (the current smoke test passes only
because `toBeInViewport` ignores covering). M.

### Phase 2: minor, chromatic, wider range, hardening

| ID | Story | Files | Tests | Deps | Size | Risks |
|---|---|---|---|---|---|---|
| E2-01 | Adaptive degree selection + confusion memory [FE2-01] | `functional/logic/adaptive.ts`, `data.ts` (optional `adaptive` field, sanitized; no version bump), `question.ts` | Unit (seeded): weights bounded, decay, x→y schedules y and x within 5 rounds, never outside the level, ≤ 2 in a row; reset clears it | E1-04 | M | Interplay with MAX_SHARE/repeats |
| E2-02 | Tuned mastery / level down (if not in phase 1) [FE2-02] | `mastery.ts` | Unit | FE1-17 | S | — |
| E2-03 | Minor keys [FE2-03] | `cadences.ts` (harmonic-minor V), `levels.ts` 5–6, `resolution.ts` minor paths, badge "Minor · Level 6" | Unit (US-11), component badge/feedback | SP-1 by ear again | M | Composite minor's ♭7 vs raised 7 confusion (content) |
| E2-04 | Chromatic degrees, 12-key row [FE2-04] | `DegreeRow.tsx` two rows (grid placement, DOM in pitch order), accessible names with accidental templates, levels 7–8 | Component: DOM/tab order = pitch order, names "Degree flat 3". E2E `@layout` 390×844 keys ≥ 44 px, `@landscape` fit | E2-03 | L | ♭/♯ fallback glyphs on 3 engines |
| E2-05 | Wide register [FE2-05] | `levels.ts` level 4, `question.ts` band 48–79, mastery low/high ≥ 3 | Unit (US-10) | E1-03 | S | — |
| E2-06 | Richer stats: 30-day chart, best day [FE2-06] | generalise `GrowthChart` (label fn, `useId` gradient) in `statsParts.tsx` | Component: chart sr-only table for functional data | E1-12 | S–M | — |
| E2-07 | Gated ideas (custom set, Piano chip replaying the last functional question, digits) [FE2-07] | various | per item | FE1-17 | S each | Piano chip needs `lastQuestion` from the functional round (App bridge) |
| E2-08 | Presentation pages + README [FE2-08] | `en/index.html`, `it/index.html` (twins) | `e2e/seo.spec.ts` | FE1-17 = go | S | — |

### Phase 3: melodies and chord functions

| ID | Story | Notes | Tests | Size |
|---|---|---|---|---|
| E3-01 | Melodies of 2–3 notes [FE3-01] | `kind: 'melody'` (already in the v1 shape); question carries `degrees[]`; answer strip + Undo; per-note adaptive updates; scoring "all right"; stats per kind | Unit (US-13 contours), component (strip fill, undo, per-slot feedback live text), E2E `@landscape` strip + row fit | L |
| E3-02 | Chord functions [FE3-02] | `kind: 'chord'`; chord voicings (bass `T−12…T−1`); Roman-numeral labels + accessible names per language ("chord 2, minor"); feedback = chord → continuation via `playSchedule` | Unit (US-14), component, i18n tests | L |

### Phase 4: singing

| ID | Story | Notes | Tests | Size |
|---|---|---|---|---|
| **SP-4** | **Mic plumbing reuse spike** | `useMicPitch`, `useMicFrames` and the mic rules are shared infrastructure. But attempt segmentation and evaluation live in `logic/attempt.ts` and `app/useSingAttempt.ts` (interval domain). Decide: extract a neutral `audio/attempt` segmentation module (stable note, silence end, hold) or duplicate | — | S |
| E4-01 | Sing a degree [FE4-01] | range `{low, high}` from `rangeForVoices` passed by `App` (no import in functional); tonic chosen so target and upper voices fit; octave-folded evaluation; Listen/Sing toggle on the Degrees start page; mic started only in Start's gesture, stopped on Home, page leave and background | Component with `mic` (`attempt()` pattern), E2E with `FakeVoice` (not `@engines`), real iPhone check | L |
| E4-02 | Sing hints and stats [FE4-02] | tonic drone counted as a hint; Listen/Sing switch under Degrees in Stats | Component | M |

---

## 5. Verification of the designer's claims

Method: `npm run build && npx vite preview --port 4181`, Playwright Chromium 1.63 (preinstalled), settings seeded in
`localStorage`, mobile emulation (`isMobile`, `hasTouch`). Server stopped afterwards. Scripts and raw output in
`eng-scratch/`.

### 5.1 "In short landscape (844×390) the interval exercise pushes the answer buttons and Skip/Next below the fold": **CONFIRMED, more severe than described**

Before answering, autoPlay off, listening:

| Viewport | Level (answers) | Answer rows | Skip | Document height |
|---|---|---|---|---|
| 844×390 | 1 (3) | y 302–366, inside the viewport but **covered** (centre hits the sticky bar's `min-h-15` placeholder) | y 390–454, **0% visible** | 558 px |
| 844×390 | 2 (6) | rows 2–3: 25% / 0% visible, all covered | 0% visible | 702 px |
| 844×390 | 4 (12) | rows 2–4: 47% / 0% / 0%, all covered | 0% visible | 736 px |
| 667×375 | 1 / 2 / 4 | same layout, worse (row 2 of level 2: 2% visible) | 0% visible | same |
| 915×412 (E2E `phone-landscape`) | 1 / 2 / 4 | same overlap | 34% visible | same |

- **Taps do not register**: a touchscreen tap at the centre, and at the top edge, of the visible first answer at
  844×390 (level 1) left the round unanswered (`eng-scratch/tap.cjs`). The user must scroll first.
- **Cause.** `Exercise.tsx` has no `short-landscape:` variant. The bottom bar is `sticky bottom-0` inside the right
  column (`flex flex-1 flex-col`), and a sticky box cannot leave its containing block. The column starts at the answer
  row, so the 164 px bar (`pt-4` + 60 px feedback placeholder + gap + 64 px Skip + padding) is pushed up only to the
  column's top (y 302). It lies over the answers, and Skip stays at y 390.
- After answering, focus on Next scrolls the page, so Next ends up visible (y 314–378). That is why
  `layout.spec.ts` "Next is visible once answered" passes.
- **Test gap:** the `smoke.spec.ts` short-landscape test "answers and replay are visible without scrolling" passes
  because `toBeInViewport()` is geometric and ignores covering. Screenshot:
  `eng-scratch/ls-844-l1-before.png` (same as the designer's).

### 5.2 "Italian tab labels Accordatore / Allenamento are already truncated at 390 px with three tabs": **NOT CONFIRMED** for three tabs; confirmed for four

Label width needed / room in the tab (px), app font loaded:

| Viewport | 3 tabs (today) | 4 equal tabs, today's style | 4 equal tabs, icon above + 12 px | 4 content-sized tabs, icon above + 12 px |
|---|---|---|---|---|
| 390 | Accordatore 84/89, Allenamento 85/89: **fit** | 84/60, 85/60: **cut** (also fr Accordeur 71/60, Exercices 66/60, de Stimmgerät 78/60) | 72/80, 73/80: fit | 72/99, 73/100: fit |
| 360 | 84/99, 85/99: fit (icon hidden < 379 px) | 84/72, 85/72: cut (de 78/72) | 72/72, **73/72: cut** | 72/92, 73/93: fit |
| 320 | 72/85, 73/85: fit (12 px < 359 px) | 72/62, 73/62: cut (de 67/62) | 72/62, 73/62: cut (de 67/62) | 72/82, 73/83: fit (de 67/81) |

The designer's raw widths are right: Accordatore 84 px and Allenamento 85 px at 14 px, 73 px at 12 px, ≈ 79–80 px per
tab with four tabs. The conclusion only holds for **four** tabs. With three tabs Italian fits at every width, with a
4–5 px margin at 390 px (the existing `languages.spec.ts` checks 320 px). The designer's own 4-tab rule ("nothing cut
at ≥ 360 px") fails for Allenamento by 1 px. Content-sized columns fix it (§1.3).

---

## Appendix: scratch experiments (`eng-scratch/`)

- `landscape.cjs` → `landscape.json`, `ls-844-l1-{before,after}.png`: exercise geometry at 844×390, 667×375, 915×412.
- `tap.cjs`: touch taps on the covered answers.
- `tabs.cjs`, `tabs-auto.cjs`: tab label fit for 3 and 4 tabs, 6 languages, 390/360/320 px, equal and content-sized
  columns.
- `voicings.cjs`: the musicologist's major voicings (ranges, degrees, voice leading, MIDI extremes 43…80).
- `mastery-sim.cjs`: rounds to mastery under the musicologist's rule and two lighter variants.
