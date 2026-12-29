# ADR 0002: Self-contained sections

- Status: accepted
- Date: 2026-12-24
- Scope: the home sections (Training, Voice, Tuner, Piano)

Each section of the home (Training, Voice, Tuner, Piano) stands alone: none sends the player to another. A design review proposed ending the Voice warm-up with "Sing now", which opened Training in Sing, because a warm voice is ready for ear training. We removed it: the warm-up leads to a Voice exercise or back to the Voice home, so that each section has its own purpose and can change without the others.

Two things are shared, because they belong to the player and not to a section: the vocal range and the day streak. Changing the range in Voice changes it in Training too. A separate range for Voice would keep the sections fully apart, but it would ask the same question twice and let the two answers disagree.

## Consequences

- No links or buttons between sections, except the tab bar.
- Voice keeps its own levels, goals and practice days under its own storage key.
- Voice asks for the range unless a measured one exists, since a stored voice type may be a default nobody chose.
