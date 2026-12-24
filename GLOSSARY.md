# Glossary

The words of Bears' ear-training domain. One meaning each; use these terms in code, tests, copy and reviews.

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
Major or minor. Degrees only.

**Direction**:
How the two notes of an interval are heard: ascending, descending or harmonic (together), or mixed as a setting. Intervals only, where code also calls the setting `mode`.

**Round**:
One question asked and answered (or sung): a single degree, a whole melody or a chord. The unit the session counter and the Questions and Accuracy figures count; a melody is one round, right only when every one of its notes is.
_Avoid_: prompt, question (as a count), exercise

**Answer**:
The response to one thing asked: the degree named for a degree round, one note of a melody, the root of a chord. A melody round holds one answer per note. The per-degree breakdown and the adaptive scores count answers.
_Avoid_: attempt (for listening), response

**Session**:
The rounds played between pressing Start and leaving the exercise. Its totals live in memory and are never stored; what is stored is the history.
_Avoid_: run

**Set**:
Five listening questions with a recap at the end (correct, attempted, skipped). It lives in memory; its scored rounds are stored like any other.
_Avoid_: session, lesson

**Unscored round**:
A round for practice only: another go at the two intervals or degrees after a miss, or a set on the pair mixed up. It is not stored and moves no score, level or streak.
_Avoid_: exercise, test round

**Sung round**:
A round answered with the voice: its result is stars, not right or wrong, and it is stored apart from the listening rounds.
_Avoid_: attempt

**Melody notes**:
The individual notes of the melodies answered, shown apart from the round count so a melody missed on one note still shows the notes that were right.
