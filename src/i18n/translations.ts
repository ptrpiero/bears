export type Language = 'it' | 'en';
export type LanguagePreference = 'system' | Language;

export const LANGUAGES: readonly Language[] = ['it', 'en'];

const it = {
  'app.title': 'Intervalli – Ear training',
  'app.description': 'Ear training: riconosci gli intervalli musicali.',
  'app.name': 'Intervalli',
  'app.homeLabel': 'Intervalli – torna all’inizio',
  'app.settings': 'Impostazioni',

  'start.kicker': 'Ear training',
  'start.title': 'Allena l’orecchio',
  'start.subtitle': 'Ascolta due note e riconosci l’intervallo che le separa.',
  'start.begin': 'Inizia',
  'start.unsupported':
    'Questo browser non supporta la Web Audio API: prova con una versione recente di Chrome, Safari o Firefox.',
  'start.currentSettings': 'Impostazioni attuali',
  'start.intervalCount': '{n} intervalli',
  'start.hint': 'Tocca per cambiare modalità o livello',
  'start.ios': 'Su iPhone e iPad, se non senti nulla, disattiva l’interruttore silenzioso e controlla il volume.',

  'exercise.home': 'Inizio',
  'exercise.stats': 'Statistiche della sessione',
  'exercise.streak': '{n} di fila',
  'exercise.suggestion': 'Tre errori di fila: vuoi tornare al livello {n} per consolidare?',
  'exercise.suggestionAccept': 'Passa al livello {n}',
  'exercise.suggestionDismiss': 'Resta qui',
  'exercise.question': 'Che intervallo hai sentito?',
  'exercise.play': 'Ascolta',
  'exercise.replay': 'Riascolta',
  'exercise.playing': '{label} (in riproduzione)',
  'exercise.audioError': 'Impossibile riprodurre l’audio. Tocca “{label}” per riprovare.',
  'exercise.correct': 'Corretto!',
  'exercise.wrong': 'Sbagliato.',
  'exercise.was': 'Era {name} ({direction})',
  'exercise.chosen': 'Hai scelto: {name}',
  'exercise.prompt': 'Scegli l’intervallo. Puoi riascoltarlo quante volte vuoi.',
  'exercise.next': 'Avanti',
  'exercise.skip': 'Salta questo quesito',

  'answers.group': 'Scegli l’intervallo',
  'answers.correctSuffix': ' — risposta corretta',
  'answers.wrongSuffix': ' — la tua risposta, errata',
  'answers.semitone.one': '{n} semitono',
  'answers.semitone.other': '{n} semitoni',

  'mode.ascending': 'Ascendente',
  'mode.descending': 'Discendente',
  'mode.harmonic': 'Armonico',
  'mode.mixed': 'Misto',
  'direction.ascending': 'ascendente',
  'direction.descending': 'discendente',
  'direction.harmonic': 'armonico',

  'level.n': 'Livello {n}',
  'level.custom': 'Personalizzato',
  'level.customShort': 'Pers.',

  'settings.title': 'Impostazioni',
  'settings.close': 'Chiudi impostazioni',
  'settings.summary': '{level} · {n} intervalli',
  'settings.mode': 'Modalità',
  'settings.level': 'Livello',
  'settings.included': 'Intervalli inclusi ({n})',
  'settings.customHint': 'Selezione personalizzata (minimo {min} intervalli).',
  'settings.switchHint': 'Modificare la selezione passa al livello personalizzato (minimo {min} intervalli).',
  'settings.sound': 'Suono',
  'settings.volume': 'Volume',
  'settings.duration': 'Durata note',
  'settings.durationValue': '{value} s',
  'settings.durationText': '{value} secondi',
  'settings.timbre': 'Timbro',
  'settings.testSound': 'Prova il suono',
  'settings.theme': 'Tema',
  'settings.language': 'Lingua',
  'settings.done': 'Fatto',

  'timbre.sine': 'Sinusoide',
  'timbre.triangle': 'Triangolare',
  'timbre.piano': 'Pseudo-piano',
  'theme.system': 'Sistema',
  'theme.light': 'Chiaro',
  'theme.dark': 'Scuro',
  'language.system': 'Sistema',
  'language.it': 'Italiano',
  'language.en': 'English',

  'interval.m2.name': 'Seconda minore',
  'interval.m2.short': '2ª min',
  'interval.M2.name': 'Seconda maggiore',
  'interval.M2.short': '2ª magg',
  'interval.m3.name': 'Terza minore',
  'interval.m3.short': '3ª min',
  'interval.M3.name': 'Terza maggiore',
  'interval.M3.short': '3ª magg',
  'interval.P4.name': 'Quarta giusta',
  'interval.P4.short': '4ª giusta',
  'interval.TT.name': 'Tritono',
  'interval.TT.short': 'Tritono',
  'interval.P5.name': 'Quinta giusta',
  'interval.P5.short': '5ª giusta',
  'interval.m6.name': 'Sesta minore',
  'interval.m6.short': '6ª min',
  'interval.M6.name': 'Sesta maggiore',
  'interval.M6.short': '6ª magg',
  'interval.m7.name': 'Settima minore',
  'interval.m7.short': '7ª min',
  'interval.M7.name': 'Settima maggiore',
  'interval.M7.short': '7ª magg',
  'interval.P8.name': 'Ottava',
  'interval.P8.short': 'Ottava',
} as const;

export type TranslationKey = keyof typeof it;

const en: Record<TranslationKey, string> = {
  'app.title': 'Intervals – Ear training',
  'app.description': 'Ear training: recognise musical intervals.',
  'app.name': 'Intervals',
  'app.homeLabel': 'Intervals – back to start',
  'app.settings': 'Settings',

  'start.kicker': 'Ear training',
  'start.title': 'Train your ear',
  'start.subtitle': 'Listen to two notes and identify the interval between them.',
  'start.begin': 'Start',
  'start.unsupported':
    'This browser does not support the Web Audio API: try a recent version of Chrome, Safari or Firefox.',
  'start.currentSettings': 'Current settings',
  'start.intervalCount': '{n} intervals',
  'start.hint': 'Tap to change mode or level',
  'start.ios': 'On iPhone and iPad, if you hear nothing, turn off the silent switch and check the volume.',

  'exercise.home': 'Start',
  'exercise.stats': 'Session statistics',
  'exercise.streak': '{n} in a row',
  'exercise.suggestion': 'Three mistakes in a row: go back to level {n} to consolidate?',
  'exercise.suggestionAccept': 'Switch to level {n}',
  'exercise.suggestionDismiss': 'Stay here',
  'exercise.question': 'Which interval did you hear?',
  'exercise.play': 'Listen',
  'exercise.replay': 'Listen again',
  'exercise.playing': '{label} (playing)',
  'exercise.audioError': 'Unable to play audio. Tap “{label}” to try again.',
  'exercise.correct': 'Correct!',
  'exercise.wrong': 'Wrong.',
  'exercise.was': 'It was {name} ({direction})',
  'exercise.chosen': 'You chose: {name}',
  'exercise.prompt': 'Choose the interval. You can listen again as many times as you like.',
  'exercise.next': 'Next',
  'exercise.skip': 'Skip this question',

  'answers.group': 'Choose the interval',
  'answers.correctSuffix': ' — correct answer',
  'answers.wrongSuffix': ' — your answer, incorrect',
  'answers.semitone.one': '{n} semitone',
  'answers.semitone.other': '{n} semitones',

  'mode.ascending': 'Ascending',
  'mode.descending': 'Descending',
  'mode.harmonic': 'Harmonic',
  'mode.mixed': 'Mixed',
  'direction.ascending': 'ascending',
  'direction.descending': 'descending',
  'direction.harmonic': 'harmonic',

  'level.n': 'Level {n}',
  'level.custom': 'Custom',
  'level.customShort': 'Custom',

  'settings.title': 'Settings',
  'settings.close': 'Close settings',
  'settings.summary': '{level} · {n} intervals',
  'settings.mode': 'Mode',
  'settings.level': 'Level',
  'settings.included': 'Included intervals ({n})',
  'settings.customHint': 'Custom selection (minimum {min} intervals).',
  'settings.switchHint': 'Changing the selection switches to the custom level (minimum {min} intervals).',
  'settings.sound': 'Sound',
  'settings.volume': 'Volume',
  'settings.duration': 'Note length',
  'settings.durationValue': '{value} s',
  'settings.durationText': '{value} seconds',
  'settings.timbre': 'Timbre',
  'settings.testSound': 'Test sound',
  'settings.theme': 'Theme',
  'settings.language': 'Language',
  'settings.done': 'Done',

  'timbre.sine': 'Sine',
  'timbre.triangle': 'Triangle',
  'timbre.piano': 'Pseudo-piano',
  'theme.system': 'System',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'language.system': 'System',
  'language.it': 'Italiano',
  'language.en': 'English',

  'interval.m2.name': 'Minor second',
  'interval.m2.short': 'm2',
  'interval.M2.name': 'Major second',
  'interval.M2.short': 'M2',
  'interval.m3.name': 'Minor third',
  'interval.m3.short': 'm3',
  'interval.M3.name': 'Major third',
  'interval.M3.short': 'M3',
  'interval.P4.name': 'Perfect fourth',
  'interval.P4.short': 'P4',
  'interval.TT.name': 'Tritone',
  'interval.TT.short': 'Tritone',
  'interval.P5.name': 'Perfect fifth',
  'interval.P5.short': 'P5',
  'interval.m6.name': 'Minor sixth',
  'interval.m6.short': 'm6',
  'interval.M6.name': 'Major sixth',
  'interval.M6.short': 'M6',
  'interval.m7.name': 'Minor seventh',
  'interval.m7.short': 'm7',
  'interval.M7.name': 'Major seventh',
  'interval.M7.short': 'M7',
  'interval.P8.name': 'Octave',
  'interval.P8.short': 'Octave',
};

export const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = { it, en };

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || value === 'it' || value === 'en';
}

/** Lingua effettiva: la preferenza, oppure quella del browser (italiano se riconosciuto, altrimenti inglese). */
export function resolveLanguage(preference: LanguagePreference, browserLanguages: readonly string[]): Language {
  if (preference !== 'system') return preference;
  const first = browserLanguages[0]?.toLowerCase() ?? '';
  return first.startsWith('it') ? 'it' : 'en';
}

export function translate(
  language: Language,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const text = DICTIONARIES[language][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}
