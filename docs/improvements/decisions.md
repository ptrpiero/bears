# Decisions after the Intervals improvements

## Tuner

The tuner uses A4 at 440 Hz and a ±10-cent in-tune band, with a 13-cent exit threshold. The reference note plays for two seconds. Capture ignores its sound through the release and a further 300 ms. The trail moves while it has visible samples; a silent, clean canvas stays idle.

## Piano

The 88-key layout preserves the geometry of the instrument. Physical keyboard positions play from the reference C, initially C4, and the octave controls move the reference between C1 and C7. The free Piano uses the timbre the player selected. Two distinct presses within one second can name an interval, and the reading clears 1.5 seconds after release. Replay stops when the Piano page leaves the view.

## Onboarding

Setup has three steps, welcome, voice and level, and does not choose between Listen and Sing. It preserves deliberate choices when skipped. A saved, confirmed free range is shared by both singing exercises. Choosing a SATB voice restores the nominal range. The optional placement proposes starting levels and leaves history and tolerance alone.

## Intervals and Degrees boundary

Keep the two domains' question selection and adaptive rules separate under decision D18 and the PM's D-D. They differ in what they track and how they select subsequent questions. Both use injectable random number generators and share neutral audio, capture and sung scoring helpers. The Intervals singing tolerance setting spans 10–50 cents and defaults to 25. Numbered levels use their own tolerance rules. The narrow tuner band measures closeness to pitch independently of the teaching rules.
