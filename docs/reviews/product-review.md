# Bears independent product and engineering review

Reviewed **15 December 2026** · [develop at 2871dbc18a507731d0ff008bab7efa4cce192355](https://github.com/ptrpiero/bears/tree/2871dbc18a507731d0ff008bab7efa4cce192355)

Branch `docs/multi-agent-product-review` · [docs/reviews/product-review.md](https://github.com/ptrpiero/bears/blob/docs/multi-agent-product-review/docs/reviews/product-review.md)

## 1. Executive summary

**7.8/10.** Bears is a mature practice instrument for individual musicians. Its strongest feature is the connection between hearing, singing and checking a sound in a changing tonal context. Intermediate musicians can use it regularly. Beginners need a demonstration before their first scored trial. Advanced users get useful precision drills with limited evidence of transfer to repertoire.

Fix three problems first. Small phones hide beginner answers, exact-register feedback can direct singers the wrong way, and a valid range can make a Degrees promotion offer impossible. Then address failed downloads and conflicting saves. None requires a new platform.

## 2. Evaluation scorecard

Scores reflect independent expert judgment. A 5 means usable with substantial limits, 8 means strong with specific gaps and 10 requires exceptional evidence. Discipline scores give more weight to core tasks. The product score is the equal-weight mean of the four independent overall scores, rounded to one decimal. It does not estimate learning gains.

| Discipline | Criterion scores out of 10 | Basis |
|---|---|---|
| Musicology **8.0** | Recognition and correctness 9, reproduction and octave 7, functional hearing 9, harmony and voicing 8, melody 8 | Accurate distances and tonal contrasts, limited phrase context and conflicting exact-register feedback |
| Musicology | Pitch and tuning 8, range and vibrato 7, hints 8, terminology 8, musician suitability 8 | Reliable synthetic centre, weaker extremes, defensible equal-tempered model |
| Pedagogy **7.0** | Objectives and entry 5, progression 7, adaptation and mastery 7, relative pitch and tonality 9 | Strong tonal sequence, little demonstration, uncertain independence |
| Pedagogy | Vocal correction 6, retention and transfer 5, motivation 6, coherence 7 | Effective short practice, limited planning or delayed checks |
| Design **8.0** | Identity 9, hierarchy and type 8, navigation 9, setup and discovery 6, labels and settings 8, consistency 8 | Clear home, coherent controls, unexplained voice choice |
| Design | Feedback 8, cognitive load 8, responsive layout 7, themes 9, accessibility and keyboard 7, maturity 8, playfulness and precision 9 | Strong visual language and redundant cues, hidden portrait choices and focus |
| Engineering **8.0** | Boundaries and extension 9, React and maintenance 8, types and errors 7, synthesis and timing 9, pitch 7, capture 8 | Reusable pure logic and cancellation, unhandled import rejection and octave errors |
| Engineering | Rendering and resources 8, PWA and portability 8, data integrity 7, tests and CI 9, security and privacy 9, choir and native readiness 7 | Broad verification, lean runtime, stale writes and unverified device behavior |

(8 + 7 + 8 + 8) ÷ 4 = 7.75. The pedagogue’s separate **5/10 as a self-teaching course** is a useful qualification.

## 3. Musicology review

**Independent judgment, 8.0/10.** Bears is dependable for relative pitch practice within its working register. The main musical defect concerns the correction a singer receives after a large miss.

**Intervals.** All 16 listening distances agree with the labels, including major ninth, minor and major tenth and perfect twelfth at 14, 15, 16 and 19 semitones. Harmonic questions start no lower than G3. Listening moves from ascending to descending, mixed, simultaneous and compound intervals. Singing stays within an octave. The descending scale hint reverses a path built from the lower note. A raised fourth for the tritone and a lowered destination for a minor sixth are defensible routes. They do not establish a key. See `src/logic/{intervals,levels,question,scale}.ts`.

**Wrong corrective direction (B02).** For C4 → G4, supply MIDI 76 (E5) at 0, 125 and 250 ms to `evaluateAttempt` in exact mode at ±25 cents. The miss is correctly rejected. The result gives −300 cents and placement “ok” for a note **900 cents high**. `sungInterval` describes a major third where the singer produced a major tenth. The live guide, keyboard and replay can disagree with the final gauge. Trace `src/logic/{attempt,sungInterval}.ts` and `src/components/Sing{Exercise,Result}.tsx`. Keep the special one-octave near miss. Show the real displacement in exact mode and use the actual note name when interval vocabulary runs out.

**Functional hearing.** In `src/functional/logic/{cadences,chords,levels,question,resolution}.ts`, six cadence formulas vary the upper destination and include ii⁶ and ii°⁶. Minor V has a leading tone. V7 can omit its fifth. Level 6 distinguishes ♭7 from 7 in a narrow register. Levels 7–8 introduce alterations against major. The ♯4–5–1 resolution is one useful route. M1–M3 develop ordered two- and three-note contours with changing leap limits. Custom sets can relax the triad ending and leap limit. C1–C5 train root identification after a cadence. C4 includes first inversions and C5 omits ♭III. V⁶ can double the leading tone with a complete upper triad. These chords work as recognition cues. They would be poor models for strict four-part writing. There is little practice in independent voice leading, rhythm or following a progression through a phrase.

**Tuning and voice.** A440 equal temperament is a sensible shared reference. A pure 5:4 third is 13.69 cents below 400 cents, enough to leave the tuner's ±10-cent green zone with its 13-cent exit threshold. Choir members should know the distinction. Auto singing tolerance moves from ±35 to ±15 cents in Intervals, with ±25 for Degrees and Custom. Degrees and Intervals level 1 accept octave displacement. Intervals level 2 onward and Custom require exact register. See `src/audio/midi.ts` and `src/logic/{singing,tuner,voices}.ts`. SATB presets and measured ranges help, though a combined range is no guarantee of comfortable tessitura.

**Range evidence (B03, B05, B06).** The lead checked `App.tsx:88`, `useFunctionalSing.ts:141–145` and the compiled Degrees generator. For C4–A♭4, level 6 has only tonic MIDI 61 with a fitting cadence. Its ♭6 offsets −4/+8 and ♭7 offsets −2/+10 all miss MIDI 60–68. In 10,000 calls with seed 42, six degrees appeared and neither missing degree occurred. Awarding three stars every time never met the six-round requirement for every degree. Engineering and the lead independently enumerated 903 integer ranges within D2–D6 at least seven semitones wide. **58** had incomplete coverage, with overlapping counts of 10, 34, 34, 35 and 36 at levels 3, 4, 6, 7 and 8. The counts describe configurations. User prevalence is unknown. Level 8 has no higher offer. Manual level changes remain possible. The separate-cadence fallback currently handles zero fitting tonics, overlooking partial coverage. Separately, choosing only M7/P8 with C4–G4 yielded a major third in Chromium. `src/logic/pool.ts` silently substitutes beginner material. Manual range editing also reaches beyond the detector, discussed in §6.

**Boundary tests.** With harmonic F♯4–A♯4, comparing P12 gives G3–D5. Distance is correct but the root changes because the bounds exclude a common F♯ (B12). At 60 frames/s, two-second synthetic traces across 4–7 Hz in 1 Hz steps and 36 phases each produced stable segments in 144/144 cases at ±65 cents and 0/144 at ±75. This probes segmentation before real microphone smoothing. It warrants human testing before a threshold change (B11).

## 4. Pedagogy review

**Independent judgment, 7/10 for practice.** A coherent educational instrument emerges from shared practice structure, tonal context and Piano replay. Teaching the concepts and planning the next session still fall largely to the musician.

**Entry and progression.** “Not yet” / “Non ancora” leads to a scored choice among M3, P5 and octave with semitone counts before any demonstration. Singing begins with finer M2, m3 and M3 contrasts. “Most of them” starts listening at 3 and singing at 2, inferring some vocal competence. Five ascending questions and three sung targets in `src/logic/placement.ts` provide rough independent placement. Listening switches all twelve ascending sounds to descending at level 5. Degrees develops 1, 3, 5 through scales, wide register, minor and chromatic material. Different keys and voicings discourage absolute-height shortcuts.

**Feedback and independence.** After a miss in EN and IT, the app identified both answers. The 5→1 control described the path 5, 6, 7, 1. A drone, replay and retry allow correction. The pedagogue independently reproduced B02 in reverse. F3 against E4 yielded +100 cents despite being 1,100 cents low. At level 1, E3 for C4→E4 passed and displayed E4. Pitch-class acceptance is reasonable. A learner still needs to hear the intended rising leap.

The default live guide can earn three stars on a first hit. Requesting the same lane as a hint caps credit at one. Without explicit help, a hit on attempt two or three earns two. Later hits earn zero but practice continues. The last stable note can follow searching or sliding. These are practice scores with varying support. They cannot establish independent onset accuracy (`src/logic/{settings,points,attempt}.ts`, `SingExercise.tsx`).

**Adaptation.** Interval errors are tracked by practice, interval and direction with a three-day half-life. After confusion, the selected item is due in 2–3 rounds and the asked one in five, subject to availability and caps. Degrees separates modes and decays in one day. Queues are transient. For two fixed-direction items the rolling five-in-ten constraint repeats ten positions. Whether learners exploit it is unknown. See `src/logic/{adaptive,confusion}.ts` and `src/functional/logic/adaptive.ts`.

**Mastery.** Interval Listen requires 80% across 30–48 answers, Sing a mean of two stars across 18–36, plus item and direction checks. Single-degree listening requires at least 20 answers, six correct in the last eight for both asked and selected categories, and position coverage in wide levels. Melody notes feed adaptation individually while the round requires the full sequence. Chords have separate statistics. Neither offers single-degree mastery during play. Offers are optional. Both `mastery.ts` files use level continuity. Despite the functional comment, time away alone does not reset a stint. The simulations in `docs/functional/` cannot demonstrate retention.

**Transfer.** One Italian miss yielded 0% on degree 5 and a one-day streak. This rewards attendance. The 30-day chart leaves tomorrow’s task open. A teacher could compare C–E and G–B in C major on Piano, ask for 3 and 7 over the tonic, then locate both in repertoire. Tuner can check a predicted pitch afterward. A delayed fresh-key check is worth piloting. [Karpicke and Roediger’s retrieval study](https://pubmed.ncbi.nlm.nih.gov/17576148/) supplies a rationale for testing delayed recall, without establishing an effect in Bears.

## 5. UI/UX review

**Independent judgment, 8.0/10.** The headphone mascot, rounded type and generous Start button feel welcoming. Precise cents, restrained verdicts and a labelled keyboard lend credibility. Training between Tuner and Piano gives the tools a clear home. Statistics mirrors practice selection, including its empty state. A checked Soprano on [first launch](assets/ux-setup.png) assumes knowledge and gives listeners little reason to continue. [Italian Training on production](assets/training-it-production.png) matched the local capture pixel for pixel at 390×844.

**B01, independently reproduced on both versions.** Skip setup → Intervals → Listen → Level 1 → Start at 320×568. Only M3 is apparent. Button centres at y=326, 398 and 470 returned hit, miss, miss with `elementFromPoint`. The sticky area begins at 328 and reserves 136 px for an empty verdict in `src/components/Exercise.tsx:38,174–175`. [Initial view](assets/ux-phone.png) and [after scrolling](assets/ux-phone-scroll.png) show why this is recoverable but serious. The designer reproduced it in EN and IT locally. At 375×667 Italian level 7, six of twelve centres failed. Tab eight times from the first choice and [focused 6ª magg disappears](assets/ux-hidden.png). All twelve passed at 390×844 and [1366×768](assets/ux-desk.png).

**Interaction quality.** The designer exercised Escape, tab navigation, End, numeric answers and R to record. Full spoken names and combined text, tick, cross and sound are useful. Muted options after [Intervals](assets/ux-answer.png) and [Degrees](assets/ux-d2.png) still play comparisons. The group has an accessible name in `AnswerButtons.tsx:46`. Sighted discovery needs testing. [Italian microphone failure](assets/ux-itland.png) remains legible at 568×320. Checks included 667×375 Degrees singing, guided synthetic recording, [Kiwi Tuner at 440 Hz](assets/ux-tuned.png) and [Piano C4 with replay](assets/ux-note.png). Across eight light/dark palette sets in `src/index.css`, calculated minimum ratios were 5.48:1 for muted text/background and 5.01:1 for accent ink/accent. This samples two pairs, leaving focus, gradients and other states uncertified.

## 6. Software engineering review

**Independent judgment, 8.0/10.** Mature for one maintainer. Strict TypeScript, checked indexed access, ESLint import boundaries, domain hooks and pure question, evaluation and scheduling functions make changes tractable. The 306-line `App.tsx` coordinates considerable wiring. Different mastery rules justify some duplication. Shared scheduling and microphone frames already support multiple exercises. A new listening exercise can reuse these and add its own question type, response UI and persistence policy. AI authorship cannot be inferred. Stale comments and tests that reuse implementation constants can reinforce a mistaken assumption in either human or assisted edits.

**Audio and resources.** `src/audio/{engine,piano,context,useMicPitch,pitch}.ts` separate timbre, scheduled events, output-delay estimates and capture. Piano uses stretched partials, register-sensitive decay and reduced partial counts under polyphony. A generation counter cancels pending playback. Capture handles late permission and background cleanup. Refs keep frame updates away from much of the React tree. Before Record, analyser reads rose from 60 to 100 in two seconds. Home ended the track. Idle processing is measurable, battery cost unknown.

| Probe | Result |
|---|---|
| YIN, MIDI 40–79, equal fundamental and second harmonic, 4,096 samples, 44.1/48/96 kHz | Maximum absolute error under 0.017 cents |
| 48 kHz, amplitude 0.3 times a 440 Hz sine plus 20% as much 220 Hz | 440.48 Hz, clarity .922 passes .85 despite 220 Hz fundamental |
| 48 kHz, single sine, amplitude 0.3 | A1 null, C2 at 65.406 Hz reported 70.175 Hz with .903 clarity, A4 at 439.9995 Hz |
| 192 kHz synthetic input | All 40 tones null. Fixed window fails the twice-maximum-lag check |
| Node, 500 calls per tone at 48 kHz | Mean 0.28/0.16/0.10 ms at 82/220/440 Hz |

The 70–1,200 Hz search range conflicts with manual A0–C8 editing in `RangeSheet.tsx`. Measurement already uses D2–D6. A 4,096-sample buffer spans 85 ms at 48 kHz. Polling every 50 ms, the quiet period and stable-note window overlap in purpose and time. Adding them would misstate acoustic latency.

**Reliability.** Offline reload worked after caching. Update deferral protects active work. Blocking service workers and aborting an Onboarding, Settings or IntervalExercise chunk on a cold visit left an empty body when that view rendered. In `src/app/deferredViews.ts`, clearing the pending promise and using Suspense leaves rejected imports unhandled. In two tabs loaded before either answered, one answer per tab left only one saved result in version 3 recent and daily counts. The lead replicated this. `src/app/usePersistentState.ts` saves whole snapshots. Per-key migrations, validation, delayed writes and failure notices protect other cases. Completed history can survive reload. An interrupted round has no durable checkpoint.

**Verification.** Node 24.14.0 with installed packages, CI targets Node 22. Pinned actions, artifact reuse and browser tests complement pure tests and mocked components.

| Check | Result |
|---|---|
| Build, lint, bundle guard | Passed. An initial local TS2304 cited line 148 of a 143-line SEO test. Forced type check and independent build passed |
| Vite and Workbox | Main JS 117.68 kB gzip. Repository guard 116,909/119,786 bytes including modulepreload by its own method. 56 precache entries, 723.87 KiB |
| Vitest | First 1,304/1,305. Chromatic generator test at `src/functional/logic/question.test.ts:195` timed out at 5.262 s against 5 s. Two workers, 25 s timeout passed all 109 files in 119.45 s. A fresh default run passed 1,305/1,305 in 21.38 s. |
| Playwright built preview | Chromium 361/361 in 4.9 min, tagged Firefox 18/18 and WebKit 18/18. WebKit required temporary runtime libraries. Musicology’s 101 phone passes overlap the suite |

**Privacy and delivery.** Production redirected to www. Observed self-only script/connect CSP, denied framing, no-referrer, HSTS, nosniff and self-only microphone. The analyser operates locally. No recording upload path was found. `src/main.tsx` loads Vercel Analytics and Speed Insights, confirmed by same-origin script requests. Local audio processing coexists with traffic measurement. Production dependency audit returned zero findings. Full npm audit reported four moderate entries via vite-plugin-pwa → workbox-build → [glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) and [minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249). This is build-chain exposure.

## 7. Cross-disciplinary analysis

- **Correct the explanation first.** Musicology and pedagogy found opposite-direction examples of the same folded gauge. This is separate from engineering’s octave-detection error. A strong 440 Hz partial could yield a false near miss for A3 or a false hit for A4. Changing the detector cannot fix wrong arithmetic after a correctly detected note.
- **Preserve range and mastery.** Musicology reproduced the lead’s level 6 result. Accompaniment may exceed the singer’s range. The target must fit. Relax cadence placement before relaxing curriculum coverage.
- **Keep guidance, qualify progress.** Pedagogy sees a serious validity risk. The lead rates it medium because the app rewards coached practice and no learner misinterpretation was measured. Preserve earned scores. Offer a fresh unguided trial.
- **Visibility comes before more teaching text.** Stable verdict space prevents jumps but can cover the choices. Fix that first. Test discovery before adding permanent labels.
- **Engineering scale.** Cold-load failure is severe when triggered, with unknown incidence. Cached offline success is compatible with that result. Two-tab loss is verified but narrower than a general migration failure. Target both locally.

## 8. Prioritized improvement backlog

Priority reflects severity, reach, effort and risk. No critical issue was established. B01–B04 are essential. H, M and L mean high, medium and low. Confidence concerns the evidence. Impact describes expected benefit. Hours include focused checks and reflect engineering’s feasibility review. A dash means no dependency.

| ID · component | Priority / confidence | Problem and evidence | Proposed change and user impact | Hours / risk | Owner · depends on |
|---|---|---|---|---|---|
| B01 Intervals portrait | High / H | Two hidden beginner choices and obscured focus (§5) | Put verdict in flow on short screens, keep action reachable, test focus, hit points and layout stability. Restores access | 4–6 / M | Design + engineering · — |
| B02 Exact singing | High / H | Gauge reverses large misses (§3–4) | Use full signed distance for display and speech, preserve folded grading and stats. Test both signs, octaves and tritone. Corrects practice | 3–5 / M | Music + engineering · — |
| B03 Degrees Sing | High / H | Missing required targets (§3) | Check coverage before repeat filters. Use separate accompaniment if incomplete. Test all ranges, custom sets and promotion. Restores progress | 3–5 / M | Engineering + music · — |
| B04 Deferred views | High / H | Failed import blanks app (§6) | Localized error boundary with explicit reload. Test interrupted first visit. Gives recovery without a reload loop | 2–4 / L | Engineering · — |
| B05 Custom singing | Medium / H | M7/P8 silently replaced (§3) | Show exclusions, require editing empty pools, keep defensive guard. Honors chosen task | 3–5 / M | Design + engineering · — |
| B06 Manual range | Medium / H | Detector and editor disagree (§6) | Validate new endpoints against supported range, confirm incompatible saves. Preserve Piano and history. Reduces ungradable targets | 3–5 / M | Audio + design · — |
| B07 Progress storage | Medium / H | Two tabs lose one answer (§6) | Detect external writes and stale versions before saving. Offer refresh, test reset and newer schemas. Protects progress | 4–7 / M | Engineering · — |
| B08 Setup and guidance | Medium / H | SATB first, outdated rules (§3–5) | Explain skip and multi-select, label A440, Auto and octave policy, explain level 1 displacement. Later correct README lines 30–50, 70–78 and stint comment. Improves expectations | 4–7 / L | Content + music · B02 for result text |
| B09 Guided singing | Medium / H | Same lane, different credit (§4) | Label guided practice, then offer unscored new-root retry isolated from history, adaptation and streak. Clarifies independent recall | 2–3 + 5–8 / M | Pedagogy + engineering · B02 |
| B10 First example | Medium / H | Scoring precedes modelling (§4) | Play two intervals on one root, hum destination, change root. Later cadence → 1 → 3 → 1. Exclude from stats and stop on exit. Eases entry | 4–6 first, 7–10 both / M | Pedagogy + design · B01 |
| B11 Voice validation | Medium / H synthetic | Harmonic, vibrato and rate failures (§3, §6) | Add fixtures and check consenting voices before changing detection. Reduces unfair grading risk | 3–5 initial / L | Audio + music · — |
| B12 Harmonic comparison | Low / H | P12 root shift (§3) | Disclose shift or transpose both comparison examples together, preserving replay. Keeps contrast intelligible | 1–2 or 3–5 / L–M | Music · — |
| B13 Comparison discovery | Low / M | Muted answers remain active (§5) | Test “Tap an answer to hear it” with novices. Makes correction discoverable | 1–2 / L | Design · B01 |
| B14 Delayed review | Medium / M | Same-session success may fade (§4) | Pilot one weak pair next day in fresh keys before hints, then sing and replay. Tests retention | 4–6 prototype, 8–12 persisted / M | Pedagogy · B07 before persistence |
| B15 Idle capture | Low / H | 20 reads/s before Record (§6) | Gate singing analysis between attempts, retain gesture start and continuous tuner/range. Saves idle work | 2–3 / M | Audio · — |
| B16 Build dependencies | Low / H | Four moderate audit entries (§6) | Take compatible updates when available and retest offline. Avoid forced downgrade. Limits build exposure | 0.5–1 / L | Engineering · compatible release |
| B17 CI stability | Low / M | One timeout (§6) | If repeated, split by level while retaining seeded coverage. Reduces false failures | 0.5–1 / L | Engineering · recurrence |

## 9. Quick wins

Start with the setup sentence in B08, then correct the policy references in a separate documentation change. Pilot B13 once the footer fits. B04 is a small, high-value recovery feature.

## 10. Strategic improvements

Use B10 and B14 to test whether beginners can explain the task, reproduce a sound without the lane and recall it on a later visit. Record first responses separately in the study. For Bears Choir, start with individual part rehearsal over a reference. Monophonic YIN cannot grade a section singing together. Pure logic could move to native mobile, but permission, interruption and audio routing need device trials before committing to distribution.

## 11. Features and decisions worth preserving

Keep account-free local practice, offline caching, the centred Training tab, accessible names, optional level offers, separate recognition and production tracks, cadence variation, comfortable targets, replay, Piano and Tuner. Keep Web Audio synthesis, strict domain boundaries and targeted browser checks. The findings do not justify a backend, generic exercise framework, tuning overhaul or native rewrite.

## 12. Recommended implementation roadmap

Five hours per week. Budgets are sequential planning targets near the middle of estimates. Carry overruns forward and defer optional work.

| Window | Work and completion check |
|---|---|
| Immediate, week 1 | B01, 5 h. All three beginner choices accessible, focused choices visible, stable verdict and landscape preserved |
| Next 10 h, weeks 2–3 | B02 4 h, B03 4 h, B08 setup and README 2 h. Both large errors point correctly and C4–A♭4 can earn level 7 |
| Next 25 h, weeks 4–8 | B04 3 h, B05 4 h, B06 4 h, B07 6 h, B09 label 2 h, B11 fixtures 4 h, B08 policy copy 2 h. Check failed downloads, restored settings, concurrent saves and default scoring |
| Longer term | Finish B08, pilot B10, B13 and B14, then decide on B09 retry. Use field evidence for B11, B12 and B15. Handle B16–B17 when triggered |

## 13. Final verdict

**Recommended for regular individual practice.** Musically reliable for common relative-pitch tasks subject to the register and range exceptions. Pedagogically coherent for guided practice, with durable learning unproven. Professionally designed with a significant short-phone defect. Technically sound and sustainable for one developer if recovery and scoring take priority over expansion. Beginners benefit from examples, intermediate singers and instrumentalists have the strongest fit, and advanced musicians can use focused drills alongside ensemble or repertoire work.

## 14. Review limitations

Exactly four specialist subagents completed independent reviews. The session allowed three concurrent specialists plus the lead. Musicology, design and engineering started together. Pedagogy began in a fresh context when musicology finished, overlapping the other two. Four-way simultaneous execution was unavailable. Cross-review began after all four finished.

Local evidence comes from the selected commit’s Vite production preview. [Production](https://getbears.app) served `main-BFVvklpb.js` versus local `main-CGaOs4pb.js`. The deployed SHA is unknown. Production comparisons cover headers, initial requests, EN/IT setup and Training, sampled Italian controls and English B01. Other findings apply to the reviewed commit. Each specialist examined source and local workflows. Individual coverage varied. Higher-level combinations were often checked through code and generators.

Browser sizes were emulated. Synthetic microphone streams and signal probes cannot establish real singing accuracy, room noise rejection, speaker bleed, perceived timbre, live latency, Bluetooth behavior or iOS interruption recovery. Alternate engines lacked microphone coverage. No physical low-end device, long-session heap or battery study, native build, live deployment rollover, complete storage corruption matrix, screen-reader audit, six-language editorial audit, provider retention audit, human learner study or longitudinal transfer trial was conducted. No source, configuration, dependencies or existing documentation were changed.
