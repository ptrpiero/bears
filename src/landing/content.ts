type Pair = [heading: string, text: string];

export interface Landing {
  title: string;
  description: string;
  imageAlt: string;
  heading: string;
  intro: string;
  languages: string;
  open: string;
  start: string;
  source: string;
  sections: {
    intervals: Pair;
    functional: Pair;
    singing: Pair;
    voice: Pair;
    progress: Pair;
    tools: Pair;
    privacy: Pair;
  };
  questions: string;
  faq: {
    interval: Pair;
    relative: Pair;
    practise: Pair;
    functional: Pair;
    difference: Pair;
    singing: Pair;
    frequency: Pair;
    reading: Pair;
    microphone: Pair;
    devices: Pair;
    offline: Pair;
    price: Pair;
  };
}
