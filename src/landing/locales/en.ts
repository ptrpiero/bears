import type { Landing } from '../content';

export default {
  title: "Free online ear training for intervals and relative pitch | Bears",
  description: "Recognise intervals and scale degrees by ear. Practise singing in tune with live pitch feedback, an 88-key piano and a voice tuner. Free, no account needed.",
  imageAlt: "Bears, a bear wearing headphones. Ear training for intervals, scale degrees and singing.",
  heading: "Ear training for intervals, scale degrees and singing",
  intro: "How far apart are two notes? Where does a melody settle? Train your relative pitch by listening and singing. Free in your browser, with no sign-up.",
  languages: "Languages",
  open: "Open Bears",
  start: "Start practising",
  source: "Bears source code on GitHub",
  sections: {
    intervals: [
      "Recognise musical intervals",
      "Listen to two notes going up, going down or sounding together. Name the ascending, descending or harmonic interval, then try it on the piano to hear the same distance from another starting note.",
    ],
    functional: [
      "Functional ear training",
      "A short cadence sets the key. Identify or sing scale degrees in major and minor, then hear how each note resolves to the tonic. Try chromatic degrees, follow a short melody or recognise chords by ear.",
    ],
    singing: [
      "Sing intervals in tune",
      "Hear a starting note and sing the requested interval. Live feedback shows whether you’re sharp or flat and by how many cents. Choose a voice type, set your range or sing your lowest and highest notes to measure it.",
    ],
    voice: [
      "Warm up and train your voice",
      "Follow a guided warm-up of a few minutes, from slow breaths to a five-note scale. Then try short exercises such as Hold a note, Scale, Arpeggios and Leaps, and watch your voice drawn over the notes. Everything stays within your range.",
    ],
    progress: [
      "Practise what you find tricky",
      "Intervals you miss come up more often. Bears suggests the next level when you’re ready. Pick your own intervals or degrees, check your progress in the statistics and follow your practice streak.",
    ],
    tools: [
      "Piano and online voice tuner",
      "Play two of the 88 keys to see the notes and the interval between them. Sing a sustained note into the tuner and watch the pitch trace to see where your voice drifts.",
    ],
    privacy: [
      "Private practice, even offline",
      "Install Bears as a web app to practise offline. Your progress stays on your device, where microphone audio is processed without being saved or uploaded. Bears is available in six languages.",
    ],
  },
  questions: "Frequently asked questions",
  faq: {
    interval: [
      "What is a musical interval?",
      "The distance in pitch between two notes. C to the E above it is a major third. C to the G above it is a perfect fifth.",
    ],
    relative: [
      "What is relative pitch?",
      "It’s the ability to hear how notes relate to one another or to the key. It helps you recognise a tune even when someone sings it higher.",
    ],
    practise: [
      "How can I improve my relative pitch?",
      "Play a note, sing a perfect fifth above it and check on the piano. Repeat from a different note, listening for the same distance.",
    ],
    functional: [
      "What is functional ear training?",
      "You listen for the role a note plays in a key. In C major, for instance, B often sounds as though it wants to rise to C.",
    ],
    difference: [
      "How do intervals and scale degrees differ?",
      "An interval compares two pitches. A degree tells you a note’s place in a scale. E is the third degree of C major and the fifth of A minor.",
    ],
    singing: [
      "Can Bears help me sing in tune?",
      "Use the pitch guide to adjust a sung note, then try it again without looking. Listen to the reference note to check your pitch.",
    ],
    frequency: [
      "How often should I practise ear training?",
      "Try five minutes on most days. Focus on one pair of intervals or a few degrees and take a break when you lose concentration.",
    ],
    reading: [
      "Do I need to read music?",
      "No. Listen to the notes and choose an answer or sing. There’s no score to read.",
    ],
    microphone: [
      "Do I need a microphone?",
      "Only for singing feedback, the Voice exercises, measuring your vocal range and the tuner. You can warm up without one. Headphones help keep the reference note out of the microphone.",
    ],
    devices: [
      "Which devices and browsers can I use?",
      "Use a recent version of Chrome, Safari, Firefox or Edge on a phone, tablet or computer. Microphone and installation options depend on your browser.",
    ],
    offline: [
      "Can I practise offline?",
      "Yes. Open Bears online first and let it finish loading. You can then reopen the app offline on the same device if the browser keeps its stored data.",
    ],
    price: [
      "Is Bears completely free?",
      "Yes. Bears is open source, with no adverts, subscriptions or registration.",
    ],
  },
} satisfies Landing;
