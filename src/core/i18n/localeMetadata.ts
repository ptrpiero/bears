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
    noteNames: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
    noteNamesFlat: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
    spokenNoteNames: ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'],
    spokenNoteNamesFlat: ['C', 'D flat', 'D', 'E flat', 'E', 'F', 'G flat', 'G', 'A flat', 'A', 'B flat', 'B'],
  },
  de: {
    id: 'de',
    name: 'Deutsch',
    tag: 'de',
    browserTags: ['de'],
    noteNames: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'],
    noteNamesFlat: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B', 'H'],
    spokenNoteNames: ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'],
    spokenNoteNamesFlat: ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H'],
  },
  es: {
    id: 'es',
    name: 'Español',
    tag: 'es',
    browserTags: ['es'],
    noteNames: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
    noteNamesFlat: ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do sostenido', 'Re', 'Re sostenido', 'Mi', 'Fa', 'Fa sostenido', 'Sol', 'Sol sostenido', 'La', 'La sostenido', 'Si'],
    spokenNoteNamesFlat: ['Do', 'Re bemol', 'Re', 'Mi bemol', 'Mi', 'Fa', 'Sol bemol', 'Sol', 'La bemol', 'La', 'Si bemol', 'Si'],
  },
  fr: {
    id: 'fr',
    name: 'Français',
    tag: 'fr',
    browserTags: ['fr'],
    noteNames: ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
    noteNamesFlat: ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do dièse', 'Ré', 'Ré dièse', 'Mi', 'Fa', 'Fa dièse', 'Sol', 'Sol dièse', 'La', 'La dièse', 'Si'],
    spokenNoteNamesFlat: ['Do', 'Ré bémol', 'Ré', 'Mi bémol', 'Mi', 'Fa', 'Sol bémol', 'Sol', 'La bémol', 'La', 'Si bémol', 'Si'],
  },
  it: {
    id: 'it',
    name: 'Italiano',
    tag: 'it',
    browserTags: ['it'],
    noteNames: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
    noteNamesFlat: ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'],
    spokenNoteNames: ['Do', 'Do diesis', 'Re', 'Re diesis', 'Mi', 'Fa', 'Fa diesis', 'Sol', 'Sol diesis', 'La', 'La diesis', 'Si'],
    spokenNoteNamesFlat: ['Do', 'Re bemolle', 'Re', 'Mi bemolle', 'Mi', 'Fa', 'Sol bemolle', 'Sol', 'La bemolle', 'La', 'Si bemolle', 'Si'],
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
    noteNames: ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'],
    noteNamesFlat: ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'],
    spokenNoteNames: ['Dó', 'Dó sustenido', 'Ré', 'Ré sustenido', 'Mi', 'Fá', 'Fá sustenido', 'Sol', 'Sol sustenido', 'Lá', 'Lá sustenido', 'Si'],
    spokenNoteNamesFlat: ['Dó', 'Ré bemol', 'Ré', 'Mi bemol', 'Mi', 'Fá', 'Sol bemol', 'Sol', 'Lá bemol', 'Lá', 'Si bemol', 'Si'],
  },
};
