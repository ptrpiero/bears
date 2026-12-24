import { registerEnglish } from '../translations';

/** English strings that only the lazy views of Voice show, out of the startup bundle (see `../CLAUDE.md`). */
export const dictionary = {
  'voice.range': 'My range: {range}. Change',
  'voice.set': 'Set your voice',
  'voice.rest': 'Hoarse or sore? Rest today.',
  'voice.exercises': 'Exercises',
  'voice.hold.title': 'Hold a note',
  'voice.hold.tile': 'Steady and easy',
  'voice.hold.task': 'One easy note on “oo”.',
  'voice.hold.help': 'It trains steady breath and pitch. Sing softly, in any octave.',
  'voice.hold.notes': 'One note, {note}, to hold for {goal} seconds.',
  'voice.hold.drawn': 'Your voice is drawn over it.',
  'voice.hold.steady': 'Steady to the end!',
  'voice.hold.low': 'Steady, just a little low.',
  'voice.hold.high': 'Steady, just a little high.',
  'voice.hold.down': 'It slid down a little.',
  'voice.hold.up': 'It slid up a little.',
  'voice.hold.short.one': 'Steady for {n} second.',
  'voice.hold.short.other': 'Steady for {n} seconds.',
  'voice.hold.brief': 'Hold it a little longer.',
  'voice.hold.seconds': '{n} of {goal} s',
  'voice.hold.done.one': '{n} note',
  'voice.hold.done.other': '{n} notes',
  'voice.note': 'Note · {note}',
  'voice.seconds': '{n} s',
  'voice.listen': 'Listen',
  'voice.breathe': 'Breathe in',
  'voice.turn': 'Your turn',
  'voice.closer': 'Hold the phone a little closer.',
  'voice.again': 'Again',
  'voice.finished': 'Nice work!',
};

registerEnglish(dictionary);
