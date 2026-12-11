# Functional ear training: content requirements (musicologist / ear-training pedagogue)

Scope: the pedagogical content of the functional domain (epic #109). It covers levels, cadences, question design, sonic feedback, mastery and adaptivity, risks, and user stories. It leaves out UI layout and implementation.

Notation: degrees are written `1`–`7`, with chromatic degrees named relative to the **major** scale (`♭3`, `♯4`, `♭6`, `♭7`, `♭2`). The UI may show a caret (3̂). `T` = MIDI number of the tonic in the register where the cadence sits. Offsets are semitones from `T`.

Evidence markers: **[S n]** = source listed at the end. **[E]** = my own professional judgement, no external source checked. Hosts I could not reach from this session: `www.miles.be` (Benbassat's own Functional Ear Trainer site and tutorial), `en.wikipedia.org`, `posmlabs.github.io` (NaturalEar), `advancingmusician.com`. Statements about Benbassat's method therefore come from memory and are marked [E].

---

## 0. Principles behind every choice

1. **Context first, and a harmonic one.** Krumhansl & Kessler obtained their tonal-hierarchy profiles from chord progressions (cadences), not from scales [S1][S2]. The resulting hierarchy is tonic > the other triad tones (3, 5) > the other diatonic tones (2, 4, 6, 7) > chromatic tones [S1][S2][S3]. A cadence is therefore the right context, and the order of the levels follows this hierarchy.
2. **Stable before unstable, but tendency tones early.** 2, 4, 6 and 7 are heard as unstable and "wanting" to move to a neighbouring 1, 3 or 5 (Huron's scale-degree qualia [S4]). Temperley found that key finding improves when 4 and 7 are given extra weight [S2], so these tendency tones are perceptually salient. Arthur shows the qualia depend on the chord context [S5]. Resolving to the tonic is the core of the method, not an optional extra (Benbassat's Functional Ear Trainer and its clones work this way [S6][S7]; detailed resolution paths [E]).
3. **Function, not distance.** Interval and scale-degree strategies are different skills. Lake found that listeners who rely only on scale degrees do well while the key stays the same and fall to chance when it changes [S8]. The content must therefore stop the user from simply measuring the interval from the last cadence note: vary the voicing and register (section 3).
4. **Few levels, cumulative sets.** Earlier degrees keep coming back, so review is built in. That spacing helps retention is solid for verbal memory, likely for song, and unproven for perceptual training [S9][S10]. Do not make multi-day spacing a gate (see issue #108).

---

## 1. Level progression

### 1.1 Overview

| # | Phase | Mode | Answer set (degrees asked = buttons shown) | Question register | Rationale |
|---|---|---|---|---|---|
| **1** | 1 | major | `1 3 5` | narrow | Tonic triad: the top of the tonal hierarchy [S1][S3]. Also the "skips 1-3-5" opening unit of university aural skills courses [S11]. |
| **2** | 1 | major | `1 2 3 4 5` | narrow | Major pentachord, a standard first stepwise collection [S12]. Adds the two tendency tones that resolve *down by step* into the triad (2→1, 4→3), so the feedback paths stay short. |
| **3** | 1 | major | `1 2 3 4 5 6 7` | narrow | Completes the scale. 6 and 7 resolve upward to the upper tonic (7→1', 6→7→1'). |
| **4** | 2 | major | `1`–`7` | wide | Same degrees in any octave inside the fixed band: tests octave equivalence of function. |
| **5** | 2 | minor | `1 2 ♭3 4 5` | narrow | Minor pentachord. Transfers the level-2 skill; only 3 changes colour. |
| **6** | 2 | minor | `1 2 ♭3 4 5 ♭6 ♭7 7` | narrow → wide | Composite ("one scale") minor: natural ♭6 and ♭7 plus the raised leading tone 7 heard in the cadence [S13]. 8 buttons. |
| **7** | 2 | major + chromatic | `1`–`7` + `♯4 ♭7` | wide | The two most frequent chromatic tones in major: ♯4 (leading tone of V, secondary dominants) and ♭7 (V/IV, Mixolydian, pop/folk) [E]. |
| **8** | 2 | major + chromatic | all 12: `1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7` | wide | Adds modal mixture (♭3, ♭6) and ♭2 (Neapolitan/Phrygian), the rarest in tonal music [E]. |
| M1–M3 | 3 | as the current level | 2–3-note melodies (see 1.4) | narrow | Builds on single-note skill. |
| C1–C3 | 3 | major, then minor | chord functions (see 1.5) | — | Needs the cadence already learned. |
| S | 4 | as levels 1–6 | sung degrees | user's voice range | See 1.6. |

**Phase 1 ships levels 1–3 only.** That is three levels, matching the existing listening practice's 4-level scale.

Why levels 1→2→3 and not the Kodály pentatonic order (so-mi, la, do, re, then fa, ti [S14]):
- The Kodály order was designed for children's song repertoire sung without harmony, and it avoids half steps. [E]
- Here every question follows a V–I cadence, so 4 and 7 (the two notes of the dominant seventh's tritone) are the most strongly coloured degrees and are easy to recognise early. [E][S2]
- The pentachord keeps level 2 inside one compact stepwise region, and each new degree resolves by one step into the triad. [E]
- Alternative worth testing with the testers: level 2 = `1 2 3 5 6` (pentatonic), level 3 adds `4 7`. I recommend the pentachord because adults on a harmonic cadence profit from the tendency tones. [E]

### 1.2 Register ("narrow" and "wide")

- **Narrow** (levels 1–3, 5, and level 6 at first): question notes in the range **`T-5 … T+12`**, i.e. from the 5 below the tonic up to the upper tonic. This is the plagal ambitus of most folk and choir melodies [E]. Each degree has a fixed set of positions:

  | degree | positions (offset from T) |
  |---|---|
  | 1 | 0, +12 |
  | 2 | +2 |
  | 3 (♭3) | +4 (+3) |
  | 4 | +5 |
  | 5 | −5, +7 |
  | 6 (♭6) | −3, +9 (−4, +8) |
  | 7 (♭7) | −1, +11 (−2, +10) |

  This deliberately breaks the shortcuts "1 = the lowest note" and "7 = the highest note".
- **Wide** (levels 4, 6 later, 7, 8): any octave whose MIDI number lies in the fixed question band (section 2.5).

### 1.3 When to introduce minor, and which form

- Introduce minor only after major level 3 is mastered (phase 2), so the user has a stable major frame to contrast against. [E]
- Use **do-based minor**: the tonic is always `1`, and the minor degrees are written ♭3, ♭6, ♭7 against major. La-based minor makes the listener hear the whole collection before naming the final, and is judged harder [S13]. It would also clash with the chromatic labels of levels 7–8.
- The minor cadence uses the **harmonic-minor dominant** (raised 7). Questions use the composite minor (♭6, ♭7 and 7), because real minor music uses both 7s [S13].
- Do not ask for raised 6 (melodic minor) as a separate answer. It equals major `6` and comes back in the chromatic levels. [E]

### 1.4 Melodies (phase 3)

| Level | Notes | Degrees | Contour constraints |
|---|---|---|---|
| M1 | 2 | from the user's highest mastered single-note set | steps or triad skips only (≤ 4 semitones), last note one of 1/3/5 |
| M2 | 3 | same | steps and skips ≤ 7 semitones, any ending |
| M3 | 3 | same, minor if minor mastered | any leap within the narrow register |

- The answer is the sequence of degrees, entered in order.
- Adaptivity sees each note's degree. A melody counts as "correct" only when every note is right.

### 1.5 Chord functions (phase 3)

| Level | Chords | Voicing |
|---|---|---|
| C1 | I IV V | root position, close position, bass = root at `T-12…T-1` |
| C2 | + ii vi | root position |
| C3 | + iii vii°, then inversions (I6, V6, IV6) | — |
| Cm (after minor) | i iv V ♭VI ♭VII (ii°) | — |

The answer buttons are Roman numerals. Feedback: the chord, then V–I or IV–I (the chord moving to its natural continuation) [E].

### 1.6 Singing (phase 4)

- Same degree sets as levels 1–6.
- The tonic is chosen so the target note and the cadence's upper voices fall inside the voices' range. The range is an input `{low, high}`.
- The target is octave-folded, as in today's singing practice.
- First level: `1 3 5`, then `1–5`, then all.
- Feedback = the right note, then its resolution path (section 4).
- An optional tonic drone may serve as a *hint* (scored as a hint), never as default context [E].

---

## 2. Cadences and keys

### 2.1 Cadence set (major), to use from phase 1

All cadences start and end on I. Varying them is decided; I recommend varying them from phase 1, because a single fixed cadence turns its last soprano note into a fixed reference for interval counting [E].

| id | Progression | Pitch classes heard | Why |
|---|---|---|---|
| `M-IVVI` | I – IV – V – I | all 7 | The textbook full cadence; leaves no ambiguity about the key [E]. |
| `M-iiVI` | I – ii6 – V – I | all 7 | Common pre-dominant; ii6 has 4 in the bass. |
| `M-V7I` | I – V7 – I | 1 2 3 4 5 7 (no 6) | Shortest. V7 contains 4 and 7, the tritone that belongs to only one key, so the key is still clear [E]. |

Plain I–V–I (triads) is **not** used: it has no 4 or 6, so the key could also be the Lydian mode on the same tonic. [E]

### 2.2 Voicings (4 voices: bass + 3 upper voices in close keyboard position)

Offsets are from `T`. Each chord is written `bass | upper voices, low→high`. Each cadence has two positions, picked at random, so that the final soprano note varies (1 at +12, or 5 at +7).

**Major**

| Cadence | Position | I | 2nd chord | 3rd chord | I |
|---|---|---|---|---|---|
| I–IV–V–I | A (sop 1-1-7-1) | −12 \| 4 7 12 | IV: −7 \| 5 9 12 | V: −5 \| 2 7 11 | −12 \| 4 7 12 |
| I–IV–V–I | B (sop 5-6-5-5) | −12 \| 0 4 7 | IV: −7 \| 0 5 9 | V: −5 \| −1 2 7 | −12 \| 0 4 7 |
| I–ii6–V–I | A (sop 1-2-7-1) | −12 \| 4 7 12 | ii6: −7 \| 5 9 14 | V: −5 \| 2 7 11 | −12 \| 4 7 12 |
| I–ii6–V–I | B (sop 5-6-5-5) | −12 \| 0 4 7 | ii6: −7 \| 2 5 9 | V: −5 \| −1 2 7 | −12 \| 0 4 7 |
| I–V7–I | A (sop 1-7-1) | −12 \| 4 7 12 | V7: −5 \| 5 7 11 | — | −12 \| 4 7 12 |
| I–V7–I | B (sop 5-5-5) | −12 \| 0 4 7 | V7: −5 \| −1 5 7 | — | −12 \| 0 4 7 |

V7 omits its fifth, which is standard practice. Voice leading uses common tones and steps; the leading tone resolves up and the seventh resolves down. Overall span: bass `T-12…T-5`, upper voices `T-1…T+14`.

**Minor (phase 2):** the same shapes with ♭3 (3 instead of 4) and ♭6 (8 instead of 9) in the chords. The V and V7 chords keep the raised 7 (11, or −1).

| Cadence | Position | i | 2nd chord | 3rd chord | i |
|---|---|---|---|---|---|
| i–iv–V–i | A | −12 \| 3 7 12 | iv: −7 \| 5 8 12 | V: −5 \| 2 7 11 | −12 \| 3 7 12 |
| i–iv–V–i | B | −12 \| 0 3 7 | iv: −7 \| 0 5 8 | V: −5 \| −1 2 7 | −12 \| 0 3 7 |
| i–ii°6–V–i | A | −12 \| 3 7 12 | ii°6: −7 \| 5 8 14 | V: −5 \| 2 7 11 | −12 \| 3 7 12 |
| i–ii°6–V–i | B | −12 \| 0 3 7 | ii°6: −7 \| 2 5 8 | V: −5 \| −1 2 7 | −12 \| 0 3 7 |
| i–V7–i | A | −12 \| 3 7 12 | V7: −5 \| 5 7 11 | — | −12 \| 3 7 12 |
| i–V7–i | B | −12 \| 0 3 7 | V7: −5 \| −1 5 7 | — | −12 \| 0 3 7 |

Do not end a cadence with a Picardy third (major tonic chord) in minor.

### 2.3 Durations and sound

| Element | Value | Note |
|---|---|---|
| Chord before the last | 0.65 s each (≈ 92 bpm, crotchets) | legato, no gap |
| Final tonic chord | 1.2 s | room for the key to settle |
| Gap after the cadence | 0.9 s of silence | long enough to separate the question from the cadence, short enough for the tonal context to persist [E] |
| Question note | 1.0 s | single note |
| Total, longest cadence | ≈ 3.2 s cadence + 0.9 + 1.0 ≈ 5.1 s | the shortest is ≈ 4.4 s |

- **Timbre.** Play the cadence with the `piano` or `triangle` timbre (harmonics carry the bass on phone speakers, through the missing-fundamental effect). A pure `sine` bass at G2–C#3 (≈ 98–139 Hz) is nearly inaudible on phone speakers [E].
  - If the user's timbre setting is `sine`, play the cadence with triangle, or at least raise the bass level. Verify by ear on a phone (the epic already asks for this check).
- **Balance.** Each chord voice at about 1/√4 of a single note's level. The question note at the level of the cadence's soprano: loudness must not hint at anything.
- **Piano polyphony.** The engine already cuts partials as polyphony grows. Release each chord's notes before the next chord starts, so at most 4 voices plus the tails are active. [E]
- **No tonic drone, no scale before the cadence** in listening.
  - A drone turns the task into identifying a harmonic interval against the drone (distance, not function). [E]
  - A scale is weaker context than chords [S1] and lengthens every round.
  - The drone may be a sing hint in phase 4.

### 2.4 Key changes

- **A new key every round, and the cadence plays every round.** For an app that shows only one question at a time, this is the only reliable way to force functional hearing and defeat absolute pitch [S15]. [E]
- **Choosing the key.** Pick a tonic pitch class uniformly from the 12, excluding the previous round's tonic and any key 1 semitone away from it (memory of the previous key interferes most when the new one is nearly the same pitch) [E]. Inject the `Rng`.
- **No adaptive weighting by key.** Keys are not a learning item. [E]

### 2.5 Fixed listening bounds (functional domain constants)

| Constant | MIDI | Notes |
|---|---|---|
| `TONIC_MIN … TONIC_MAX` | **55 … 66** (G3 … F♯4) | exactly 12 values: each pitch class has exactly one tonic register |
| cadence bass | `T-12 … T-5` → 43 … 61 (G2 … C♯4) | |
| cadence upper voices | `T-1 … T+14` → 54 … 80 (F♯3 … G♯5) | |
| narrow question range | `T-5 … T+12` → 50 … 78 (D3 … F♯5) | |
| wide question band | **48 … 79** (C3 … G5), any octave | the tonic stays in 55…66 |

These bounds match the interval domain's listening range (C3–C5 starts, A2 floor) without importing it.

---

## 3. Question design

1. **One note** (levels 1–8), in the register given in 1.2. Never the same MIDI note twice in a row. The same degree at most twice in a row (as `MAX_REPEATS`).
2. **Avoid giving the answer by pitch proximity.**
   - The cadence's two positions end with the soprano on 1 (+12) or on 5 (+7), so "interval from the last top note" does not map to one fixed degree.
   - Degrees with two positions (1, 5, 6, 7) pick one at random.
   - From level 4 on, the register is wide.
   - Do *not* forbid notes that occur in the final chord: belonging to the tonic chord is a legitimate functional cue. [E]
3. **Timing.** 0.9 s of silence between the cadence and the question (2.3). On replay, "cadence" plays the cadence only, and "question" plays the note only.
4. **Answer set = degrees of the level.**
   - One `1` button covers both octaves of the tonic.
   - Answers are judged octave-folded on degree identity.
5. **The cadence is fixed within a round.** A replay plays the same cadence, position and key. A replay never changes the score.

---

## 4. Feedback after the answer (sonic and visual only, no text)

### 4.1 Resolution paths

Rule: from the question note, in its own register, go to the **nearest tonic** by step along the scale. Degrees 2–4 go down, 5–7 go up. This is the traditional "sing it back home" exercise of functional ear training (Benbassat-style, recalled [E]).

Duration: steps of 0.3 s each, final tonic 0.8 s. Under the final tonic play the tonic triad softly (positioned as in the cadence's final chord), so the arrival sounds closed. [E]

**Major (levels 1–4)**

| Degree | Path |
|---|---|
| 1 | 1 (repeated, with the tonic chord) |
| 2 | 2 – 1 |
| 3 | 3 – 2 – 1 |
| 4 | 4 – 3 – 2 – 1 |
| 5 | 5 – 6 – 7 – 1' (from 5 below: 5, – 6, – 7, – 1) |
| 6 | 6 – 7 – 1' |
| 7 | 7 – 1' |

**Minor (levels 5–6)**

| Degree | Path |
|---|---|
| 2 | 2 – 1 |
| ♭3 | ♭3 – 2 – 1 |
| 4 | 4 – ♭3 – 2 – 1 |
| 5 | 5 – 1 (the bass's V–I leap to the nearest tonic). Avoids the raised 6 of the stepwise melodic-minor path. |
| ♭6 | ♭6 – 5 – 1 (the strong half step down, then the leap) |
| ♭7 | ♭7 – 1' (subtonic, whole step up) |
| 7 | 7 – 1' |

**Chromatic (levels 7–8)**

| Degree | Path |
|---|---|
| ♯4 | ♯4 – 5 – 1 |
| ♭7 | ♭7 – 1' |
| ♭3 | ♭3 – 2 – 1 |
| ♭6 | ♭6 – 5 – 1 |
| ♭2 | ♭2 – 1 |

The rule is: first a half step in the tendency direction, then the shortest diatonic way home, at most 4 notes. Try these by ear with the testers; they are proposals. [E]

### 4.2 Right and wrong answers

- **Right:** play the resolution path automatically and light the degree buttons in step with the path's notes (e.g. 4 → 3 → 2 → 1). This is a visual "melody" with no text.
- **Wrong:**
  1. Mark the right button as the outcome (success) and the chosen one as wrong, with the usual outcome colours.
  2. Play the **question note and its resolution path** (the correct identity).
  3. Then, after 0.5 s, the **chosen degree** in the register nearest to the question note, with *its* path.

  Hearing both "homecomings" side by side is the most effective contrast [E]. To keep rounds short, the second path may be played only on demand: after the answer, tapping any degree button plays that degree and its path in the current key, without scoring.
- **Nothing is spoken or written.** Feedback is the sounds and the button states.
- **Always available:** replay the cadence and the question after the answer too, without scoring.

---

## 5. Mastery and adaptivity

### 5.1 Mastery (listening)

Per degree `d` in the current level, over its most recent results, regardless of days:

| Measure | Threshold |
|---|---|
| Recall: last **8** questions whose answer was `d` | ≥ **7** right (≈ 88 %) |
| Precision: last **8** times the user *answered* `d` | ≥ **6** right. Stops "always answer 5" from mastering 5. |

- **Level mastered** = every degree of the level passes **and** at least **20** answers have been given in the level. In practice: about 25 rounds for level 1 (≈ 4 min) and about 60 rounds for level 3 (≈ 10 min).
- **No minimum number of days** (issue #108). Retention is checked anyway because the levels are cumulative: the earlier degrees keep coming back. The evidence that spacing helps perceptual training is weak [S9][S10]. [E]
- **Level down** (gentle, as today): the lower level is offered at level ≥ 2 when ≥ 5 of the last 8 answers are wrong. Phase 1 uses 3 levels, so this mainly applies to 2 → 1 and 3 → 2.
- **Wide register** (level 4) counts recall separately for low (< T) and high (≥ T) positions, at least 3 of each, so that function is mastered across octaves. [E]
- **Melodies (phase 3):** a level is mastered at ≥ 80 % of the last 15 melodies fully right.
- **Singing (phase 4):** reuse the sing points scale; mastered at an average of ≥ 2/3 of the points over the last 6 rounds per degree.

### 5.2 Adaptive selection

- Use a **per-degree error score** (EMA as in the interval domain: α ≈ 0.3, prior 0.5, same caps on boost, share and repeats). Degrees are independent of direction; register is not an item.
- Add a **confusion memory**: a symmetric `c[x][y]` EMA, updated when `x` is asked and `y` is answered.
  - After a confusion x→y, schedule `y` and then `x` again within the next 3–5 rounds (if both are in the pool), so they are heard close together and contrasted. Keep within MAX_SHARE and MAX_REPEATS. [E]
  - Weight: `w(d) = boost(e_d) · (1 + β · max_y c[d][y])`, with β ≈ 0.5 and the result capped by the existing limits.
- **Expected confusions** to watch (and to verify against tester data) [E]:

  | Group | Pairs | Cause |
  |---|---|---|
  | neighbours | 2/3, 3/4, 4/5, 6/7, 7/1 | pitch proximity, with semitone pairs worst for beginners |
  | same chord colour | 2/7/5 (V), 4/6/1 (IV), 2/6/4 (ii) | the degrees share a chord; Chenette notes listeners "hear do" in ii [S16] |
  | tendency pair | 4/7 | both of the V7 tritone |
  | minor | ♭6/5, ♭7/7, ♭3/2 | |
  | chromatic | ♯4/4, ♯4/5, ♭7/6, the "dark" group ♭2 ♭3 ♭6 ♭7 | |

---

## 6. Pitfalls and risks

| Risk | Effect | Mitigation |
|---|---|---|
| **Absolute-pitch users** | They may name pitches and compute degrees, and can do *worse* than non-AP listeners on transposed material [S15][S17]. | A new key every round; degrees as numbers, not note names; nothing else special. AP users still benefit. |
| **Interval counting from the last cadence note** | A "functional" score that hides an interval skill [S8]. | Two voicing positions per cadence, two registers per degree (1, 5, 6, 7), wide register from level 4. |
| **Synth timbre clarity** | A sine bass is inaudible on phones; muddy close chords; piano partials cut under polyphony. | Piano or triangle for the cadence, bass ≥ G2, 4 voices maximum, check by ear on a phone early (epic task). |
| **Ambiguous key context** | I–V–I could be Lydian; a chord progression is a stronger context than a scale [S1]. | Only cadences containing 4 and 7 (2.1). |
| **Cadence fatigue** | ≈ 3–4 s of cadence every round, more than half of the audio time. | Rotate 3 cadences × 2 positions, including the short I–V7–I. Replays are free. Do not drop the cadence to save time. [E] |
| **Carry-over of the previous key** | The new key is heard against the old one. | Exclude the same key and semitone neighbours; 0.9 s gap; a cadence every round. |
| **Minor mode confusion** | The harmonic-minor cadence has 7 but questions use ♭7: users mark ♭7 as "wrong-sounding". | Do-based composite minor; introduce ♭7 only at level 6, and chromatics after minor. |
| **Label clash with intervals** | "3" read as "third" (the interval domain). | Show the caret (3̂). Check that the combining circumflex renders well in Nunito, or use a superscript caret. |
| **Chance-level guessing** | 3 buttons at level 1 give 33 % by chance. | Precision criterion and a minimum of 20 answers before mastery. |
| **Fixed-do languages (it, es, fr, pt)** | Movable-do syllables would collide with note names. | Numbers only (decided). Do not show tonic note names during the exercise either; they invite absolute naming. [E] |
| **Phone speakers and headphones** | Low cadence notes vanish, the question note doesn't, so the balance shifts. | Balance by perceived loudness and test on phone speakers. |

---

## 7. User stories (content side)

**US-1 (phase 1): Hear the key before every question.**
As a choir singer, I want a short cadence that clearly establishes the key before each note, so that I judge the note by its role in the key and not by its pitch.
- Every round starts with one cadence from {I–IV–V–I, I–ii6–V–I, I–V7–I}, picked with the injected `Rng`. Each cadence is chosen at least 20 % of the time over 300 seeded rounds.
- Each cadence uses one of its two voicing positions (final soprano note = 1 or 5), chosen at random.
- Every cadence starts and ends on I and contains degrees 4 and 7.
- Cadence notes stay within bass `T-12…T-5` and upper voices `T-1…T+14`.
- The question note starts 0.9 s (±0.05) after the final chord ends.

**US-2 (phase 1): A new key every round.**
As a learner, I want the key to change every round, so that I cannot rely on remembering absolute pitches.
- The tonic pitch class of round n+1 differs from round n's and is not 1 semitone away from it.
- Over 600 seeded rounds every pitch class appears as tonic (each at least 5 %).
- The tonic MIDI is always in 55…66.
- A replay within a round uses the same key, cadence and position.

**US-3 (phase 1): Start with the tonic triad.**
As a beginner, I want the first level to ask only 1, 3 and 5, so that I first learn the most stable notes of the key.
- Level 1 asks only degrees 1, 3, 5 and offers only these answers.
- Levels 2 and 3 are cumulative: {1 2 3 4 5}, then {1…7}.
- Question notes stay within `T-5…T+12`. Degree 1 appears both at T and at T+12, and degree 5 both at T-5 and at T+7, over seeded runs.
- The same MIDI note is never asked twice in a row, and the same degree at most twice in a row.

**US-4 (phase 1): Hear the note go home.**
As a learner, I want to hear each answered note resolve to the tonic, so that I learn how each degree feels and where it wants to go.
- After every answer the question note's resolution path from table 4.1 plays (e.g. 4 → 4 3 2 1, 6 → 6 7 1').
- The path starts at the question note's own pitch and ends on the nearest tonic.
- The final tonic sounds with the tonic triad.
- The degree buttons of the path are highlighted in time with the notes; no text appears.

**US-5 (phase 1): Compare my wrong answer with the right one by ear.**
As a learner who answered wrongly, I want to hear the right degree and the one I chose, each resolving home, so that I can feel the difference without reading an explanation.
- On a wrong answer the right path plays first.
- The chosen degree, in the register nearest to the question note, is then played with its own path (automatically or by tapping it; one behaviour is chosen and tested).
- After the answer, tapping any degree button plays that degree and its path in the current key and does not change scores or statistics.
- The outcome uses only the outcome colours; no explanatory text.

**US-6 (phase 1): Replay freely.**
As a learner, I want to replay the cadence and the note as often as I like, so that I can re-establish the key when I lose it.
- "Cadence" replays exactly the round's cadence (same key and position); "note" replays the question note only.
- Replays before or after the answer never change the result, scores or adaptive weights.
- A replay interrupts any sound still playing.

**US-7 (phase 1): Move up when I'm ready, without waiting days.**
As a learner, I want the next level offered as soon as I reliably recognise the current degrees, so that progress feels quick.
- A level counts as mastered when, for each degree, at least 7 of its last 8 questions were answered right, at least 6 of the user's last 8 answers naming it were right, and at least 20 answers were given in the level.
- No minimum number of days is required.
- Answering the same degree for every question cannot master a level (precision rule; unit test).
- The suggestion appears only after a round is over.

**US-8 (phase 1): Practise more what I confuse.**
As a learner, I want the degrees I miss or mix up to come up more often and close together, so that I learn to tell them apart.
- A degree's error score rises after a miss and falls after a hit (EMA); weak degrees are asked more often within MAX_SHARE and MAX_REPEATS.
- After degree x is answered as y, both x and y are asked within the next 5 rounds when both are in the pool (seeded test).
- Adaptivity never asks a degree outside the level.

**US-9 (phase 1): A gentle step back.**
As a struggling learner, I want the app to offer the easier level after several misses, so that I don't get discouraged.
- At level ≥ 2, with ≥ 5 wrong answers among the last 8, the lower level is offered.
- The offer is never forced; declining keeps the level.
- The lower-level offer wins over a next-level offer.

**US-10 (phase 2): Notes in any octave.**
As an intermediate learner, I want degrees in different octaves, so that I recognise function regardless of register.
- Level 4 asks degrees 1–7 at any octave within MIDI 48…79.
- Mastery at level 4 also needs at least 3 right answers per degree below T and at least 3 at or above T.

**US-11 (phase 2): Minor keys.**
As a music student, I want minor-key rounds with a minor cadence, so that I can hear degrees in the minor mode.
- Minor cadences are i–iv–V–i, i–ii°6–V–i and i–V7–i, with the raised 7 in V and no Picardy third.
- Level 5 asks {1 2 ♭3 4 5}; level 6 asks {1 2 ♭3 4 5 ♭6 ♭7 7}.
- Degrees are labelled against major (do-based: ♭3, ♭6, ♭7), with the tonic always 1.
- Minor resolution paths follow table 4.1 (e.g. ♭6 → ♭6 5 1).

**US-12 (phase 2): Chromatic degrees.**
As an advanced learner, I want chromatic notes, so that I can recognise borrowed and altered tones.
- Level 7 adds ♯4 and ♭7 to the major degrees; level 8 uses all 12.
- Each chromatic degree resolves first by a half step in its tendency direction (♯4→5, ♭6→5, ♭3→2, ♭2→1), except ♭7, which resolves straight up to 1'.
- Chromatic levels use the major cadences.

**US-13 (phase 3): Short melodies.**
As a choir singer, I want to identify 2–3-note melodies in degrees, so that I can transfer single-note hearing to real lines.
- M1 plays 2 notes with steps or skips ≤ 4 semitones, ending on 1, 3 or 5.
- M2 and M3 play 3 notes, with leaps up to 7 semitones (M2) or within the narrow register (M3).
- The answer is the ordered list of degrees; a melody is right only if all its notes are right.
- Each note updates its degree's adaptive score.

**US-14 (phase 3): Chord functions.**
As a music student, I want to name the function of a chord after the cadence, so that I can hear harmony functionally.
- C1 asks I, IV, V in root position; C2 adds ii and vi; C3 adds iii, vii° and inversions.
- The chord is played in the cadence's register (bass `T-12…T-1`).
- Feedback plays the chord, then its usual continuation to I.

**US-15 (phase 4): Sing a degree.**
As a choir singer, I want to sing a requested degree after the cadence, so that I can find notes in a key with my voice.
- The tonic is chosen so that the target and the cadence's upper voices fit within the voices' range `{low, high}`, passed as input.
- The sung note is judged octave-folded against the target degree.
- After the attempt, the target note plays, followed by its resolution path.
- A tonic drone, if offered, counts as a hint.

---

## Sources

- [S1] Krumhansl & Kessler (1982), *Tracing the dynamic changes in perceived tonal organization…*: https://static1.squarespace.com/static/61509123dbba3159acb3709f/t/615093380580ec0880020ca5/1380667475029/KrumhanslKessler1982TracingPerceviedTonalOrg-SpatialRep-Keys.pdf
- [S2] SAGE Encyclopedia, "Probe-tone method" (incl. Temperley's 4̂/7̂ weighting): https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/probetone-method
- [S3] Parncutt, on the tonic and tonal hierarchies: https://static.uni-graz.at/fileadmin/_Persoenliche_Webseite/parncutt_richard/Pdfs/Pa11_tonic.pdf
- [S4] Huron, *Sweet Anticipation* (MIT Press, 2006): https://mitpressbookstore.mit.edu/book/9780262582780
- [S5] Arthur, *When the Leading Tone Doesn't Lead: Musical Qualia in Context* (OSU dissertation): https://katalog.lib.cas.cz/KNAV/EdsRecord/edsndl,edsndl.OhioLink.oai.etd.ohiolink.edu.osu1461254823
- [S6] Functional Ear Trainer (app listings): https://apps.apple.com/app/id1088761926 , https://sourceforge.net/app/functional-ear-trainer/
- [S7] birdears, "a clone of the method used by Functional Ear Trainer": https://pypi.org/project/birdears/
- [S8] Journal of Music Theory Pedagogy, interval vs scale-degree strategies (Lake): https://journals.ou.edu/jmtp/article/download/778/1619/1609
- [S9] Optimizing song retention through the spacing effect (2021): https://pmc.ncbi.nlm.nih.gov/articles/PMC8665960
- [S10] Lack of spacing effects during piano learning: https://pmc.ncbi.nlm.nih.gov/articles/PMC5553926
- [S11] NYU Aural Skills 1, "Skips 1-3-5": https://sites.google.com/nyu.edu/aural-skills-1/course-content/unit-2-pitch-collections/skips-1-3-5-minor ; Integrated Aural Skills, dictation tips (tonic triad, V triad): https://intmus.github.io/intas18-19/02-introduction-to-diatonicism/dictation.html
- [S12] Krueger, *Developing Musicianship through Aural Skills*, "Tonic Major Pentachord" exercises (OUP): https://learninglink.oup.com/protected/files/content/file/1663087402491-krueger4e_vocalpitchexercises_majorscales_01A1.-Tonic-Major-Pentachord-Major-Directions.pdf
- [S13] Music Theory Online 27.2, response essay on aural-skills pedagogy (do- vs la-based minor, Chenette, composite minor): https://mtosmt.org/issues/mto.21.27.2/mto.21.27.2.marvin.pdf
- [S14] A Kodály sequence (Wichita State): https://wichita.edu/academics/fine_arts/music/kodaly/documents/G_2009_Wichita_A_KODALY_SEQUENCE_FINAL.pdf
- [S15] Miyazaki (1993), *Absolute pitch as an inability: identification of musical intervals in a tonal context*: https://www.human.niigata-u.ac.jp/~psy/miyazaki/Papers/MP93.html
- [S16] Journal of Music Theory Pedagogy (Chenette, scale-degree hearing and harmony): https://journals.ou.edu/jmtp/article/download/777/1618/1608
- [S17] Miyazaki (2004), review of AP and relative pitch: https://www.human.niigata-u.ac.jp/~psy/miyazaki/Papers/Miyazaki2004.pdf
- Background: Koozin, "Intervals in Context: Identifying Scale Degrees": https://www.uh.edu/~tkoozin/musicet4/unit1/intervals/scale_degrees.htm
