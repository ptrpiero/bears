# Functional ear training (epic #109): requirements

Requirements for the functional ear training domain (recognising scale degrees in a key), written by four independent agents and merged into one decision log. The user stories are GitHub issues, sub-issues of epic #109.

| File | Author role | Content |
|---|---|---|
| [pm.md](pm.md) | Product manager | Goals, scope per phase, user stories, risks, phase 1 user test plan |
| [musicologist.md](musicologist.md) | Musicologist and ear-training pedagogue | Levels, cadences and voicings, keys and ranges, question design, resolution paths, mastery and adaptivity, sources |
| [designer.md](designer.md) | UX/UI designer | Page, exercise, degree row, Stats section, short landscape, accessibility, colour roles, strings. Mockups in [mockups/](mockups/); screenshots of the current UI in [screens/](screens/) |
| [engineering.md](engineering.md) | Front-end engineer | Feasibility, conflicts, module structure under `src/functional/`, touch points in existing code, technical breakdown, verification of the designer's claims. The scratch scripts it mentions are not included; the short-landscape screenshots are in [eng-scratch/](eng-scratch/) |

The four documents are inputs. **Where they disagree, this decision log wins.**

## Decisions taken by the product owner

- A separate domain: own code (`src/functional/`) and own storage key. Shared infrastructure only, no shared domain logic.
- The 4th page of the home pager, after Piano. The app opens on Training.
- A cadence sets the key, then one note plays, and the user answers with the degree as a number (1–7, no solfège).
- Cadences vary, the key changes between rounds, and the user can replay the cadence at any time without penalty.
- Range: fixed limits for listening; the voice range for singing.
- One shared day streak. The functional statistics go in their own section of the Stats sheet. The statistics reset clears both domains.

## Decisions taken in the synthesis

Fixed rules applied when the inputs disagree:
- Simplicity first, and a minimal phase 1, over additions.
- Decisions the product owner has already taken are not reopened.
- On a tie: the musicologist decides content, the designer the interface, the PM scope.

| # | Topic | Decision | Inputs |
|---|---|---|---|
| D1 | Cadences in phase 1 | Vary from phase 1: I–IV–V–I, I–ii6–V–I, I–V7–I, each in two voicing positions (final soprano note 1 or 5). | musicologist §2, PM, engineering C1 |
| D2 | Key change | A new key and a cadence every round. The tonic is never the previous one, nor a semitone away from it. Tonic MIDI 55–66. | musicologist §2.4, engineering C2, C3 |
| D3 | "New key" pill | Dropped: the key changes every round, so it would always show. | engineering C2 |
| D4 | Levels in phase 1 | 1 `1 3 5` → 2 `1 2 3 4 5` → 3 `1–7`. Narrow register, with fixed positions per degree. | musicologist §1 |
| D5 | Mastery (level up) | Per degree: recall at least 6 of the last 8, precision at least 6 of the last 8, and at least 20 answers in the level. No minimum number of days. Named constants, tuned after the user test (simulated: about 6, 12 and 19 min at 85% right). | musicologist §5.1, PM FE1-09, engineering C7 |
| D6 | Level-down suggestion | Phase 2. | PM (scope) over musicologist and designer |
| D7 | Adaptive selection and confusion memory | Phase 2, but the log of recent answers is stored from storage v1. | PM, engineering C5 |
| D8 | Comparing degrees by tapping after the answer | Phase 2 (its own story, recommended; built in #138). In phase 1 the keys were disabled after the answer, as in listening; now they stay enabled and play the tapped degree and its path. | PM (scope) over musicologist, designer, engineering |
| D9 | Feedback text | "Correct! It was 7" / "Not quite. It was 3" + "You chose 4". No note or key name (locales spell notes with sharps only). | engineering C11, musicologist §4 |
| D10 | Resolution | Played after every answer, right or wrong, with the keys lit in time. Plays by itself only with autoPlay on; it can always be replayed. On a wrong answer, only the correct note and its path play. | musicologist §4, engineering C12 |
| D11 | Tab label and layout | "Degrees" (it "Gradi"…). Content-sized tab columns with the icon above and a 12 px label. No label cut at 320 px in any language. "Training" keeps its name. | designer §4, engineering §1.3, C8, C9 |
| D12 | Pager after a functional exercise | Home returns to the Degrees page, the page the exercise started from, as the interval exercises return to Training. The app still opens on Training. | PM FE1-05, engineering C10 |
| D13 | Stats in phase 1 | An "Intervals / Degrees" switch. Degrees section: Questions, Accuracy and Best day tiles, plus a "By degree" card in scale order. The 30-day chart comes in phase 2. Opened from the Degrees page or exercise, the sheet shows Degrees first. | designer §8, PM FE1-10, engineering C13 |
| D14 | Digit shortcuts 1–7 | Phase 2 (gated ideas). | PM, engineering C14 |
| D15 | Sine timbre | The cadence spike decides; if a sine bass is inaudible on phones, only the cadence overrides it. | musicologist §2.3, engineering C15 |
| D16 | Note duration | Fixed cadence tempo. The question note uses the user's `noteDuration`. | engineering C16 |
| D17 | Playback when a sheet opens | Same as today in both domains (no change). | engineering C17 |
| D18 | Domain boundary | Enforced with an ESLint `no-restricted-imports` rule from the first code in `src/functional/` (`eslint.config.js`): `src/functional/` imports no interval-domain logic or hooks, and only `App.tsx` and the test helpers import from it. Allowlisted shared modules: `logic/days`, `logic/settings` and, since story #144, the neutral singing modules of the SP-4 exception (D21): `logic/attempt`, `logic/mic`, `logic/points`, `logic/singing` and `app/useSingAttempt` (shared infrastructure such as `audio/*`, `app/useMicFrames` and the shared components is never restricted). Any other interval-domain module stays forbidden; a new exception is recorded here. | engineering §3.1, SP-4 |
| D19 | Phase 1 release | **Product owner:** production behind a runtime feature flag `degrees`, off by default; testers opt in once with `/?degrees=on`. The flag and the presentation pages wait for the user test's go. | PO; PM Q4, FE2-08 |
| D20 | Minor keys (story #136) | Levels 5 `1 2 ♭3 4 5` and 6 `1 2 ♭3 4 5 ♭6 ♭7 7` are both **narrow** (musicologist §1.2's "narrow → wide" for level 6 comes with a later wide-minor change; no wide minor positions are defined). Minor cadences `m-ivVi`, `m-iiVi`, `m-V7i` in two positions (musicologist §2.2), raised 7 in V, no Picardy third. The degree row gets a top row for the flat degrees (designer §7.2) only when the level asks one; the exercise badge reads "Minor · Level 6" (major unchanged). Feedback writes ♭ ("It was ♭3"); accessible names spell it ("Degree flat 3"). The Degrees stats show one "By degree" card per mode with answers. Not checked by ear. | musicologist §1.3, §2.2, §4.1; designer §6.1, §7.2, US-19; engineering E2-03 |
| D21 | Singing a degree (story #144) | Sing is a practice of the Degrees page (a Listen / Sing toggle, Training's, stored in the functional key; it never starts the microphone, Start does). The cadence plays, then the user sings the degree asked: no Note button, the degree is never played before the answer. The voice range comes from `rangeForVoices` of the settings' voices, passed by `App`; the tonic may lie in any octave, so that the target and the cadence's upper voices fit (the bass may lie below the voice); the key rule of D2 is kept by pitch class. The cadence's bass never goes below MIDI 36 (C2), since lower notes are barely audible on phone speakers: the tonic floor is raised to MIDI 48 (C3) (`MIN_BASS_MIDI`, `tonicsForRange`), the upper voices still fitting the range (with Bass alone: tonics C3 … F3). Evaluation, points and hold ring are interval singing's (shared modules, SP-4, the allowlisted exception of D18): octave-folded, 3/2/1/0 stars; on a miss the result names the degree sung only when it differs from the one asked (a few cents out of tolerance names nothing); the resolution replay reveals the answer, so before the first hit it counts as a hint; at the first hit it plays by itself with autoPlay on (D10). The level is the one chosen for Listen; no level offers in Sing. Nothing is stored (no statistics, recent log, adaptive data or streak): story #145. | musicologist §1.6; engineering SP-4, E4-01 |
| D22 | Chromatic degrees (story #137) | Levels 7 `1 2 3 4 ♯4 5 6 ♭7 7` and 8 (all twelve `1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7`) are **major-based** (major cadences, mode `major`) and **wide** (like level 4: any octave of the degree in the fixed band, so `♭2` and `♯4` need no narrow positions; mastery asks both positions for every degree, altered ones included). One spelling per pitch class, the musicologist's: `♭2 ♭3 ♯4 ♭6 ♭7` (♯4, never ♭5: the leading tone of V); the ids `b3 b6 b7` are the minor ones reused, so stored answers, statistics and adaptive keys share them, the `mode` keeping a minor `b7` and a major-chromatic `b7` apart (mastery of 7–8 counts only major answers). Resolution paths in the major table (musicologist §4.1): ♯4–5–1, ♭7–1', ♭3–2–1, ♭6–5–1, ♭2–1. Level up stays one chain, 1 to 8: level 6 (minor) offers level 7, naming the mode that changes ("ready for level 7 (Major)?"). Level down follows an explicit map (`LOWER_LEVEL` in `mastery.ts`): the previous level, except level 7, which offers the major level 4 (a user missing ♯4 or ♭7 in major needs the major scale, not minor); level 8 offers level 7. The degree row reuses #136's two rows: the five altered slots on the top row between their neighbours (no key between 3 and 4 nor between 7 and 1), shared with the sing exercise's `DegreeMap`; DOM and tab order are pitch order; accessible names spell the accidental (`functional.degree.sharp`, `functional.sharp`, in all six languages). Below 348 px (320 px phones) the row drops the piano layout as #136's minor levels do and wraps to rows of four keys in pitch order, 64 px tall (level 8: `1 ♭2 2 ♭3 / 3 4 ♯4 5 / ♭6 6 ♭7 7`). The Degrees stats list a chromatic degree in the major card, in pitch order, only once it has answers (designer §8's twelve rows would show five empty rows to every major-only user). Sing works at levels 7–8 unchanged. Not checked by ear. | musicologist §1.1, §1.2, §4.1; designer §7.2, §8, §10.4 |

Outside the epic: the engineering review confirmed a bug in the interval exercise in short landscape (answers covered by the sticky bar and not tappable, Skip below the fold). See [engineering.md §5.1](engineering.md) and [eng-scratch/](eng-scratch/).
