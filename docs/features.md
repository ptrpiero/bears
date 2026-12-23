# Features

A tour of what the app does, for developers. Constants and rules are documented in the module headers linked
below; when this page and a header disagree, the header is right.

The home screen has three pages, side by side with native `scroll-snap` ([`HomePager`](../src/shell/components/HomePager.tsx)):
**Training**, **Tuner** and **Piano**. A horizontal swipe or the tab bar switches between them. The app opens on
Training, on *In key* until another exercise type is chosen, remembers the last one, and returns to Training from a tool or an exercise. The tab bar is hidden
during exercises.

## First run

A short, skippable setup ([`src/features/onboarding/`](../src/features/onboarding/)). It asks first whether to start by
listening or to set up singing; only singing needs a voice, and who starts by listening is asked for one at the first
Start in Sing.

- **Voice.** Pick Soprano, Alto, Tenor or Bass (one or more), or measure your own range: hold your lowest, then your
  highest comfortable note while a ring fills. The measured range is checked for plausible endpoints and span, and
  can be set by hand. Intervals and Degrees singing both use it. The microphone is asked for only when you measure.
- **Level.** Not sure, beginner, intermediate or advanced. An optional placement test asks five listening questions
  and, with a range and a microphone, three sung notes. It sets only the starting levels of the two practices.
- The setup can be run again from Settings.

## The exercise screen

Every exercise has one top row: the logo (back home), the score or the marks of a set, and *Skip*. Statistics and
Settings are on the home screen only. Below it the question has a big play button; the answer turns it into an outcome
card ("Correct!" or "Almost!") with what to do next and a wide *Next*. In short landscape and on large screens the answers
or the keyboard take a second column
([`ExerciseColumns`](../src/core/ui/components/ExerciseColumns.tsx)).

## Training: Intervals

Two practices, **Listen** and **Sing**, chosen with the toggle under Start. Each question plays as soon as it
appears; with *Play the question: On tap* (Settings) it waits for the play button, so a screen reader can finish first.

- **Listen.** Hear the interval and choose the answer. With up to eight choices each shows its full name and symbol;
  above that a setting picks which. Next to the setup chip, *Hear examples* plays the intervals of the level from one note.
  - *After a miss*: the card says "Almost!" and names both intervals, a keyboard shows the notes; *Compare* plays the two from the same note and *Try again*
    asks one of them on another note. Neither is scored.
  - *A set*: "5-question set" ends with what was right, attempted and skipped, and offers the pair mixed up most
    ([`features/intervals/logic/set.ts`](../src/features/intervals/logic/set.ts)).
- **Sing.** The app plays the starting note and names the interval (an arrow for the direction, "=" for unison).
  You sing only the target note, in any octave. Recording starts when you tap the microphone and ends after a moment
  of silence, with a second tap, or once the right note has been held. Pitch is detected with YIN
  ([`shared/audio/pitch.ts`](../src/shared/audio/pitch.ts)); the last stable note is compared with the target
  regardless of octave, against the tolerance setting (*By level* by default), and is "almost" up to twice that.
  - *Feedback*: guided (default) shows a lane with the target band and a dot that follows your voice, announces
    "a little higher / a little lower / in tune" to screen readers at most once a second and vibrates when the voice enters the
    band; unguided shows only that the microphone hears you. The result shows a keyboard (start, target and
    sung note), the error in cents, and a button that plays your note and then the right one.
  - *Hints* (icons with a short label): passing scale; live guide and target note, which stay on until turned off.
  - *Score*: 3 stars at the first attempt without hints, 2 within three attempts, 1 with hints, 0 after the third
    attempt or when skipped ([`core/intervals/logic/score.ts`](../src/core/intervals/logic/score.ts)).
- **Levels.** Each practice has its own eight levels and a custom set
  ([`core/intervals/logic/levels.ts`](../src/core/intervals/logic/levels.ts)): ascending intervals first, then
  descending, melodic and (listening) compound ones. The chip under Start opens one sheet with
  the level, the direction and, for *Custom*, the intervals; the singing set may include the unison.
- **Level offers.** After repeated mistakes the app offers the previous level; once every interval of the level is
  answered well over a recent window of the current stint, it offers the next one
  ([`core/intervals/logic/mastery.ts`](../src/core/intervals/logic/mastery.ts),
  [`session.ts`](../src/core/intervals/logic/session.ts)). Both can be ignored. Until then a bar on the Start page shows
  how many rounds are left. Custom rounds do not touch that progress.
- **Adaptive questions.** Intervals you get wrong come back more often, per practice and direction. The boost is
  bounded (at most 3×, no item above 40% of the questions, never the same one more than twice in a row) and old
  mistakes fade with a half-life of three days
  ([`core/intervals/logic/adaptive.ts`](../src/core/intervals/logic/adaptive.ts)).
- **Voice range.** Singing questions keep both notes inside the selected voices (S C4–G5, A G3–D5, T C3–G4, B E2–D4,
  combined when several are selected) or the measured range
  ([`core/music/logic/voices.ts`](../src/core/music/logic/voices.ts)). Listening does not depend on the voice: its
  questions start between C3 and C5 and never go below A2.

## Training: Degrees

Players see this domain as *In key*. The *In key / Intervals* switch on Training opens it, with the same Listen / Sing toggle. A short
cadence sets the key, then a note plays and you name or sing its scale degree (the tonic is always 1). Levels go from
the first degrees to the whole major scale, then minor and the chromatic degrees, with a wide register, melodies,
chords and a custom set. One chip opens the whole setup: single note, melody or chords, and the level. A melody is
submitted by its last note, or by a *Check* button (Settings), and is then lined up with the target. The degree keys rise like a staircase from 1
to 7. After every answer the note's path home can be replayed, and the keys let you compare; after a miss *Compare*
plays the degree chosen and the right one, and *Try again* asks one of the two in the same key, unscored. In Italian the
degrees are written as Roman numerals.
Degrees has its own statistics section and shares the day streak. Details and decisions:
[`docs/functional/README.md`](functional/README.md).

## Piano

A polyphonic 88-key keyboard (A0–C8) that scrolls horizontally and opens on middle C
([`src/features/piano/`](../src/features/piano/)). Notes last as long as the key is held, with a minimum length for
short taps, and use the volume and timbre from Settings. Above the keys a card names the notes played and, with two keys,
the interval between them and its semitones; a small drawing of the whole keyboard marks the part in view. After an
exercise the *Last question* chip replays it with its keys highlighted. On desktop
the computer keyboard plays too (A S D F G H J K, black keys W E T Y U). The timbre is synthesized: see the header of
[`shared/audio/piano.ts`](../src/shared/audio/piano.ts).

## Tuner

At rest a sample voice plays on the chart to show what it does ([`src/features/tuner/`](../src/features/tuner/)).
Tap to start the microphone: it shows the nearest note, the error in cents on a scale
from −50 to +50, and a chart with the note as a line in the
middle, an in-tune band of ±10 cents and the neighbouring notes at the edges. Your voice draws a trail over the last
4 seconds. When you stop singing the last note stays, dimmed. Nothing is graded. It is meant for the voice
(70–1200 Hz).

## Statistics, streak and themes

- **Statistics** (chart button in the header, [`src/features/stats/`](../src/features/stats/)): per practice,
  questions, accuracy or score and the best day, the pair mixed up most (with a button to practise it), the latest
  answers against the earlier ones at the same level, from the second day a 30-day chart, and the score per interval or
  degree; an *In key / Intervals* switch selects the section, starting on the one of the home. A reset clears statistics and progress.
- **Streak.** The flame in the header counts consecutive days of practice from the first day.
- **Settings** come in groups: look, sound, practice, singing (when singing is chosen) and language.
- **Look** (first in Settings): light, dark or *Auto* (default, follows the device), and four palettes, Sky (default),
  Kiwi, Lemonade and Bubblegum, each with its own logo
  ([`core/theme/logic/palettes.ts`](../src/core/theme/logic/palettes.ts)).
- **Languages.** English, Italian, Spanish, Brazilian Portuguese, French and German; *Auto* (default) follows the
  browser, with English for any other language.

## Microphone

The microphone needs HTTPS (or `localhost`) and consent. It starts only from a user action and stops on return home,
when its page leaves the view, and when the app goes to the background. Its audio is analysed on the device and never
saved or sent. When it is refused, missing or in use, the exercise says which and offers to try again, listen instead,
hear the answer or skip. Headphones keep the reference note out of the microphone.

## Updates and offline use

The app is a PWA. After a deploy an open app shows a "New version available – Reload" notice on the home screen,
never during an exercise; the new version is used from that tap, or from the next launch once every window is closed.
The service worker is registered only in the production build.

## Audio

All pitches use twelve-tone equal temperament with A4 = 440 Hz. The playback engine
([`core/audio/engine.ts`](../src/core/audio/engine.ts)) schedules synthesized notes from the envelopes in
[`core/audio/envelope.ts`](../src/core/audio/envelope.ts); [`shared/audio/context.ts`](../src/shared/audio/context.ts)
handles the AudioContext and its interruptions. Capture has its own context in
[`core/audio/useMicPitch.ts`](../src/core/audio/useMicPitch.ts).
