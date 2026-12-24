Scope: `src/features/functional/`, the Degrees domain: scale-degree ear training (epic #109, decisions D1–D33 in `docs/functional/README.md`). The rules for the whole app are in the root `CLAUDE.md`, the vocabulary (round, answer, session, sung round) in `GLOSSARY.md`.

Details live in each module's header and JSDoc: read the header before changing a module and keep it current. This file is the map and the rules that span modules.

## Where to read

| Topic | Read |
|---|---|
| Levels, modes, registers, custom set, melody and chord levels | `logic/levels.ts`, `core/music/logic/degrees.ts` (spelling, D22), `logic/degrees.ts`, `logic/chords.ts`, `logic/data.ts` header (custom, D33) |
| Question generation, adaptive selection | `logic/question.ts`, `logic/adaptive.ts`, `logic/random.ts` (injectable `Rng`) |
| Level offers (mastery) | `logic/mastery.ts` (stint, wide register, lower level), `logic/sing.ts` (Sing) |
| Playback timelines, resolution, compare | `logic/timeline.ts`, `logic/resolution.ts`, `app/useFunctionalPlayback.ts` |
| The Listen exercise | `app/useFunctionalTraining.ts` (melody and chord rounds), `app/round.ts`, `components/FunctionalExercise.tsx` (layout, focus, shortcuts D32), `components/DegreeRow.tsx` (the staircase of keys) |
| The Sing exercise | `app/useFunctionalSing.ts`, `components/FunctionalSingExercise.tsx`, `logic/sung.ts`, shared pieces in `core/singing/` |
| The Degrees page ("In key" on screen) | `components/DegreesPage.tsx` |
| Persisted data and statistics | `logic/data.ts` header (every field), `logic/record.ts` (what a round records), `logic/stats.ts`, `storage.ts`, `app/useFunctionalStore.ts`, `components/FunctionalStats.tsx` |

## Rules that span modules

- **`mode` on everything.** Every answer, statistic, mastery check and level offer carries its `mode`; the tonic is always `1`.
- **Round, answer, note.** A round is one question asked and answered; a melody round holds one answer per note. `history` and `recent` hold answers (per-degree breakdown, adaptive scores, mastery read them); `rounds` holds one result per round (Questions, Accuracy, best day and chart read it through `dayResults`, matching the session counter). What a listening round writes is decided in one place, `logic/record.ts` (`recordRound`: the answers, the round's one result, its verdict): the hook only hands it the finished round, and a change to what gets recorded updates that header, with `data.ts` (the shape) and `stats.ts` (the tallies) pointing to it.
- **Chords stay out of degree learning.** A chord answer goes to `history` only (never `recent` nor `adaptive`), so it cannot move degree mastery or level offers; melody rounds make no level offer.
- **Custom set.** Answers and sung rounds on it are logged without a level: they join no stint and do not end the one in progress.
- **Exercise chip.** One chip on the Degrees page says the whole setup ("Single note · Major · Level 2", "Melody 2 · Major · Level 4") and opens one sheet with the kind (single note, melody, chords), then the level lists that apply to it and, for Custom, the degrees (`CustomDegrees`). Melodies submit on the last note; with the `melodyCheck` setting a Check button does, and the last note can still be undone (`app/round.ts`: `submitted` decides, not the number of entries). `writeDegree` (`core/music/logic/notation.ts`, shared with Voice) writes degrees as Italian readers do, in Roman numerals; every other language uses digits. After a melody the strip lines the answer up with the target, and a missed step replays alone.
- **Sung rounds are their own data** (`sung`, stars), never merged with the answers; both mark the day for the streak.
- **Playback.** A key lights only when its note reaches the speaker (`highlightPlan` timers, never per frame); compare taps are never scored nor stored; replays (key, note, way home) change nothing. After the answer the screen offers the way home; after a miss of a single note also Compare (the degree chosen, then the right one) and Try again, an unscored round on one of the two (`retryQuestion`).
- **First rounds.** The introductory rounds (`shared/logic/intro.ts`) add one line, the way home from the degree; nothing is stored for it.
- **Layout.** Every control at least 44 px; the frame is `ExerciseColumns` (see `core/ui/components/`), and the outcome replaces the question. The keys of the staircase are seven fixed slots, so a degree never moves; below 348 px they become rows of four. Run `npx playwright test --grep "@landscape|@layout"` after any change of text or layout here.
- **Storage.** Fourth key `ear-training-intervalli:functional`, on `versionedStore`. A new field is optional and validated in `sanitizeFunctionalData`, with no version bump; saving waits for a change after load, so an unknown or future version is never overwritten and users who never open Degrees get no key.
