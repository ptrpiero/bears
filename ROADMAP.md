# Roadmap / modifiche pianificate

Note raccolte il 2026-12-04. Nessuna di queste voci è ancora implementata.

## 1. Suono del pianoforte più realistico
- Migliorare il timbro del pianoforte (oggi sintetizzato con Web Audio API, vedi `src/audio/engine.ts` e `src/audio/envelope.ts`).
- Da valutare: sintesi più ricca (armoniche, inarmonicità, decay diverso per registro) oppure campioni audio (comporterebbe file audio e peso del PWA).

## 2. Switch tra modalità ascolto e modalità canto
- Migliorare l'esperienza di passaggio tra "Answer" (ascolto) e "Sing" (canto).
- Da definire: cosa non funziona oggi (flusso, transizione, stato del microfono, posizione del controllo).

## 2b. Titolo dinamico e elemento "reels" nella home
- Il titolo della home deve cambiare label a seconda della modalità (es. "Allena l'ascolto" in ascolto; testo esatto da definire, uno per modalità).
- Rendere più visibile e integrato nella pagina principale l'elemento che l'utente chiama "reels" e ascolta spesso: da chiarire a cosa si riferisce.

## 3. Spostare le impostazioni generali (lingua, modalità notturna)
- Lingua e tema notte/giorno sono impostazioni dell'applicazione, non dell'esercizio: spostarle fuori dalla modale delle impostazioni.
- Due opzioni: (a) lasciarle nella pagina/modale settings; (b) barra laterale apribile da una piccola icona in alto. Scelta da fare.

## 4. Semplificare la modale delle impostazioni
- Ridurre il contenuto della modale (`src/components/Settings.tsx`).
- Alcune impostazioni diventano drop down direttamente nella pagina principale (`src/components/Start.tsx`).
- Passa alla home: il livello (confermato). Eventualmente anche un secondo parametro, indicato come "alto": da chiarire (forse la voce S/A/T/B?).

## 5. Statistiche e apprendimento
- Iniziare a affrontare il tema: raccolta dei risultati degli esercizi e uso per guidare l'apprendimento.
- Punti aperti:
  - Cosa tracciare (risposte corrette/errate per intervallo, tempi, deviazione in cents nel canto, andamento nel tempo).
  - Dove salvare i dati: oggi solo `localStorage` (`src/storage.ts`), nessun backend.
  - Come usarli: visualizzazione statistiche, intervalli deboli proposti più spesso, ripasso a intervalli.
