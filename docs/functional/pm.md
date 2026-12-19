# Functional ear training (epic #109): product requirements

> Historical record of the epic's planning: paths are those of the code at the time of writing. The current layout is in [ADR 0001](../decisions/0001-source-layout.md).

Author: product manager (one of three parallel experts). Scope: problem, phases, user stories, risks, phase 1 user test.
Pedagogical content (which cadences, which degrees per level, key set, note range, mastery numbers) is the musicologist's;
layout and interaction detail is the designer's. Where this document needs a value from them it says
"content defined by the musicologist" or "layout defined by the designer" and gives the product constraint the value must meet.

Decisions already taken by the product owner are taken as given and not reopened (separate domain, 4th pager page after
Piano, pager opens on Training, varying cadences, key changes between rounds, free cadence replay, number buttons 1–7,
phase order, shared streak, functional section in the Stats sheet, reset clears both domains but never settings).

One inconsistency in the inputs: the epic's phase 1 says "one cadence", the PO decision says "cadences vary". **Assumption:
the PO decision wins.** Phase 1 ships a small set of cadences picked at random (the musicologist picks them, 2–3 is
enough). Variation lives in pure logic and costs little; a single fixed cadence would teach a pattern instead of a key.

---

## 1. Problem and goals

### Who it is for

| Segment | Today | What they lack |
|---|---|---|
| **Choir singers and amateur musicians** (the current core: users come for singing and intervals) | Can sing and recognise some intervals | Interval training measures the distance between two notes. Real music is heard in a key: they cannot tell "that note is the 7th, it wants to go up". |
| **Music students** (conservatory, theory courses, exams) | Know what scale degrees are on paper | Need hours of practice hearing degrees, and the apps that do it are often heavy, paid or need an account. |
| **Self-taught players** (guitar, piano, playing by ear) | Pick out melodies by trial and error | Want to hear "where" a note sits so they can play melodies and find chords by ear. |

Primary target for phase 1: **choir singers and amateur musicians who already use Bears**. They already know the app and
the same testers are available. Beginners with no theory are a secondary audience to observe, not to design for in phase 1.

### Job to be done

> "When I hear a melody, I want to know which note of the key each note is, so that I can sing it, play it or write it
> down without searching note by note."

### What success looks like for phase 1

Phase 1 is a **learning probe**: it exists to answer "does this loop work for our users?" before minor keys, chromatic
degrees and the rest get built. There is no event tracking: the 4th page is not a route, so Vercel Web Analytics cannot
even count visits to it. **Success is judged only from the moderated user test and from the testers' local data** (the
functional stats section and the streak, read from their screens).

Qualitative (moderated test):
- Testers **find the new page without help** and understand what to do with no explanation in the UI.
- The cadence **makes them feel the key**. Testers say something like "that's home" and can sing the tonic after the cadence.
- The loop of cadence, note, answer, feedback feels **fast and pleasant, not tiring**.
- They **replay the cadence on their own** when they lose the key.
- Wrong answers feel like learning: the feedback helps them hear why.

From local data (the testers' functional stats section, read during the session and at day 7):
- At the first level, accuracy within the session is clearly above chance and goes up over it (target: musicians ≥ 60%
  where chance is 1/number of degrees in the level).
- A capable tester gets the level-up offer **within one session** (see FE1-09. Issue #108 shows that slow multi-day
  progression hurts engagement, so the functional domain must not copy it).
- At least half of the testers practise functional on 3 or more of the 7 days of the follow-up, shown by the stats
  section's days.

---

## 2. Scope per phase

### Phase 1: listening probe (smallest version testable with real users)

**In**
- 4th pager page (after Piano) with its tab label. The pager still opens on Training.
- A start state with a level choice and a Start button, then the exercise loop: cadence (varying, picked at random), one
  note, degree buttons 1–7 (only the level's degrees active or shown, as the designer defines), immediate feedback, Next,
  Home.
- **Major keys only.** The key changes every round (assumption: "between rounds" means every round in phase 1; tune
  after the test). Fixed note range for listening: the functional domain's own constants, content defined by the
  musicologist.
- Replay the cadence and replay the note at any time during the round, with no effect on scoring.
- Feedback: right or wrong, the correct degree, and the **resolution to the tonic** played after the answer. This is the
  first thing to cut if phase 1 runs late, but it is the core of the method, so keep it if possible.
- Levels: a small fixed set (expected 2–3, e.g. "1 3 5" → "all 7"), content defined by the musicologist, chosen manually.
- **Level-up suggestion** with a short window and no multi-day rule, so testers can progress within a session.
- Session totals during the exercise, consistent with listening.
- Functional statistics section in the Stats sheet: totals and accuracy per degree. Kept minimal, see FE1-10.
- Shared day streak. The statistics reset clears both domains.
- New versioned storage key with guards. A failed save shows `SaveNotice`.
- All 6 languages. Accessibility at the level of listening (screen reader, autoPlay off, keyboard). Works offline.
- CLAUDE.md map and README updated.

**Out of phase 1 (and where it goes)**
| Item | Moves to | Why |
|---|---|---|
| Adaptive weights per degree | Phase 2 (FE2-01) | With 3–7 items and a 30-minute test, its effect cannot be observed. Phase 1 uses a balanced random pick (no item more than twice in a row). |
| Level-down suggestion | Phase 2 (FE2-02) | Level 1 has no lower level, and with 2–3 levels the value is low. |
| Mastery over several days | Phase 2, only if the test asks for it | Single-session rule first (see #108). |
| Minor keys, chromatic degrees, wider range | Phase 2 | PO phase plan |
| Custom degree selection (like the "Custom" interval level) | Phase 2, if testers ask | Scope creep |
| 30-day chart and best day in the functional stats | Phase 2 (FE2-06) | Not needed to judge the probe |
| Melodies of 2–3 notes, chord functions | Phase 3 | PO phase plan |
| Singing a degree (microphone, voice range as input) | Phase 4 | PO phase plan |
| Onboarding changes | Not planned | The new practice starts from level 1 (epic) |
| Presentation pages `/en/` `/it/`, og images, store-like marketing | After the user test (FE2-08) | Don't advertise an unvalidated feature |

**Scope-creep risks (say no in phase 1):**
- "Tap the other degrees after answering to hear them": valuable, but it is a new interaction. Note it in the test and
  decide for phase 2.
- Piano page chip that replays the last functional question (the interval domain has one). Phase 2+.
- A tonic drone or a "play the tonic" button as an extra hint. It overlaps with cadence replay. Decide after the test.
- Choosing the key manually, or a "fixed key" option. This contradicts the decision that the key changes.
- New entries in Settings. Phase 1 adds **none**: the existing volume, timbre and autoPlay settings apply as they are.
- Movable-do syllables or degree names ("dominant", "leading tone") on the buttons. Numbers only, as decided.
- Number-key shortcuts on desktop. The app is mobile-first, and focus plus Enter already works.
- Extracting shared logic between the two domains. Explicitly deferred by the epic.
- Fixing #108 (interval levels) in the same epic. It is related but separate. Only its lesson about slow progression is
  borrowed.

---

## 3. User stories

Story IDs: `FE<phase>-<n>`. Size is relative (S ≈ a day or two, M ≈ several days, L ≈ a week or more including tests).
Every story's Definition of done includes the repo's: lint, unit and component tests, build, and E2E where flows,
layout or the PWA are touched. Bug fixes get a regression test.

### Phase 1

**FE1-01 · Fourth page in the home pager** (M)
As a user of Bears, I want a new page next to Piano, so that I can practise degrees without losing the pages I already use.
- Given the app opens, then the pager shows Intervals (Training), and four tabs are visible: Intervals, Degrees, Piano, then Tuner (label content agreed with the designer, see Q1).
- When I swipe left from Piano, or tap the new tab, or use the arrow keys on the tab list, then the new page becomes active and its tab is `aria-selected`.
- Pages out of view are `inert`. Content of the new page never widens the document (the panel is `relative`). On a 320 px wide phone the four tabs fit without clipping or truncation in all 6 languages.
- In short landscape the page's main action (Start) is visible without scrolling.
- The tabs are hidden during a functional exercise, as during the other exercises.
- Depends on: none. Content of the page: FE1-05.

**FE1-02 · Own, safe storage for functional data** (M)
As a returning user, I want my functional progress saved and never lost on updates, so that I can trust the app with my practice.
- A new key (proposed `ear-training-intervalli:functional`) holds functional statistics and the chosen level. It is versioned, has a migrations table (empty in v1) and is validated on load with `is*` guards. Invalid or partial data is repaired or dropped field by field, never all at once.
- The existing keys (`settings`, `stats`, `adaptive`) and their shapes do not change. Unit tests prove that loading old data alone still works and that the functional key starts empty.
- A failed save (e.g. quota) shows `SaveNotice`, as for the other keys.
- The data shape already carries the key quality (major) and room for the question type, so phase 2 minor and phase 3 melodies need no "unknown" legacy bucket (recommendation, see Risk R6).
- Depends on: none.

**FE1-03 · Cadence playback (chords) in the audio engine** (M), a de-risking spike: do it first
As a learner, I want a clear, pleasant cadence, so that I can feel the key before the note is played.
- The engine can play several notes at once (chords) and a sequence of chords with the current volume and timbre, on the existing playback `AudioContext`.
- A cadence followed by the question note can be played as one sequence, stopped cleanly (on Home, on page leave, on the app going to the background) and replayed.
- **Check by ear before the UI is built:** the musicologist and at least 2 testers confirm on a real iPhone and a real Android phone that each cadence variant clearly sets the key (they can sing the tonic). Any variant that fails is dropped.
- No audible clipping with the loudest volume setting. With many voices, partials are reduced as for the Piano page.
- E2E (real engine): playing a round raises no page error and no CSP violation. Tagged `@engines` (no microphone).
- Depends on: none. Content (cadence list, voicing, tempo): defined by the musicologist.

**FE1-04 · Question generation** (M)
As a learner, I want each round in a new key with a varied cadence, so that I learn functions, not one pattern or absolute pitch.
- Pure logic in `src/functional/logic/` with an injectable `Rng`, importing nothing from the interval domain's logic.
- A round = key (major) + cadence variant + one degree of the current level + a concrete note within the fixed listening limits (range as input `{ low, high }`).
- The key changes every round, and two rounds in a row never use the same key. The cadence is picked at random from the set.
- The degree pick is balanced: every degree of the level comes up, and none more than twice in a row (unit tests over many seeded rounds).
- Content (keys allowed, register of cadence and note, range limits): defined by the musicologist.
- Depends on: FE1-08 (level content).

**FE1-05 · The exercise loop** (L)
As a learner, I want to start, hear the cadence and the note, answer with a number and move on quickly, so that practice feels fluid.
- Given the new page, when I tap Start, then with autoPlay on the cadence and then the note play, and the degree buttons are available.
- When I tap a degree, then the answer is recorded once (one attempt per round, as in listening), the buttons lock, feedback appears (FE1-07), and Next is offered. The result is saved with today's local day key.
- When I tap Next, a new round starts (new key). When I tap Home, I go back to the pager on the new page, playback stops, and the round in progress is not recorded.
- Session totals (answered and right) are shown during the exercise and kept in memory only.
- Errors in audio playback show the same "tap Play to try again" behaviour as listening.
- `UpdateNotice` stays hidden during a functional exercise.
- Component test with `renderApp()`: start, answer right, answer wrong, next, home. E2E `@layout` for phone, landscape and desktop.
- Depends on: FE1-01, FE1-02, FE1-03, FE1-04. Layout: defined by the designer.

**FE1-06 · Replay cadence and note at any time** (S)
As a learner who lost the key, I want to hear the cadence again, so that I can answer by function rather than guess.
- During a round, before and after answering, I can replay the cadence (followed by the note, or alone, per the designer and musicologist) and replay the note alone.
- Replays change nothing in scoring, statistics or session totals (unit and component tests).
- A replay interrupts a playback in progress and does not overlap with it.
- Both controls have accessible names from the dictionaries, and their playing state is announced like the listening play button.
- Depends on: FE1-05.

**FE1-07 · Feedback with resolution** (S–M), first to cut if late
As a learner, I want to hear how the note resolves to the tonic, so that a wrong answer teaches me something.
- After an answer, I see right or wrong and the correct degree. When I was wrong, I also see the degree I chose. The tone is warm, as in listening, and the colours follow the outcome role (`success` / `danger`).
- After the answer, the resolution from the question note to the tonic plays automatically (with autoPlay on) and can be replayed. The resolution path is content defined by the musicologist (e.g. 7→1, 4→3→2→1).
- The result is announced in a polite live region, as in listening.
- Depends on: FE1-05.

**FE1-08 · Levels and level picker** (M)
As a learner, I want to start with a few degrees and add more later, so that I am never overwhelmed.
- A small fixed list of levels, content defined by the musicologist (expected for phase 1: 2–3 levels, starting with 1 3 5 and ending with all 7 diatonic degrees).
- A new user starts at level 1. Onboarding is unchanged.
- I can pick a level on the start state of the page. The choice is saved and restored on reload.
- Only the degrees of the current level can be asked. The answer buttons show which degrees are in play (layout defined by the designer).
- The statistics reset does not change the chosen level (see Q3).
- Depends on: FE1-02.

**FE1-09 · Level-up suggestion within a session** (M)
As a learner doing well, I want to be offered the next level soon, so that I keep progressing and stay motivated.
- Rule in pure logic (functional module, own copy, no import from `logic/mastery.ts`): every degree of the current level has enough recent results with high accuracy. **No minimum number of days.** Numbers are defined by the musicologist under the product constraint that "a tester answering about 85% right sees the offer within ~10–15 minutes of practice".
- The offer appears only after a round is over, is gentle (same pattern as the interval level-up banner), and can be accepted or dismissed ("Stay here" hides it for that level until reload).
- It is never offered at the last level.
- Unit tests for the rule, and a component test for show, accept and dismiss.
- Depends on: FE1-08, FE1-05.

**FE1-10 · Functional section in the Stats sheet** (M)
As a learner, I want to see how I do per degree, so that I know what to practise.
- The Stats sheet has a functional section separate from the interval practices. Data are never merged into interval totals or charts.
- Phase 1 content: rounds answered, accuracy, and accuracy per degree (hand-made, no chart library). Empty state when there are no functional results.
- Opened from the header while on the functional page or exercise, the sheet shows the functional section first. Otherwise it behaves as today.
- Component tests for an empty and a filled section (seeded with the app's own functions).
- Depends on: FE1-02. Layout: defined by the designer.

**FE1-11 · One shared day streak** (S)
As a learner, I want any practice to count for my streak, so that switching training never breaks it.
- The functional domain exposes its practised days (local day keys). `useDayStreak` counts the union with the interval days, importing no functional domain logic.
- Given only a functional result today and an interval result yesterday, the streak is 2. Given only functional results, the streak counts them.
- The flame pops when a functional result extends the streak during use.
- Component tests for both cases.
- Depends on: FE1-02, FE1-05.

**FE1-12 · Statistics reset clears both domains** (S)
As a user who wants a fresh start, I want one reset to clear all my results, so that nothing old remains.
- Confirming the existing reset clears interval statistics and adaptive scores, **and** functional statistics (and functional adaptive scores once they exist). Settings and the chosen functional level are kept.
- Cancelling changes nothing.
- The streak drops accordingly after the reset.
- Confirmation and privacy texts: today's "Reset all statistics?" and the privacy notice ("clears statistics and progress") already cover both, so no copy change is expected. Verify in all 6 languages.
- Tests for both domains.
- Depends on: FE1-02, FE1-10.

**FE1-13 · Six languages** (S–M)
As a user in my language, I want the new page fully translated, so that it feels part of the app.
- Every new string exists in en, it, es, pt, fr and de (`translations.test.ts` enforces keys and placeholders). Plurals use `t.plural`, numbers use `format.ts`.
- Degrees are shown as numbers (optionally ^1–^7, decided with the musicologist and designer) and never as solfège syllables. Key names, if shown, go through `noteName()` (German H).
- No didactic captions in any language. Labels are one or two words. (Softened later: the root `CLAUDE.md` rule "Less text, clearer UI" allows one short line next to a control that needs it, never a tutorial; row R2 below predates it.)
- The tab label fits at 320 px in every language (shared with FE1-01).
- Depends on: all phase 1 UI stories.

**FE1-14 · Accessibility and autoPlay off** (M)
As a screen-reader user, I want to practise degrees as easily as intervals, so that the feature is usable without sight.
- With autoPlay off, Start and Next play nothing and move the focus to the play control (which plays cadence then note). Playing state is announced.
- Degree buttons have accessible names from the dictionaries. Disabled or out-of-level degrees are exposed consistently. Focus order is cadence/play, answers, then Next.
- Feedback (right or wrong, correct degree) is announced once in a polite live region. The visible title is not duplicated.
- All controls are reachable and operable with keyboard and switch access. Touch targets are at least 44 px. Contrast follows the palette tests.
- Component tests: autoPlay off flow, focus moves, announcements.
- Depends on: FE1-05, FE1-06, FE1-07.

**FE1-15 · Offline and PWA** (S)
As an installed-app user, I want degree training to work offline, so that I can practise anywhere.
- With the service worker active and the network off, the new page and a full round work (all audio is synthesized, so nothing new needs precaching).
- An available update never interrupts a functional exercise (`UpdateNotice` hidden there).
- CSP stays unchanged (no inline scripts or styles, no new origins). The E2E run fails on any violation.
- Depends on: FE1-05.

**FE1-16 · Docs** (S)
As a contributor, I want the new domain documented, so that the separation rule is kept.
- The CLAUDE.md map gets the new module and the rule that the domains share no domain logic. README gets a short section.
- The presentation pages are **not** changed in phase 1 (see FE2-08).
- Depends on: phase 1 stories.

**FE1-17 · Phase 1 user test** (M)
As the product team, I want to watch real users try phase 1, so that phase 2 builds on evidence.
- The plan in §5 is run with at least 6 participants and the 7-day follow-up.
- Findings are filed as issues prefixed "User tests:" (as #106, #107), each with severity (blocker / major / minor) and the hypothesis it concerns.
- A go / adjust / stop decision for phase 2 is recorded on the epic, with the parameters to tune (cadence set, key-change rhythm, mastery numbers, level content, page name).
- Depends on: FE1-01…FE1-15 shipped (production or a preview deployment, see Q4).

### Phase 2: minor, chromatic, wider range, hardening

**FE2-01 · Adaptive degree selection** (M)
As a learner, I want the degrees I miss to come back more often, so that I practise my weak spots.
- Own adaptive weights per key quality + degree in the functional module, bounded and fading like the interval ones (numbers in the module). They change only frequency, never the pool.
- Stored in the functional key (migration v1→v2 if needed, never dropping data) and cleared by the statistics reset.
- No UI and no setting.
- Unit tests with a seeded `Rng`.
- Depends on: FE1-04, FE1-02.

**FE2-02 · Level-down suggestion and tuned mastery** (M)
As a struggling learner, I want a gentle offer to go back, so that I don't get stuck failing.
- After repeated errors (rule in the functional module), the lower level is offered. It wins over the level-up offer, never appears together with it, and can be dismissed.
- Mastery numbers are revised from the FE1-17 findings. A multi-day requirement is added only if the test shows that single-session progression is too fast.
- Depends on: FE1-09, FE1-17.

**FE2-03 · Minor keys** (M)
As an intermediate learner, I want minor keys, so that I hear degrees in both modes.
- Minor levels with their own cadences. Which minor form(s) and how degrees are numbered are defined by the musicologist.
- Stats are kept per key quality. Old phase 1 data keep counting as major (no "unknown" bucket thanks to FE1-02).
- Feedback and resolution work in minor.
- Depends on: FE1-03, FE1-04, FE1-08.

**FE2-04 · Chromatic degrees** (L)
As an advanced learner, I want to recognise altered degrees (♭3, ♯4…), so that I can hear real music.
- Answer set extended with chromatic degrees at the levels defined by the musicologist. The layout stays usable on a 320 px phone and in short landscape (defined by the designer).
- Accessible names for altered degrees in all 6 languages.
- Stats per chromatic degree.
- Depends on: FE2-03 (recommended order), FE1-10.

**FE2-05 · Wider range** (S)
As an advanced learner, I want notes outside the cadence's octave, so that I recognise the function in any register.
- A level, or level property, widens the question range. The limits are functional constants, defined by the musicologist.
- Depends on: FE1-04.

**FE2-06 · Richer functional stats** (S–M)
As a regular learner, I want my trend over time, so that I see progress.
- 30-day chart and best day for the functional section, separate from the interval charts.
- Depends on: FE1-10.

**FE2-07 · Ideas gated by test evidence** (S each; build only if FE1-17 supports them)
- Tap other degrees after answering to compare. Custom degree selection. Piano chip replaying the last functional question.

**FE2-08 · Presentation pages and README** (S)
As a prospective user from search, I want to learn that Bears trains degrees too, so that I try it.
- `/en/` and `/it/` updated together (twins). README feature list updated.
- Depends on: FE1-17 = go.

### Phase 3: melodies and chord functions

**FE3-01 · Short melodies** (L)
As a learner, I want to name 2–3 notes in a row, so that I get closer to transcribing real melodies.
- After the cadence, a melody of 2–3 notes plays. I answer each note in order. Scoring per note and per round is defined with the musicologist.
- Replay of the cadence and the melody at any time, no penalty.
- Stats keep the question type separate.
- Depends on: FE2-01, FE1-02 (question-type room).

**FE3-02 · Chord functions** (L)
As a learner, I want to recognise chords by function (I, IV, V, then ii, vi…), so that I can find chords by ear.
- Questions play a chord in the key. Answers use the Roman numerals or the notation chosen by the musicologist, translated where needed.
- Separate levels and stats from single degrees.
- Depends on: FE1-03, FE3-01 (pattern for question types).

### Phase 4: singing

**FE4-01 · Sing a degree** (L)
As a singer, I want to sing the degree asked after the cadence, so that I train inner hearing and voice.
- The voice range (`voices` setting) comes in as `{ low, high }`. No interval domain logic is imported.
- The microphone rules apply: started only on a user gesture, stopped on Home, on page leave and in the background. A late permission is discarded.
- Attempt evaluation and points are in the functional module (rules defined with the musicologist). Per-frame data go through refs or frame handlers.
- Component tests with `mic`, E2E with `FakeVoice`. Try on a real iPhone.
- Depends on: phase 1–2 loop. The shared microphone infrastructure is reused, not copied.

**FE4-02 · Sing hints and stats** (M)
- Hints (e.g. play the tonic, live guide) count as hints in the score. Stats are per practice within the functional domain. Onboarding unchanged unless the test shows a need.
- Depends on: FE4-01.

### Dependency summary (phase 1)

`FE1-03` (spike) and `FE1-02` start in parallel. Then `FE1-08` → `FE1-04` → `FE1-01` + `FE1-05` → `FE1-06`, `FE1-07`,
`FE1-09`, `FE1-10`, `FE1-11`, `FE1-12` → `FE1-13`, `FE1-14`, `FE1-15` (end-to-end checks) → `FE1-16` → `FE1-17`.

---

## 4. Risks and open product questions

### Risks

| # | Risk | Mitigation |
|---|---|---|
| R1 | **The synthesized cadence does not set the key clearly** (piano timbre, phone speakers). The feature fails at its core. | FE1-03 first, with a by-ear check on real phones before any UI work. Drop variants that fail. |
| R2 | **Nobody finds the 4th page**. It is two swipes from Training, and onboarding is unchanged. | The tab is always visible. Test unprompted discovery (H1). If it fails, the fix goes to the pager or tab design (no tooltips or coach marks, which are didactic text). |
| R3 | **Four tab labels do not fit** at 320 px in de/fr/pt. | Acceptance criterion in FE1-01 and FE1-13. Pick a short noun for the label. |
| R4 | **"1–7" means nothing to beginners**, and no explanatory text is allowed. | Phase 1 targets musicians. Watch beginners separately. Feedback by resolution is the teaching device. Revisit in phase 2. |
| R5 | **Rounds feel slow** (a full cadence every round because the key changes). | Measure seconds per round in the test. Short cadences. Next is immediate. If testers find it slow, try a key change every N rounds with a short "tonic reminder". |
| R6 | **Data shape too narrow**: phase 2 minor and phase 3 melodies would need an "unknown" bucket like `UNKNOWN_DIRECTION`. | Store key quality and question type from v1 (FE1-02). Cheap now, costly later. |
| R7 | **No usage data** for the new page (page-level analytics only, the pager is not a route). | Accept it. Don't add routes or tracking for it. Rely on FE1-17 and the testers' local stats. |
| R8 | **Duplicated logic drifts** (adaptive, mastery written twice). | Accepted by the epic. Revisit extraction after phase 2, when both shapes are known. |

### Open questions (each with a recommended default)

- **Q1 · Name of the page and tab.** Recommended: a short concrete noun for degrees (en "Degrees", it "Gradi"…), not
  "Functional". Check with the designer and musicologist, and validate in the test (H1, H3).
- **Q2 · Key-change rhythm.** "Between rounds" is decided. Default: every round in phase 1, no repeat of the previous
  key. Revisit with R5 data.
- **Q3 · Is the chosen functional level progress or a setting?** Recommended: a preference. It is kept by the
  statistics reset, as the interval levels are (they live in settings). It is stored in the functional key as the epic
  says, but the reset leaves it alone.
- **Q4 · Where does phase 1 run?** Recommended: ship to production when phase 1 is done. It is a separate page,
  low-risk, with no feature-flag infrastructure, and marketing pages wait (FE2-08). Alternative if the team prefers: a
  Vercel preview deployment for the testers only. Their data would live on another origin, which is fine for a test.
- **Q5 · Opening the Stats sheet from the functional page.** Recommended: the functional section comes first. Elsewhere
  the sheet opens as today.
- **Q6 · Resolution after a right answer too?** Recommended: yes, it reinforces the sound of the function. The
  musicologist confirms. It must stay short so rounds stay fast.

---

## 5. User test plan for phase 1

### Participants (7, minimum 6)

| Profile | # | Notes |
|---|---|---|
| Choir singers / amateur musicians, already Bears testers (#106/#107 group) | 3 | Primary target. Compare with their interval experience. |
| Music students or teachers (know degrees or solfège) | 2 | Check that the cadences and levels feel correct and not too easy. |
| Beginners with little or no theory | 1–2 | Secondary: watch comprehension of the numbers (R4). |

Mix: at least 2 iPhones and 2 Androids, at least one session in Italian and one in another non-English language, at least
one participant on speaker (no headphones). If possible, 1 screen-reader user (VoiceOver or TalkBack) with autoPlay off,
in an extra session.

### Format

- **Moderated session, 30–40 min**, in person or remote with screen share, on the participant's own phone, think-aloud.
  The moderator gives tasks, not explanations.
- **Unmoderated follow-up, 7 days**: "use it whenever you like". At day 7 the participant sends a screenshot of the
  functional stats section and the header streak, and answers 5 questions (would use again 1–5, what was hardest, what
  they missed, whether the cadence felt clear, how many minutes per session).

### Tasks

1. *Cold start, unprompted:* "Bears has a new way to train your ear with notes in a key. Find it and start." Observe the
   path and time to the 4th page.
2. "Play ten rounds at the first level." Observe pace, hesitation, whether they hum or sing along, use of replays.
3. *Prompt after a miss:* "If you weren't sure where 'home' was, what could you do?" Observe whether replay cadence is
   found without pointing.
4. "Continue until you feel ready for something harder." Observe whether the level-up offer appears and what they do
   with it, and whether they find the level picker.
5. "Show me which degree is hardest for you." Observe the path to the functional stats.
6. Debrief: "Explain in your own words what the numbers mean." "What did the chords at the start do?" "Would you use
   this? Instead of, or alongside, intervals?"

### Hypotheses and success criteria

| # | Hypothesis | Success criterion |
|---|---|---|
| H1 | Users find the 4th page on their own | ≥ 5 of 7 within 60 s with no hint |
| H2 | The cadence sets the key | ≥ 5 of 7 say the key was clear. Musicians reach ≥ 60% at level 1 within the session (from the stats screen). Most can sing the tonic after a cadence when asked. |
| H3 | Numbers 1–7 are understood without explanation | All musicians explain them correctly. Beginners: observed, not a gate. |
| H4 | Replay cadence is discoverable | ≥ 5 of 7 use it on their own or find it at task 3 without a hint |
| H5 | Feedback with resolution helps | Testers can say why the answer was X. Accuracy rises from the first 10 rounds to the next 10. |
| H6 | The pace is right | Median ≤ ~10 s per round (moderator timing). At most 1 of 7 calls it slow or repetitive. |
| H7 | Progression feels reachable | Every tester at ≥ 80% gets the level-up offer within the session |
| H8 | They want to come back | ≥ 4 of 7 rate "would use again" ≥ 4/5. ≥ half practise on ≥ 3 of 7 days (stats screenshot). |

**Go to phase 2** when H1, H2, H4 and H6 pass and there is no blocker finding. **Adjust** (fix and retest with 3
people) if H2 or H1 fail. **Stop or rethink** if H2 fails after the fixes, because then the core loop does not work.

### What to observe and record

- Navigation path, hesitations, wrong taps, attempts to tap disabled degrees.
- Whether they wait for the cadence or answer during it. Speaker vs headphones. Volume complaints.
- Which cadence variants confuse (note the variant when an error clusters, by asking "what did you hear?").
- Emotional tone after wrong answers (does it feel punishing?).
- Language issues per locale. Landscape use. Any audio glitch per device.
- For the screen-reader session: order of announcements, focus after Start and Next, whether playback and speech overlap.

### How findings feed phase 2

- Each finding becomes a "User tests:" issue with severity and hypothesis, linked from the epic (FE1-17).
- Parameters to tune before phase 2: cadence set (R1), key-change rhythm (Q2/R5), mastery numbers (FE2-02), level
  content (are 1 3 5 → all 7 the right steps, or is a middle step needed?), page name (Q1).
- Ordering of phase 2: if beginners or musicians struggle with diatonic degrees, add intermediate levels and adaptivity
  (FE2-01/02) before minor and chromatic. If musicians find it too easy, pull minor (FE2-03) forward.
- Ideas in FE2-07 (compare other degrees, custom set, Piano chip) are built only if at least 3 testers ask for them.
