/** Note spellings and browser language matching are available before a dictionary loads. */
import type { Locale } from './types';

type LanguageId = 'en' | 'de' | 'es' | 'fr' | 'it' | 'pt';
type LocaleMetadata = { [Id in LanguageId]: Omit<Locale<Id>, 'dictionary'> };

export const LOCALE_METADATA: LocaleMetadata = {
  en: {
    id: 'en',
    name: 'English',
    tag: 'en',
    browserTags: ['en'],
    noteNames: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
    spokenNoteNames: ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'],
    dFlat: ['D♭', 'D flat'],
    gSharp: ['G♯', 'G sharp'],
  },
  de: {
    id: 'de',
    name: 'Deutsch',
    tag: 'de',
    browserTags: ['de'],
    noteNames: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B', 'H'],
    spokenNoteNames: ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'],
    dFlat: ['D♭', 'Des'],
    gSharp: ['G♯', 'Gis'],
  },
  es: {
    id: 'es',
    name: 'Español',
    tag: 'es',
    browserTags: ['es'],
    noteNames: ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do sostenido', 'Re', 'Mi bemol', 'Mi', 'Fa', 'Fa sostenido', 'Sol', 'La bemol', 'La', 'Si bemol', 'Si'],
    dFlat: ['Re♭', 'Re bemol'],
    gSharp: ['Sol♯', 'Sol sostenido'],
  },
  fr: {
    id: 'fr',
    name: 'Français',
    tag: 'fr',
    browserTags: ['fr'],
    noteNames: ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do dièse', 'Ré', 'Mi bémol', 'Mi', 'Fa', 'Fa dièse', 'Sol', 'La bémol', 'La', 'Si bémol', 'Si'],
    dFlat: ['Ré♭', 'Ré bémol'],
    gSharp: ['Sol♯', 'Sol dièse'],
  },
  it: {
    id: 'it',
    name: 'Italiano',
    tag: 'it',
    browserTags: ['it'],
    noteNames: ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do diesis', 'Re', 'Mi bemolle', 'Mi', 'Fa', 'Fa diesis', 'Sol', 'La bemolle', 'La', 'Si bemolle', 'Si'],
    dFlat: ['Re♭', 'Re bemolle'],
    gSharp: ['Sol♯', 'Sol diesis'],
    degreeFunctions: {
      major: { 1: 'la tonica', 2: 'la sopratonica', 3: 'la mediante', 4: 'la sottodominante', 5: 'la dominante', 6: 'la sopradominante', 7: 'la sensibile' },
      minor: { 1: 'la tonica', 2: 'la sopratonica', b3: 'la mediante', 4: 'la sottodominante', 5: 'la dominante', b6: 'la sopradominante', b7: 'la sottotonica', 7: 'la sensibile' },
    },
  },
  pt: {
    id: 'pt',
    name: 'Português',
    tag: 'pt-BR',
    browserTags: ['pt'],
    zeroIsOther: true,
    noteNames: ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'],
    spokenNoteNames: ['Dó', 'Dó sustenido', 'Ré', 'Mi bemol', 'Mi', 'Fá', 'Fá sustenido', 'Sol', 'Lá bemol', 'Lá', 'Si bemol', 'Si'],
    dFlat: ['Ré♭', 'Ré bemol'],
    gSharp: ['Sol♯', 'Sol sustenido'],
  },
};
