# Glossary

The words of Bears. One meaning each; use these terms in code, tests, copy and reviews.

**Domain**:
What Training asks about: In key (Degrees in code) or Intervals.
_Avoid_: mode, section

**In key**:
The name players see for the Degrees domain: a cadence sets a key, then the notes are named or sung by their degree. Code, tests and developer docs keep saying Degrees.
_Avoid_: Degrees (on screen), tonal, functional (on screen)

**Practice**:
How a round is answered: Listen (`choose` in code) or Sing (`sing`).
_Avoid_: mode

**Degree**:
A note's place in a key, counted from the tonic, which is 1.

**Mode**:
Major or minor. Degrees, and the arpeggios of Voice.

**Direction**:
How the two notes of an interval are heard: ascending, descending or harmonic (together), or mixed as a setting. Intervals only, where code also calls the setting `mode`.

**Round**:
One question asked and answered (or sung): a single degree, a whole melody or a chord. The unit the session counter and the Questions and Accuracy figures count; a melody is one round, right only when every one of its notes is.
_Avoid_: prompt, question (as a count), exercise

**Answer**:
The response to one thing asked: the degree named for a degree round, one note of a melody, the root of a chord. A melody round holds one answer per note. The per-degree breakdown and the adaptive scores count answers.
_Avoid_: attempt (for listening), response

**Session**:
The rounds played from pressing Start to leaving the exercise or, with an end, to its recap (correct, attempted, skipped). In Intervals, Listen, the player chooses its length: 5, 10 or 20 questions, or Endless; every other session is endless. Its totals live in memory and are never stored; what is stored is the history.
_Avoid_: run, lesson

**Set**:
What the recap, and the code behind it, call the questions of a session with an end ("Another set"). Not a mode of its own: it begins from Start, or from "Another set" in the recap. The unscored one on a pair mixed up is always five questions, whatever length was chosen.
_Avoid_: set for an endless session

**Unscored round**:
A round for practice only: another go at the two intervals or degrees after a miss, or a set on the pair mixed up. It is not stored and moves no score, level or streak.
_Avoid_: exercise, test round

**Sung round**:
A round answered with the voice: its result is stars, not right or wrong, and it is stored apart from the listening rounds.
_Avoid_: attempt

**Melody notes**:
The individual notes of the melodies answered, shown apart from the round count so a melody missed on one note still shows the notes that were right.

**Setup**:
What a first visit opens and Settings can run again: three steps, welcome, voice and level. Measuring the range and the placement (the short test) are branches of a step, not steps. Code calls it onboarding.
_Avoid_: onboarding (on screen), tutorial

## The app and its Voice section

**Section**:
One of the four tabs of the home: Training, Voice, Tuner, Piano. Each stands alone and never sends the player to another.
_Avoid_: domain (that is what Training asks about), page, module

**Keyboard overview**:
In Piano, the small drawing of all 88 keys with a marked window on the part in view. Dragging it moves the view, never the C the computer keyboard starts from. The hint calls it "the mini keyboard".
_Avoid_: scrollbar, minimap

**Voice**:
The section that trains the singing voice: the warm-up and the exercises.
_Avoid_: Voice for soprano, alto, tenor or bass (that is the voice type)

**Voice type**:
Soprano, alto, tenor or bass: a nominal range to start from when the player has not measured their own.
_Avoid_: voice (on its own), register

**Range**:
The lowest and highest notes the player sings comfortably, measured or taken from the voice type. There is one per player, shared by every section.

**Safe range**:
The range less a small margin at each end. Everything Voice asks for stays inside it.

**Warm-up**:
The guided few minutes that prepare the voice, made of steps. It grades nothing.
_Avoid_: exercise, lesson

**Step**:
In Voice, one part of the warm-up (the setup has steps of its own): Breathe, Hum or Scale, and the two glides, Lip trill and Siren, in a build that shows them.

**Cycle**:
One go through what a step asks: a breath in and out, or a Listen and the singing after it. A step is made of several.
_Avoid_: round, turn (that is for the exercises)

**Exercise**:
In Voice, one thing to sing, such as Hold a note, Scale, Arpeggios or Leaps: three turns and an ending. All but Hold a note sing patterns, and can go on for three more turns, a little higher. Arpeggios and Leaps mix theirs: there are no levels.
_Avoid_: technique, round (Voice has none)

**Pattern**:
The notes a turn asks for one after the other in one breath, written as degrees from its 1: the scale is 1 2 3 4 5 4 3 2 1. A degree can stand an octave above the others, as the 1 of an inversion does.
_Avoid_: melody (that is for Degrees), phrase

**Inversion**:
An arpeggio whose lowest note is not its 1: the first inversion starts on the 3 (3 5 1 5 3), the second on the 5 (5 1 3 1 5). The 1, and in the second the 3 too, is sung an octave above.
_Avoid_: position

**Leap**:
The move between two notes further apart than a step. Voice's exercise Leaps is named after it: fourths (1 4 2 5 1) and fifths (1 5 2 6 5 1).
_Avoid_: jump, skip

**Turn**:
One note or one pattern of an exercise, first heard and then sung ("Arpeggio 1 of 3").
_Avoid_: round, set

**Try**:
One go at a turn. "Try again" is a new try at the same turn.
_Avoid_: attempt

**Landed**:
Said of a turn sung as asked: every note of the pattern in tune, or the note held steady to its goal.
_Avoid_: correct, passed

**Goal**:
The seconds to hold in Hold a note: 4, then 7, then 10.
_Avoid_: level (Voice has none), target (that is the note)

**Easy note**:
The note Hold a note asks for: near the middle of the range, or the one the player chose inside the safe range.

**Successful day**:
A day with a run of an exercise in which at least two of the three turns landed; three turns more after Higher are a run of their own. After two, the next goal of Hold a note is offered.
_Avoid_: practice day (that one only needs the voice to be heard)
