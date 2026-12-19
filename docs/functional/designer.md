# Functional ear training (#109): UX/UI design spec and user stories

Author: UX/UI designer (one of three independent experts). Scope: interaction, layout, accessibility and visual rules. Pedagogical content (which degrees per level, which cadences, resolutions, key-change cadence) and scope decisions are left to the musicologist and the PM; where the UI depends on them I state the assumption I designed for.

Files referenced (all in ``):

- Current UI (390x844 unless noted), in `screens/`: `home-tuner.png`, `home-training.png`, `home-piano.png`, `exercise-before.png`, `exercise-after.png`, `stats.png`, `landscape-training.png` and `landscape-exercise.png` (844x390).
- Mockups (HTML + PNG at deviceScaleFactor 2), in `mockups/`: `01-start.png`, `02-exercise-before.png`, `03-exercise-correct.png`, `04-exercise-wrong.png`, `05-chromatic-12.png`, `06-landscape-exercise.png` (844x390), `07-stats.png`. Shared stylesheet `mockups/mockup.css` uses the real light / sky tokens from `src/index.css`. Yellow boxes are annotations, not UI.

---

## 1. Assumptions

| # | Assumption | Who confirms |
|---|---|---|
| A1 | The tab label is **"Degrees"** (it Gradi, es Grados, pt Graus, fr Degrés, de Stufen). It is short in every language and names what the user answers. Fallback if testers find it unclear: "Key" (it Tonalità). | PM |
| A2 | Phase 1 has **no settings on the page except the level** (no key picker, no cadence picker, no direction). The key and cadence change by themselves. | PM, pedagogue |
| A3 | Every new round **plays the cadence then the note** when the key changed. When the key did not change, it still plays both (simplest rule). The UI also supports "note only when the key is unchanged" without changes. | Pedagogue |
| A4 | After an answer the app plays **the correct note's resolution to the tonic** (e.g. 7→1, 4→3→2→1). Which path is used is pedagogical; the UI only needs the list of degrees it goes through. | Pedagogue |
| A5 | The feedback names the **note and key** under the degree ("B in C major"), with note names from `noteName()` in the user's language. Removable without layout change. | Pedagogue |
| A6 | No custom level in phase 1 (numbered levels only). | PM |
| A7 | The Training tab keeps its label. Optional proposal (section 13): rename it "Intervals" so the pager, the Stats switch and the presentation pages use the same two names. | PM |

## 2. What the current UI tells us

- The pager tabs (`home-training.png`) fit three labels comfortably. **With four tabs at 390 px each tab has about 79 px for content** (358 px tablist − 8 px padding, ÷ 4, − 8 px tab padding). I measured the app's real text (`text-sm font-semibold`, system font):
  - Italian "Accordatore" is 84 px and "Allenamento" 85 px. Both are cut off **even without the icon**.
  - With the icon beside the label (+20 px), German "Stimmgerät" (78 px) and French "Accordeur" (71 px) are cut off too.
  - At `text-xs` (12 px) the longest label ("Allenamento") is 73 px.

  So, with four pages, the icon goes **above** the label and the label drops to 12 px (`01-start.png`). Section 4 has the rule.
- **Existing defect, found while grounding:** in short landscape the interval exercise pushes the answer buttons and Skip/Next below the fold (`landscape-exercise.png`). Only the top edge of the answers shows. This breaks the CLAUDE.md short-landscape rule. The new page must not copy that layout (section 9). I recommend the PM files a separate bug for the interval exercise.
- What carries over unchanged: the Start circle and chips (`home-training.png`), the card with the question and the round play button, the bottom area with a feedback slot and Skip/Next (`exercise-after.png`), SessionBar, and the Stats sheet structure (tiles, 30-day chart, per-item bars: `stats.png`).

## 3. Design principles applied

1. **Same app, new page.** Every element reuses an existing pattern: Start circle, chips + OptionSheet, question card, round play buttons, SessionBar, SuggestionBanner, feedback card, Next/Skip, Stats tiles/chart/bars. The only new control is the **degree row**.
2. **Position = pitch.** Degree buttons sit in a fixed horizontal row from low to high, like a keyboard. A degree always appears in the same place, at every level and in every phase. This spatial memory is the main design idea, and it scales to 12 degrees and chords without a redesign.
3. **No didactic text.** No explanations of "cadence", "degree" or "tonic", and no first-use tutorial. The labels are single words ("Cadence", "Note") and the state is shown through colour, icons and playback highlights. (Softened later: the root `CLAUDE.md` now allows one short line next to a control that needs it, "Less text, clearer UI"; a mandatory tutorial stays out.)
4. **Colour roles strictly** (section 12).

## 4. Pager: fourth page

- Second entry in `pages` after Training: **Training (Intervals) / Degrees / Piano / Tuner**. The pager opens on Training (`initialPage={0}`, `TRAINING_PAGE`).
- **Icon:** a new `DegreeIcon`: the scale-degree caret over a "1" (the ^1 notation), drawn like the other stroke icons (see the selected tab in `01-start.png`). It is not a solfège glyph.
- **Tab layout with 4 pages:** the icon sits above the label and the label is `text-xs`. The tab keeps `min-h-11` (44 px): 15 px icon + 2 px gap + 16 px line plus padding. Below 360 px the icon is hidden (as today at < 379 px) and the label stays `text-xs`.
- **Truncation rule:** no tab label is cut off at ≥ 360 px in any language. At 320 px truncation with an ellipsis is accepted, because the full label stays the tab's accessible name (the text stays in the DOM). A `@layout` E2E test checks `scrollWidth <= clientWidth` on every tab at 360 px for every language.
- The indicator, arrow keys, Home/End, swipe, `inert` on pages out of view and the `relative` panel all come from `HomePager` with no change (it already sizes everything by `count`).

## 5. Start state (`01-start.png`)

- An `sr-only` `<h2>` ("Train degrees in a key").
- **Start** is the same component and size as Training's (176 px brand circle with rings), with the same label "Start".
- Below it, one chip, **"Level N"**, which opens an `OptionSheet` titled "Level". Each option is "Level N" with a hint listing its degrees as numbers: "1 3 5", "1 2 3 4 5 6 7", "1–7 · wide range" (the content is the pedagogue's call; the hint format is a short list of numbers, never a sentence). Picking an option applies it and closes the sheet, as today.
- **No Listen/Sing toggle until phase 4.** In phase 4 it takes the same slot above Start as on Training, so both pages share one structure.
- Phase 2: if the PM adds a major/minor choice outside the levels, it becomes a chip left of the level chip, opening an `OptionSheet` (same pattern as the direction chip). If the levels decide the mode, there is no chip and the exercise badge says "Minor · Level 6" (`05-chromatic-12.png`).
- **Audio unsupported:** the same `role="alert"` message replaces Start (`start.unsupported`).
- **First use:** identical to every later visit: no badge, no tour, no helper text. The first round starts with the cadence, which teaches the flow by itself.

## 6. Exercise

### 6.1 Anatomy, top to bottom (`02-exercise-before.png`)

1. **Header** (shared): the logo becomes a Home button and the streak flame is shared.
2. **SessionBar** (reused): "← Home" and "correct/answered · %".
3. **SuggestionBanner** (reused, `secondary`), only when there is a suggestion, in the same place as in listening.
4. **Question card:**
   - The badge shows the level, plus the mode once there is more than one ("Level 1"; phase 2: "Minor · Level 6").
   - The `<h2>` is "Which degree did you hear?".
   - The **two play buttons sit side by side and centred: Cadence (60 px) and Note (80 px).** Note is bigger because it is the question; Cadence is the context.
   - Each button has a one-word visible label under its icon, which CLAUDE.md allows for non-obvious icon buttons.
   - Icons: Cadence uses three chord blocks, Note a single note.
5. **Degree row** (section 7).
6. **Bottom area** (reused, sticky on phones): the feedback live region (an empty `min-h` placeholder before the answer, so nothing jumps), then **Skip this question** (dashed, neutral) before the answer and **Next** (brand) after it.

### 6.2 Audio controls and sequence

| Event | What plays | UI |
|---|---|---|
| Start / Next with `autoPlay` on | Cadence, a short gap, then the note | Cadence shows the playing state (brand fill + `Waveform`), then Note shows it |
| Start / Next with `autoPlay` off | Nothing (`played: false`) | Focus moves to **Note** |
| Tap **Note** when the cadence has not been heard in this round | Cadence, then the note | As above |
| Tap **Note** after that | The note only | Note shows the playing state |
| Tap **Cadence** (any time, also after the answer) | The cadence only | Cadence shows the playing state |
| Tap either button while something plays | The current audio stops, then the requested part plays (no queue) | The playing state moves to the button that was tapped |
| Answer | The current audio stops, then the correct note and its resolution play (A4) | The key being heard lights up (section 7.3) |
| Home, the app goes to the background, or a sheet opens | Stops | — |

- Replays never affect the score, the statistics or the adaptive weights (decided).
- The labels are fixed: "Cadence" and "Note". Fixed labels help voice-control users (WCAG 2.5.3) and muscle memory. The playing state is added to the accessible name ("Note (playing)", existing `exercise.playing`).
- **New key badge** (`02-exercise-before.png`): a small neutral pill ("New key", `surface-2` / `muted`) on the Cadence button, shown for the whole round when its key differs from the previous round's. It is not shown on the first round of a session. It is part of Cadence's accessible name ("Cadence, new key"). It is information, not progress or an outcome, so it is neutral and never `secondary`.
- **Audio error:** the same `role="alert"` line under the play buttons ("Unable to play audio. Tap "Note" to try again.").

### 6.3 Answer, feedback, compare

**Correct** (`03-exercise-correct.png`):
- The tapped key gets a `success` border with a check mark (the same `animate-pop` as listening; none with reduced motion).
- Every other key changes to `muted` text but stays readable.
- The feedback card (success/50 border, success check) reads "**Correct!** It was 7", with "B in C major" on the next line in `muted`.
- At the card's right edge sits a small **replay-resolution** button whose visible label is the path ("▶ 7→1"), in accent text.
- The resolution plays by itself once. While each of its notes sounds, the matching key lights up (section 7.3).

**Wrong** (`04-exercise-wrong.png`):
- The tapped key gets a `danger` border, a cross and `animate-shake`. The correct key gets a `success` border and a check.
- The card (danger/50 border, danger cross) reads "**Not quite.** It was 3", with "You chose 4" on the next line.
- The card has the same resolution button. What plays: the correct note, then its resolution. The tone stays warm ("Not quite.", the existing string). No sound effect marks the error.

**Compare after the answer:**
- Until Next, the degree keys stay **enabled**, and tapping one plays that degree in the round's key and register. This lets the user hear 4 against 3 right after the mistake.
- It changes nothing in the score.
- The group's accessible name changes from "Choose the degree" to "Listen to the degrees".
- Because the keys stay enabled, "muted" is `text-muted` on the normal surface, **not** 45% opacity: enabled controls must meet 4.5:1 text contrast (WCAG 1.4.3).
- Focus still moves to Next after the answer.
- If the PM cuts this from phase 1, the keys are disabled after the answer, as in listening (then opacity is allowed).

**Skip / Next:** same as listening. Skip records nothing; Next starts a new round (new key per A3) and the audio follows the table above.

## 7. The degree row

### 7.1 Phase 1: 7 degrees (`02-exercise-before.png`, `03-exercise-correct.png`)

- The grid has 14 equal columns and each degree spans 2 of them, so it is a 7-slot row from low to high, 1 to 7. At 390 px each key is about 46 px wide by **112 px tall** (portrait phone). Tall keys fill the space between the card and the bottom bar and are easy to hit with a thumb (the minimum is 44x44).
- Each key shows a big numeral (`font-display`, about 28 px). There is no caret on the face: a plain number reads best at that size. Accessible name: "Degree 5" (it "Grado 5"…). Visible "5" is inside the name (2.5.3).
- **Degrees outside the level** (for example 2, 4, 6, 7 at level 1) are **empty slots**: a dashed outline with a dot. They are `aria-hidden`, have no button, take no tab stop and cannot be tapped. This keeps every degree in its place, so 5 never moves when the level grows. When a level adds a degree, its slot simply becomes a key.
- The tonic (1) looks like every other key. It is not coloured, because colour has a single role.
- Tablet/desktop (`lg`): the same row in the right column of the existing two-column exercise grid, with keys up to 72 px wide and 160 px tall.

### 7.2 Phase 2: 12 chromatic degrees (`05-chromatic-12.png`)

- The same component gets a second row on top. The chromatic degrees ♭2, ♭3, ♯4 (or ♭5), ♭6 and ♭7 sit **between** their neighbours, like the black keys on a piano. Each spans 2 grid columns starting one column later. There is no key between 3 and 4.
- Top keys use the `surface-2` fill and are shorter (64 px); bottom keys are 88 px tall. Top keys are not black: piano black and white belong to the Piano page, and black buttons would clash with the dark theme.
- **DOM/tab order is pitch order** (1, ♭2, 2, ♭3, 3, 4, ♯4, 5, ♭6, 6, ♭7, 7). The visual rows come from CSS grid placement, so keyboard and screen-reader order follow the music.
- Accessible names spell out the accidentals: "Degree flat 3" and "Degree sharp 4", with translations for each language. Screen readers read ♭/♯ unreliably, so the symbols are `aria-hidden` and the words are `sr-only`.
- Chromatic degrees outside the level are empty slots, as in phase 1. Whether to spell ♯4 or ♭5 is the pedagogue's choice; the slot is the same either way.
- The row is the same height in portrait (152 px for two rows) and fits short landscape (section 9).

### 7.3 Playback highlight

- While the app plays a degree (resolution, compare, phase 3 melodies), the key for that degree is highlighted in **accent**: `accent-soft` fill, `accent-strong` border, `accent-text` numeral (the key "1" in `03-exercise-correct.png`). Accent is the playback colour, so this matches "the target note" usage elsewhere.
- The highlight lasts as long as the note sounds and moves key by key. With reduced motion it switches without a transition; it is never removed, because it is state, not motion.
- It is not announced to screen readers: the resolution path is in the replay button's name.

### 7.4 Phase 3 and 4 on the same row

- **Chord functions:** the same 7 slots, labelled with Roman numerals (I ii iii IV V vi vii°). Case and ° are visible; accessible names say "chord 2, minor" and so on, with strings from the pedagogue. Borrowed chords in phase 3 or later use the top row as in phase 2.
- **2–3 note melodies:** an **answer strip** above the row shows the slots to fill ("5 · _ · _"), with an undo icon button (Backspace icon, accessible name "Undo") at its right. Tapping keys fills the strip from left to right. The answer is checked when the last slot is filled, with no extra Check button. Feedback marks each slot with `success` or `danger` and plays the melody with the playback highlight. The card's Note button becomes "Melody" (same icon family).
- **Singing (phase 4):** the Listen/Sing toggle appears on the Start page. The sing exercise reuses the singing layout (record bar, guide). The degree row is not an input there; it can show the target key highlighted in accent, as the result strip does today. The microphone rules from CLAUDE.md apply unchanged: it starts only on a user gesture and stops when the page leaves the view or the app goes to the background.

## 8. Stats sheet section (`07-stats.png`)

- **Domain switch at the top:** a segmented radiogroup, **Intervals | Degrees** (same style as today's Listen/Sing switch, accessible name "Section"). The existing **Listen | Sing** switch appears **below** it only when the selected domain has more than one practice: Intervals now, Degrees from phase 4. Phase 1 Degrees shows no second switch.
- **Initial domain:** Degrees when Stats is opened from the Degrees page or during a functional exercise; otherwise Intervals. This mirrors how the initial practice follows `settings.practice` today.
- **Content for Degrees** (the same components as for intervals, data from the functional store):
  - Tiles: Questions, Accuracy, Best day. Best day is highlighted in `secondary` when today matches it, as today.
  - The 30-day cumulative chart, the same SVG, in `accent-strong`, with its `sr-only` table.
  - A **"By degree"** card: one row per degree **in scale order** (1→7; phase 2: chromatic order with 12 rows), never sorted by score. Each row has the numeral, an `accent-strong` bar and a percentage. An untried degree shows "–" and an empty track. The row's accessible name is "Degree 4: 9 of 18".
  - Weak degrees are **not** flagged with `secondary`, `danger` or icons (colour-role rule).
  - Phase 3: a "By chord" card in the same format.
- **Empty:** with Degrees selected and no functional data, the tiles show "0 / – / –" and the existing "Nothing here yet" card is shown (`stats.empty`). No call to action.
- **Reset:** the existing button. It is visible when **either** domain has data and clears both domains, never settings. The confirmation title "Reset all statistics?" already says "all", so it can stay. If the PM wants it explicit: "Reset all statistics (intervals and degrees)?" (title only, no paragraph).
- The two domains are never merged into one chart or total (decided).

## 9. Short landscape (`06-landscape-exercise.png`, 844x390)

The requirement is that **the play buttons, every degree key and Skip/Next are visible without scrolling** at 844x390 and also at 667x375 (iPhone SE turned sideways).

- **Exercise:** two columns, `5fr | 7fr`, below the compact header.
  - Left: SessionBar, then the question card (badge, title, then Cadence + Note centred).
  - Right: the degree row, which **stretches to the free height** (`flex-1`, keys at `height: 100%`); then the feedback card; then Next/Skip at `min-h-13` (52 px) instead of 64.
  - No sticky gradient bar is needed: nothing scrolls.
  - The phase 2 two-row layout fits too: the free height of about 150 px splits into a 60/40 ratio between the rows.
- **Start page:** the same as Training in landscape (`landscape-training.png`): the Start circle (`size-36`) and the chip column side by side. In phase 4 the Listen/Sing column sits on the left.
- **Stats** in landscape: unchanged. It is a scrolling sheet, which the short-landscape rule permits because its main action is reading.

## 10. Accessibility

### 10.1 Names and announcements

| Element | Role / name | Notes |
|---|---|---|
| Tab | `tab`, "Degrees" | Icon `aria-hidden` |
| Start page heading | `h2` (`sr-only`), "Train degrees in a key" | |
| Exercise heading | `h2`, "Which degree did you hear?" | Labels the `section` |
| Cadence | `button`, "Cadence"; "Cadence, new key"; "Cadence (playing)" | |
| Note | `button`, "Note"; "Note (playing)" | |
| Degree row | `group`, "Choose the degree"; after the answer "Listen to the degrees" | |
| Degree key | `button`, "Degree 5" (phase 2: "Degree flat 3"); after the answer + ", correct answer" or ", your answer" (existing suffix strings) | Empty slots `aria-hidden` |
| Feedback | `aria-live="polite" aria-atomic="true"`: "Correct! It was 7. B in C major." / "Not quite. It was 3. You chose 4." | Same region as listening |
| Resolution replay | `button`, "Resolution 7 to 1" (visible "7→1": the arrow is `aria-hidden`, "to" is `sr-only`, "Resolution" is `sr-only`) | |
| Stats domain switch | `radiogroup`, "Section"; radios "Intervals", "Degrees" | |
| By-degree row | `li` labelled "Degree 4: 9 of 18" | Visual parts `aria-hidden`, as today |

- There is **no announcement during audio** with `autoPlay` off: the screen-reader user starts each sound.
- The "New key" information is in the Cadence name. It is not announced on its own, so it never talks over the cadence.

### 10.2 Focus

- **New round** (Start, Next, a level change from the suggestion banner): focus moves to **Note**, with `autoPlay` on or off.
  - With autoPlay off this is required (as in listening).
  - With it on, it avoids leaving focus on the bottom button, where today it stays on the same DOM node, which turns from Next into Skip. A second Enter would then skip the new question.
  - Open point for the interval exercise: worth aligning it there.
- **After the answer:** focus moves to **Next** (as listening).
- **Home:** the pager reopens on Training (existing behaviour). Proposal: when coming back from a functional exercise, reopen on Degrees, so the user lands where they started. This needs `initialPage` to follow the last domain. Flagged for the PM: CLAUDE.md says "always opening on Training".
- Closing the level sheet returns focus to the level chip (`Modal` behaviour).

### 10.3 Keyboard

- Everything can be reached with Tab in visual order. Enter and Space activate.
- **Digit shortcuts (Could):**
  - Keys 1–7 answer, or play the degree after the answer.
  - They are active **only while focus is inside the exercise section** and no dialog is open, which meets the WCAG 2.1.4 "active only on focus" exception.
  - They are not shown in the UI (no helper text). They are a bonus for keyboard users and are documented in the README only.
  - Phase 2: digits still pick diatonic degrees; chromatic keys are reached with Tab.
- No arrow-key roving inside the row: there are at most 12 tab stops, and standard Tab behaviour is more predictable.

### 10.4 Other

- Touch targets are ≥ 44x44 everywhere (degree keys about 46x112 in portrait and 46x64 for chromatic top keys).
- Correct and wrong are never shown by colour alone: a check or cross icon, the feedback text and the sr suffix go with the colour (WCAG 1.4.1).
- Reduced motion: no pop, shake, rings or rise. Playback highlights and playing states stay visible.
- Dark theme and every palette work for free through the tokens. `palettes.test.ts` already checks contrast for the tokens used.
- The text grows to 200% without clipping. Degree numerals are `font-display` at fixed rem sizes, and the keys' height is a minimum, not fixed.

## 11. States checklist

| State | What is visible |
|---|---|
| Page, first visit or later | Start + Level chip (`01-start.png`) |
| Page, audio unsupported | Alert instead of Start |
| Round start, autoPlay on | Cadence playing, then Note playing; keys idle; Skip |
| Round start, autoPlay off | Nothing playing; focus on Note; keys idle; Skip |
| Key changed | "New key" pill on Cadence (`02-exercise-before.png`) |
| Level with few degrees | Empty slots in place of the missing degrees (`02-exercise-before.png`) |
| Answered correct | Success key, muted others, feedback card, resolution playback highlight, Next (`03-exercise-correct.png`) |
| Answered wrong | Danger key + success key, feedback with "You chose", Next (`04-exercise-wrong.png`) |
| Compare after the answer | Keys play on tap; the group renamed |
| Audio error | Alert under the play buttons |
| Suggestion | `secondary` banner under SessionBar; accept = accent, Stay here = muted |
| Stats, Degrees empty | Tiles 0/–/– + "Nothing here yet" |
| Stats, Degrees filled | Tiles, chart, By degree (`07-stats.png`) |

## 12. Colour roles

| Element | Token(s) | Role |
|---|---|---|
| Start, Next | `bg-brand`, `accent-ink` | Action |
| Cadence / Note buttons idle | `accent-soft` fill, `accent/50` border, `accent-text` | Action / playback |
| Cadence / Note playing | `bg-brand` + Waveform | Playback |
| Degree key idle | `surface`, `line` border, `ink`; hover `accent` border + `accent-soft` | Neutral; selection on hover |
| Degree key sounding | `accent-soft`, `accent-strong` border, `accent-text` | Playback (target note) |
| Correct key / feedback | `success` border and icon | Outcome |
| Wrong key / feedback | `danger` border and icon | Outcome |
| Other keys after the answer | `surface`, `line`, `muted` text | Neutral |
| Empty slot | Dashed `line`, `line` dot | Neutral |
| Chromatic top key | `surface-2` fill | Neutral |
| "New key" pill, level badge | `surface-2`, `muted` | Neutral information |
| Resolution replay | `accent-text` icon/label, `line` border | Action |
| Streak flame, best-day tile, suggestion banner | `secondary` | User progress / gentle hint |
| Stats bars and chart | `accent-strong` (bars), `accent` gradient (area) | Progress chart |

Forbidden here: `secondary` on any button or to flag a weak degree, `success`/`danger` outside outcomes and reset, and colour as the only signal.

## 13. Proposed strings (English reference; one key per string, all languages)

`pager.degrees` "Degrees" · `functional.title` "Train degrees in a key" · `functional.question` "Which degree did you hear?" · `functional.cadence` "Cadence" · `functional.note` "Note" · `functional.newKey` "New key" · `functional.answers.group` "Choose the degree" · `functional.answers.compare` "Listen to the degrees" · `functional.degree` "Degree {degree}" · `functional.degree.flat` "flat {n}" · `functional.degree.sharp` "sharp {n}" · `functional.was` "It was {degree}" · `functional.chosen` "You chose {degree}" · `functional.inKey` "{note} in {key}" · `functional.key.major` "{note} major" (phase 2 `functional.key.minor`) · `functional.resolution` "Resolution" · `functional.resolutionTo` "to" · `functional.levelDegrees` (hint, built from numbers, no words) · `stats.section` "Section" · `stats.section.intervals` "Intervals" · `stats.section.degrees` "Degrees" · `stats.byDegree` "By degree" · `stats.degreeValue` "{degree}: {correct} of {n}". Reused: `start.begin`, `start.level`, `exercise.correct`, `exercise.wrong`, `exercise.next`, `exercise.skip`, `exercise.playing`, `exercise.audioError`, `answers.correctSuffix`, `answers.wrongSuffix`, `stats.*`.

Optional (A7): `pager.train` "Training" → "Intervals" (it Intervalli, es Intervalos, pt Intervalos, fr Intervalles, de Intervalle; all ≤ 70 px at 12 px).

---

## 14. User stories (UX side)

Tags: **[P1]** phase 1 … **[P4]** phase 4. "Must / Should / Could" is my suggested priority; the PM decides scope.

### Navigation and start

**US-01 [P1] Must: find the new practice.** As a learner, I want the functional practice as a fourth page of the home pager, so that I can reach it the same way as Tuner and Piano.
- The tablist shows four tabs in this order: Intervals (Training), Degrees, Piano, Tuner. The pager opens on Intervals.
- With four tabs, every tab shows its icon above a 12 px label. No label is cut off at 360 px width in any of the six languages (E2E `@layout`).
- Arrow keys, Home/End and swipe reach the fourth page. Its tab gets `aria-selected="true"` and the other pages are `inert`.
- In short landscape the tabs and the page's main action are visible without scrolling.

**US-02 [P1] Must: start a round in one tap.** As a learner, I want a single Start button on the Degrees page, so that I can begin without configuring anything.
- The page shows only the Start button and the level chip. There is no helper text and no Listen/Sing toggle.
- Tapping Start opens the exercise. With `autoPlay` on, the cadence plays, then the note.
- When Web Audio is unsupported, an alert replaces Start.
- The Start button has the same size and look as Training's.

**US-03 [P1] Must: choose a level.** As a learner, I want to pick a level and see which degrees it uses, so that I know what I will be asked.
- Tapping the level chip opens a sheet titled "Level", with a radio list. The current level is checked.
- Each option shows its degrees as numbers (e.g. "1 3 5") and nothing else.
- Picking an option closes the sheet and updates the chip. Focus returns to the chip.
- The level is stored in the functional store only; the interval levels do not change.

### Exercise

**US-04 [P1] Must: hear the key, then the note.** As a learner, I want the key set by a cadence before the note, so that I can judge the note's role in the key.
- With `autoPlay` on, each new round plays the cadence, then the note. Cadence and Note each show the playing state while their part sounds, and their accessible names gain "(playing)".
- With `autoPlay` off, nothing plays on Start or Next, and focus moves to Note.
- The first tap on Note in a round where the cadence has not sounded plays the cadence and then the note. Later taps play the note only.
- Tapping a play button while audio plays stops it and plays the requested part.

**US-05 [P1] Must: replay the cadence any time.** As a learner, I want to hear the cadence again whenever I lose the key, so that I can answer by function without guessing.
- The Cadence button sits next to Note and works before and after the answer.
- Replaying the cadence or the note changes nothing in the score, the statistics or the adaptive weights (unit test on the logic, component test on the flow).
- Cadence is reachable by keyboard and has the accessible name "Cadence".

**US-06 [P1] Should: notice a key change.** As a learner, I want to know when the key has changed, so that I re-anchor my ear before answering.
- When the round's key differs from the previous round's, a neutral "New key" pill appears on the Cadence button for that round. It does not appear on the first round of a session.
- The Cadence button's accessible name becomes "Cadence, new key".
- The pill uses only neutral tokens (`surface-2`, `muted`).

**US-07 [P1] Must: answer on a stable degree row.** As a learner, I want the degrees laid out low to high in fixed places, so that I build a spatial map of the scale.
- The degree row has 7 slots in order 1–7. Each degree keeps its slot at every level.
- Degrees not in the level are empty slots: they are not buttons, they are not in the accessibility tree and they take no tab stop.
- Each key shows the bare numeral, has the accessible name "Degree N" and is at least 44x44 px (portrait phone: about 46x112).
- The row's group is named "Choose the degree".

**US-08 [P1] Must: get warm, clear feedback when I am right.** As a learner, I want my correct answer confirmed and its resolution played, so that I connect the degree with its pull toward the tonic.
- The tapped key gets a success border and a check mark. The other keys turn `muted`.
- The live region announces "Correct! It was N" (plus the note and key if A5 is kept), and the session score goes up by one.
- The resolution plays once by itself, and each degree it passes through is highlighted in accent while it sounds.
- A resolution button shows the path (e.g. "7→1"), replays it, and is named "Resolution 7 to 1".
- Focus moves to Next.

**US-09 [P1] Must: be shown the right answer gently when I am wrong.** As a learner, I want to see the right degree next to my choice without being scolded, so that a mistake feels like part of learning.
- The chosen key gets a danger border and a cross. The correct key gets a success border and a check. No colour is used without its icon.
- The live region announces "Not quite. It was N. You chose M."
- The correct note and its resolution play. No error sound plays.
- With reduced motion, the shake and pop animations do not run.

**US-10 [P1] Should: compare degrees after answering.** As a learner, I want to tap any degree after my answer to hear it in this key, so that I can compare what I chose with what was played.
- After the answer and until Next, tapping a degree key plays that degree in the round's key and does not change the score or the statistics.
- The group's accessible name becomes "Listen to the degrees". Keys keep their sr suffix ("correct answer", "your answer").
- Keys stay enabled with at least 4.5:1 text contrast: no opacity dimming.
- The sounding key gets the accent playback highlight.

**US-11 [P1] Must: move on or skip.** As a learner, I want to skip a question or go to the next one with one big button, so that the pace stays mine.
- Before the answer the bottom button is "Skip this question" (dashed, neutral). After the answer it is "Next" (brand).
- Skip records nothing in the statistics. Next starts a new round, with the audio rules of US-04.
- On every new round focus moves to Note, never to the bottom button.
- The SessionBar shows "correct/answered · %" for the session, and its Home button returns to the pager.

**US-12 [P1] Should: get a gentle level suggestion.** As a learner, I want the app to suggest an easier or harder level when it fits, so that I neither get stuck nor bored.
- The suggestion uses the existing `SuggestionBanner` under the SessionBar, in `secondary`. The accept button is `accent` and "Stay here" is neutral.
- "Next level" is shown only after the round is over and never together with "lower level".
- Accepting changes the functional level only and starts a new round, with focus on Note.

**US-13 [P1] Must: practise in short landscape.** As a learner holding my phone sideways, I want the whole exercise on one screen, so that I never scroll to answer.
- At 844x390 and 667x375, Cadence, Note, every degree key and the Skip/Next button are inside the viewport without scrolling (E2E `@landscape`).
- The layout has two columns: the question card on the left; the degree row, feedback and Next on the right.
- The degree keys stretch to the free height and stay at least 44 px tall.
- The Start page in short landscape shows Start and the level chip side by side.

### Accessibility

**US-14 [P1] Must: use the practice with a screen reader.** As a screen-reader user with `autoPlay` off, I want every sound to start only when I ask, and every result to be announced, so that speech and music never overlap.
- With `autoPlay` off, Start and Next play nothing and focus moves to Note.
- Play buttons and degree keys have the names listed in section 10.1. Empty slots are not announced.
- After an answer, one polite live-region message gives the result, the correct degree and (if wrong) the chosen degree.
- Nothing is announced while audio plays, unless the user triggered it.

**US-15 [P1] Could: answer from the keyboard.** As a keyboard user, I want to answer with the number keys, so that I can train quickly without tabbing through the row.
- While focus is inside the exercise section and no dialog is open, keys 1–7 answer, or play the degree after the answer. Digits for degrees outside the level do nothing.
- Digits do nothing when focus is elsewhere (WCAG 2.1.4).
- Tab order is: SessionBar, Cadence, Note, degree keys in pitch order, resolution button (after the answer), then Next/Skip.

### Progress

**US-16 [P1] Must: see my degree progress in Stats.** As a learner, I want a Degrees section in Statistics, so that I can see which degrees I recognise reliably.
- The Stats sheet has an "Intervals | Degrees" switch at the top. It opens on Degrees when opened from the Degrees page or during a functional exercise.
- Degrees shows Questions, Accuracy and Best day, the 30-day chart, and a "By degree" card with one row per degree in scale order. Untried degrees show "–".
- No degree is coloured or iconised as weak. The bars use `accent-strong`.
- With no functional data: tiles 0/–/– and "Nothing here yet" (component test for empty and filled).
- The Listen/Sing switch is shown only for a domain with more than one practice.

**US-17 [P1] Must: keep one streak and one reset.** As a learner, I want degree practice to count for my day streak, and one reset to clear everything, so that progress feels like one app.
- A functional result alone starts or extends the header streak, and the flame pops, as for intervals.
- The Reset button in Stats is visible when either domain has data. After confirmation, both domains' statistics and adaptive scores are empty and settings are unchanged.
- The confirmation dialog title says it resets all statistics.

### Later phases

**US-18 [P2] Must: answer chromatic degrees without relearning the layout.** As a learner moving on to chromatic degrees, I want the new degrees to appear between the ones I know, so that my spatial map still holds.
- Chromatic keys appear in a second row above the diatonic row, each centred between its two neighbours. There is no key between 3 and 4.
- Diatonic keys keep the same horizontal positions as in phase 1.
- Tab and screen-reader order follow pitch (1, ♭2, 2, …, ♭7, 7).
- Accidentals are spelled out in accessible names ("Degree flat 3"). The symbols are `aria-hidden`.
- At 844x390 both rows, the play buttons and Next fit without scrolling. At 390x844 every key is at least 44x44.

**US-19 [P2] Should: know the mode of the key.** As a learner, I want to see whether the round is in major or minor, so that I interpret the degrees correctly.
- The exercise badge shows the mode next to the level (e.g. "Minor · Level 6").
- The feedback names the key with its mode ("E♭ in C minor").
- If the mode is a setting, it is a chip left of the level chip that opens an `OptionSheet`. Otherwise there is no extra control.

**US-20 [P3] Should: answer chord functions on the same row.** As a learner, I want chord answers in the same seven places as degrees, so that chord functions map onto the scale I know.
- Keys show Roman numerals (I ii iii IV V vi vii°) in the degree slots.
- Accessible names spell out the chord quality, e.g. "chord 2, minor" (strings from the pedagogue).
- Feedback and colour rules are the same as for degrees. Stats gets a "By chord" card in the same format.

**US-21 [P3] Should: answer short melodies.** As a learner, I want to enter a 2–3 note melody degree by degree, so that I can recognise functional patterns.
- An answer strip above the row shows one slot per note, filled left to right as I tap keys. An "Undo" button removes the last one.
- The answer is checked when the last slot is filled, with no extra button.
- Feedback marks each slot as success or danger, plays the melody, and highlights each key in accent as it sounds.
- The live region announces the result per slot ("2 of 3 right: it was 5 4 3").

**US-22 [P4] Should: sing a degree.** As a learner, I want to sing a requested degree after the cadence, so that I train my inner hearing actively.
- The Degrees Start page gains the Listen/Sing toggle in the same slot and style as Training's.
- The microphone starts only from a user gesture and stops when the page leaves the view, on Home, and when the app goes to the background.
- The sing exercise reuses the singing components. The target degree is shown highlighted in accent on the degree row. Feedback colours follow the singing rules.
- Stats shows the Listen/Sing switch under Degrees.

---

## 15. Open questions for the others

1. **PM:** the tab name "Degrees", and whether to rename "Training" to "Intervals" (A1, A7).
2. **PM:** whether the pager should reopen on Degrees after a functional exercise (section 10.2). This changes the "always opening on Training" rule.
3. **PM:** whether compare-after-answer (US-10) is in phase 1.
4. **Pedagogue:** whether the cadence plays every round or only on a key change (A3), the resolution paths (A4), and whether to show the note and key in the feedback (A5).
5. **Pedagogue:** whether to spell the tritone as ♯4 or ♭5, and the Roman-numeral conventions for phase 3.
6. **PM:** the short-landscape defect in the interval exercise (`screens/landscape-exercise.png`), outside this epic but worth a bug.
7. **PM:** whether focus on a new round should move to the play button with `autoPlay` on in the interval exercise too (section 10.2).

## 16. Test hooks (no `data-testid` needed)

- **Component** (`renderApp()`): the tab by role and name; the Start flow; queued functional questions; the degree keys by name "Degree N"; the feedback via the live region (`:not([aria-live])` for the visible one); focus on Note and Next; empty slots absent from the accessibility tree; the Stats switch and empty/filled sections; reset clearing both stores; the streak counting a functional result.
- **E2E:** the pager with four tabs (`@layout`: label truncation at 360 px per language); short landscape fit at 844x390 and 667x375 (`@landscape`, bounding boxes inside the viewport); the real audio engine playing a cadence (chord playback) without a CSP violation; tagged `@engines` because no microphone is needed.
