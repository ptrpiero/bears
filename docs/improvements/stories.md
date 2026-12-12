# Storie dell'epica #165 (Intervalli, Accordatore, Onboarding, Piano)

Generato dal PM a partire dagli audit (`musicologist.md`, `designer.md`, `engineering.md`) e dalle decisioni di `pm.md` (§3). 79 storie in ordine topologico (le dipendenze precedono i dipendenti), una issue per storia (#167–#245), raggruppate nei filoni F1–F15.

Formato: «Come… voglio…, per…», criteri Dato/Quando/Allora, test attesi, stima S/M/L, priorità, fase, dipendenze. Le storie con tabelle di livelli (S-33, S-39), soglie (S-29, S-30, S-38) e liste di intervalli (S-35) hanno valori da fissare in refinement con il musicologo e con tester.

## Definition of done comune
- `npm run lint`, `npm test`, `npm run build` verdi; test di componente per ogni cambio di UI, E2E per audio, microfono o layout.
- Nuove stringhe nelle sei lingue; nessun `data-testid`; stringhe e soglie dai dizionari e da `src/logic/*`.
- Nuovi E2E con `--repeat-each=3`; CLAUDE.md e header dei moduli aggiornati se cambiano regole.
- Nessuna libreria o file audio nuovo; bundle misurato.

## Indice

| Storia | Issue | Filone | Priorità | Stima | Fase | Dipende da |
|---|---|---|---|---|---|---|
| S-01 Una versione più recente dei dati non viene sovrascritta | #167 | F1 | P1 | S | 0 | — |
| S-02 Esercizio di ascolto utilizzabile in landscape corto | #168 | F2 | P0 | M | 0 | — |
| S-03 Esercizio di canto senza scroll in landscape corto | #169 | F2 | P1 | M | 0 | — |
| S-04 Il focus segue ogni nuovo round (ascolto e canto) | #170 | F3 | P1 | S | 0 | — |
| S-05 Il focus segue Start e Stop nell'Accordatore | #171 | F3 | P1 | S | 0 | — |
| S-06 Il tentativo di canto si chiude dopo 2 s di nota stabile e l'anello lo mostra | #172 | F15 | P1 | M | 0 | — |
| S-07 Nomi di nota letti senza i glifi ♯/♭ | #173 | F8 | P1 | M | 0 | — |
| S-08 Onboarding: riavvio del microfono nel controllo dell'estensione | #174 | F9 | P1 | S | 0 | — |
| S-09 Test di componente dell'Accordatore | #175 | F10 | P1 | S | 0 | — |
| S-10 Tasti del computer per posizione fisica | #176 | F12 | P1 | S | 0 | — |
| S-11 Il replay del Piano si ferma lasciando la pagina | #177 | F12 | P1 | S | 0 | — |
| S-12 Microfono: contesto sospeso o interrotto dopo l'avvio | #178 | F9 | P1 | M | 1 | — |
| S-13 `isMicSupported()` valutato una sola volta, dall'hook | #179 | F9 | P2 | S | 1 | — |
| S-14 «Salta» durante la richiesta di permesso del microfono | #180 | F9 | P1 | S | 1 | — |
| S-15 Hook `useIntervalTraining` estratto da `App.tsx` | #181 | F13 | P1 | L | 1 | S-01 |
| S-16 `FakeAudioContext` e test unit del motore audio | #182 | F13 | P1 | M | 1 | — |
| S-17 Politica di interruzione della riproduzione | #183 | F9 | P1 | M | 1 | S-12, S-16 |
| S-18 Confini di import imposti da ESLint sul lato Intervalli | #184 | F13 | P2 | S | 1 | — |
| S-19 `useFrameHandler` aggiornato in un layout effect | #185 | F13 | P2 | S | 1 | — |
| S-20 Altezza del feedback stabile prima e dopo la risposta | #186 | F2 | P1 | S | 2 | S-02 |
| S-21 Frasi del feedback come in Gradi | #187 | F2 | P2 | S | 2 | S-20 |
| S-22 Confronto sonoro dopo la risposta (ascolto) | #188 | F4 | P1 | M | 2 | S-15 |
| S-23 Scorciatoie da tastiera nell'esercizio | #189 | F3 | P2 | M | 2 | S-04, S-22 |
| S-24 Striscia di tasti che si accende durante la riproduzione | #190 | F4 | P2 | M | 2 | S-22, S-02 |
| S-25 "Riprova" nel canto con icona e etichetta propria | #191 | F4 | P1 | S | 2 | S-03 |
| S-26 Salvare la risposta data e la matrice delle confusioni | #192 | F5 | P1 | M | 2 | S-15 |
| S-27 Riproposta ravvicinata delle coppie confuse | #193 | F5 | P1 | M | 2 | S-26 |
| S-28 "Confuso con" nelle statistiche | #194 | F5 | P2 | S | 2 | S-26 |
| S-29 Padronanza su finestra di risposte, senza minimo di giorni | #195 | F5 | P1 | M | 2 | S-26 |
| S-30 Offerta del livello inferiore su finestra | #196 | F5 | P1 | S | 2 | — |
| S-31 Test dei hook `app/*` e di `logic/points.ts` | #197 | F13 | P2 | M | 2 | S-15 |
| S-32 Tendenza d'intonazione per intervallo nelle statistiche | #198 | F5 | P2 | M | 3 | S-26 |
| S-33 Otto livelli cumulativi di ascolto | #199 | F6 | P0 | L | 3 | S-29, S-30 |
| S-34 La direzione la decide il livello (ascolto) | #200 | F6 | P0 | M | 3 | S-33 |
| S-35 Intervalli composti nel livello 8 | #201 | F6 | P1 | M | 3 | S-33 |
| S-36 Il selettore di livello mostra gli intervalli | #202 | F6 | P2 | S | 3 | S-33 |
| S-37 Etichetta dei semitoni solo ai primi livelli | #203 | F6 | P2 | S | 3 | S-33 |
| S-38 Il canto verifica direzione e ottava dal livello di soglia | #204 | F7 | P0 | L | 3 | S-06 |
| S-39 Otto livelli di canto con la stessa struttura | #205 | F6 | P1 | L | 3 | S-33, S-38 |
| S-40 Su un errore si nomina l'intervallo cantato | #206 | F7 | P1 | M | 3 | — |
| S-41 Tolleranza di canto progressiva | #207 | F7 | P2 | S | 3 | — |
| S-42 Scale di passaggio coerenti con i dati | #208 | F7 | P2 | S | 3 | — |
| S-43 Preferenza ♯ / ♭ per i nomi delle note | #209 | F8 | P2 | M | 4 | S-07 |
| S-44 Nome, stato e scia a riposo dell'Accordatore | #210 | F8 | P2 | S | 4 | S-07 |
| S-45 Nota di riferimento e bordone nell'Accordatore | #211 | F10 | P1 | M | 4 | S-17, S-05 |
| S-46 Soglia «in intonazione» propria dell'Accordatore | #212 | F10 | P2 | S | 4 | — |
| S-47 Diapason regolabile | #213 | F10 | P2 | M | 4 | — |
| S-48 Onboarding: nota catturata annunciata e nessuno stallo | #214 | F11 | P1 | S | 4 | S-07, S-08 |
| S-49 Salvare e usare la tessitura misurata | #215 | F11 | P1 | M | 4 | — |
| S-50 Partenze e bersagli nella zona comoda del range | #216 | F7 | P1 | M | 4 | S-49 |
| S-51 Prova di collocazione facoltativa (ascolto e canto separati) | #217 | F11 | P1 | L | 4 | S-33, S-39 |
| S-52 Validazione della misura di tessitura | #218 | F11 | P2 | S | 4 | S-49 |
| S-53 Range libero e altri tipi di voce | #219 | F11 | P2 | M | 4 | S-49 |
| S-54 Etichette di ottava su ogni Do | #220 | F12 | P1 | S | 4 | S-07 |
| S-55 Comandi per cambiare ottava | #221 | F12 | P1 | M | 4 | S-10, S-54 |
| S-56 Tasti neri a misura di tocco | #222 | F12 | P2 | S | 4 | S-54 |
| S-57 Lettura live e intervallo con un dito | #223 | F12 | P2 | M | 4 | S-07 |
| S-58 Nome accessibile e semantica dei tasti del Piano | #224 | F12 | P2 | S | 4 | — |
| S-59 Nomi musicali degli intervalli composti | #225 | F12 | P2 | S | 4 | — |
| S-60 Interruttore di sostegno | #226 | F12 | P2 | M | 4 | S-16 |
| S-61 Rivalutare emivita e aggregazione dell'adattività | #227 | F5 | P2 | S | 5 | S-26 |
| S-62 Segni e separatori tramite `format.ts` | #228 | F8 | P2 | S | 5 | — |
| S-63 Canvas dell'Accordatore senza ridisegni a vuoto | #229 | F10 | P2 | S | 5 | — |
| S-64 Flusso dell'onboarding in un riduttore puro | #230 | F11 | P2 | M | 5 | S-08 |
| S-65 Tasti del Piano senza ridisegno completo | #231 | F12 | P2 | S | 5 | — |
| S-66 Un solo descrittore di replay | #232 | F12 | P2 | M | 5 | S-11, S-15 |
| S-67 Separare `logic/tuner.ts` e `Tuner.tsx` per argomento | #233 | F13 | P2 | M | 5 | S-09 |
| S-68 Una sola via di riproduzione nel motore | #234 | F13 | P2 | M | 5 | S-16 |
| S-69 Caricamento differito delle pagine pesanti | #235 | F14 | P2 | M | 5 | — |
| S-70 Lacune di E2E e CI | #236 | F14 | P2 | M | 5 | — |
| S-71 Header di modulo e decisioni documentate | #237 | F14 | P2 | M | 5 | S-15, S-67, S-64 |
| S-72 Foglio degli intervalli personalizzati: stato bloccato leggibile | #238 | F14 | P2 | S | 5 | — |
| S-73 Statistiche per direzione e grafico scorrevole al tocco | #239 | F14 | P2 | M | 5 | — |
| S-74 Annunci di stato del canto in una live region persistente | #240 | F14 | P2 | S | 5 | — |
| S-75 Registro e timbro degli intervalli | #241 | F14 | P2 | M | 5 | — |
| S-76 Documentare il temperamento equabile | #242 | F14 | P2 | S | 5 | — |
| S-77 Rivalutare le duplicazioni con Gradi | #243 | F14 | P2 | M | 5 | — |
| S-78 Una modale non si chiude toccando il suo padding | #244 | F14 | P2 | S | 5 | — |
| S-79 Verificare lo scroll verticale della home | #245 | F14 | P2 | S | 5 | — |

## Fase 0

### S-01 Una versione più recente dei dati non viene sovrascritta (#167)
**F1 · P1 · S · voci: ENG-01 · dipende da: nessuna**

Come utente che torna a una versione precedente dell'app, voglio che i dati salvati da una versione più recente restino intatti, per non perdere i progressi.

- Dato che ognuna delle tre chiavi (`settings`, `stats`, `adaptive`) contiene `version` futura, quando l'app viene aperta e usata (navigazione tra le pagine, un esercizio), allora il valore della chiave resta identico a prima.
- Dato un avvio senza modifiche, allora nessuna delle tre chiavi viene scritta.
- Dato che l'utente cambia una impostazione, allora viene scritta solo la chiave modificata.
- Dato un fallimento di salvataggio, allora `SaveNotice` compare come oggi.

*Test:* Componente (storage con `version: 99`, `renderApp()` e navigazione); unit su `usePersistentState`/`versionedStore` per la baseline.

*Nota:* Stessa baseline di `useFunctionalStore.ts:62-69` ("nothing is written until the data changes").

### S-02 Esercizio di ascolto utilizzabile in landscape corto (#168)
**F2 · P0 · M · voci: UX-01, issue #146 · dipende da: nessuna**

Come utente con il telefono in orizzontale, voglio vedere tutte le risposte, Riascolta e Salta/Avanti senza scorrere, per rispondere come in verticale.

- Dato un viewport 844×390 o 667×375, con livello 1 e con il livello più ampio, prima e dopo la risposta, anche con il banner di suggerimento, quando apro l'esercizio, allora ogni risposta, Riascolta e Salta/Avanti hanno il bounding box dentro il viewport senza scroll del documento.
- Dato lo stesso viewport, allora ogni risposta è alta almeno 44 px e il pulsante principale non è coperto da barre sticky (bug #146).
- Dato un livello con 13 risposte in landscape, allora la griglia passa a 4 colonne.
- Dato un viewport verticale, allora il layout non cambia.

*Test:* E2E `@landscape` (844×390 e 667×375), componente per la classe `short-landscape`; `--repeat-each=3` su tutti i progetti.

*Nota:* Schema di Gradi: due colonne `minmax(0,5fr) | minmax(20.75rem,7fr)`, domanda compatta a sinistra, risposte a destra, nessun gradiente sticky se non si scorre. Chiude #146.

### S-03 Esercizio di canto senza scroll in landscape corto (#169)
**F2 · P1 · M · voci: UX-09 · dipende da: nessuna**

Come cantante con il telefono in orizzontale, voglio avere tutti i controlli visibili, per registrare senza scorrere.

- Dato un viewport 844×390 o 667×375, prima, durante e dopo una registrazione, allora `documentElement.scrollHeight <= innerHeight`.
- Dato il risultato del tentativo, allora Riprova, Avanti e Confronta sono dentro il viewport.
- Dato un viewport verticale, allora il layout non cambia.

*Test:* E2E `@landscape` (844×390 e 667×375, con `voice` fixture); componente.

*Nota:* Oggi `scrollHeight` 420 a 844×390. Barra di registrazione non sticky, in fondo alla colonna destra.

### S-04 Il focus segue ogni nuovo round (ascolto e canto) (#170)
**F3 · P1 · S · voci: UX-03 · dipende da: nessuna**

Come utente da tastiera o screen reader, voglio che il focus vada sul pulsante di riproduzione a ogni nuovo round, per non saltare domande per errore.

- Dato l'ascolto con autoPlay acceso o spento, quando premo Start, Avanti o "Passa al livello N", allora il focus è sul pulsante Riproduci/Riascolta.
- Dato un secondo Invio dopo Avanti, allora non salta la domanda appena iniziata.
- Dato il canto, allora il focus va sul pulsante della nota di partenza a ogni round.

*Test:* Componente (focus dopo Start, Avanti, offerta di livello; autoPlay on/off); E2E per il canto.

*Nota:* Oggi il focus è su `body` dopo Start e su "Salta" dopo Avanti (`Exercise.tsx:204-206, 307-324`).

### S-05 Il focus segue Start e Stop nell'Accordatore (#171)
**F3 · P1 · S · voci: UX-15 · dipende da: nessuna**

Come utente da tastiera o screen reader, voglio che il focus resti sul controllo del microfono, per fermarlo senza ripartire dall'inizio della pagina.

- Dato il microfono spento, quando premo Invio su "Turn on", allora il focus è su "Stop".
- Dato il microfono acceso, quando premo Stop, allora il focus torna su "Turn on".

*Test:* Componente con il `mic` finto.

*Nota:* `Tuner.tsx:261-283, 340-350`: il pulsante viene smontato e il focus finisce su `body`.

### S-06 Il tentativo di canto si chiude dopo 2 s di nota stabile e l'anello lo mostra (#172)
**F15 · P1 · M · voci: Feedback utente, decisione D-G (#166) · dipende da: nessuna**

Come cantante, voglio che l'anello di tenuta mi dica quanto manca alla fine del tentativo, per sapere per quanto tenere la nota.

- Dato una nota stabile (almeno `MIN_NOTE_MS`), quando passa `HIT_HOLD_MS` (2000 ms), allora il tentativo si chiude, centrata o no, e compare il risultato.
- Dato lo stesso tentativo, allora l'anello (`HoldRing`, neutro rispetto all'intonazione) si riempie esattamente in `HIT_HOLD_MS` e arriva al 100% nel momento in cui il tentativo si chiude.
- Dato un silenzio di `END_SILENCE_MS` (900 ms) dopo una nota, allora il tentativo si chiude come oggi.
- Dato una nota più breve di `MIN_NOTE_MS`, allora non conta come nota.
- L'anello non rivela se la nota è centrata (non è un suggerimento).
- Il cambio vale anche per Gradi Sing (componenti e costanti neutri condivisi).
- CLAUDE.md e gli header di `attempt.ts` e `HoldRing` sono aggiornati.

*Test:* Unit (`attempt.ts`: `attemptIsOver`, `noteProgress`); componente (`App.sing`, `App.degrees.sing`); E2E `singing` con la fixture `voice`; `--repeat-each=3`.

*Nota:* Rinominare `HIT_HOLD_MS` se non descrive più solo il centro. Importare le costanti nei test, non copiare i numeri.

### S-07 Nomi di nota letti senza i glifi ♯/♭ (#173)
**F8 · P1 · M · voci: UX-16 · dipende da: nessuna**

Come utente di screen reader, voglio sentire "do diesis" invece del simbolo, per capire la nota.

- Dato un nome di nota con alterazione, allora esiste `spokenNoteName(midi, language)` che restituisce un nome senza ♯/♭ nelle sei lingue (es. "C sharp 4", "Do diesis 4"; forma tedesca da concordare con il revisore della lingua).
- Dato l'Accordatore, il Piano (88 tasti), la striscia dei tasti del canto e l'estensione dell'onboarding, allora annunci e `aria-label` usano il nome parlato; il testo visibile non cambia.
- `translations.test.ts` verifica chiavi e segnaposto; test unit su ogni classe di altezza alterata in ogni lingua.

*Test:* Unit (nomi parlati, 6 lingue); componente (Tuner, Piano, KeyStrip, Onboarding).

*Nota:* Parità con `useSpokenDegree` di Gradi.

### S-08 Onboarding: riavvio del microfono nel controllo dell'estensione (#174)
**F9 · P1 · S · voci: ENG-14 · dipende da: nessuna**

Come nuovo utente, voglio poter riprovare il microfono, per non restare bloccato nella misura.

- Dato il controllo dell'estensione con microfono non in ascolto e nessuna nota catturata, allora compare un pulsante di avvio che chiama `mic.start()` (gesto utente) e il focus è gestito.
- Dato il microfono fermato dal background, allora il pulsante compare dopo il ritorno in primo piano.
- Dato il permesso negato, allora il pulsante e il messaggio permettono di tornare al passo Voce o saltare.

*Test:* Componente (stato `idle` dopo `sendToBackground`); E2E per il caso in background.

### S-09 Test di componente dell'Accordatore (#175)
**F10 · P1 · S · voci: ENG-08 · dipende da: nessuna**

Come sviluppatore, voglio i comportamenti dell'Accordatore coperti dai test, per modificarlo senza regressioni.

- Dato l'orologio esplicito del `mic` (`mic.hold`, `mic.advance`, `FRAME_MS`), allora esistono casi per gli stati flat/sharp/stale, `TUNER_HOLD_MS`, gli annunci limitati da `ANNOUNCE_MS`, l'effetto della tolleranza e la pulizia al cambio lingua.
- I test non usano `setTimeout` finti né `data-testid`.
- Passano alla prima esecuzione in CI.

*Test:* Componente (`Tuner.test.tsx`).

### S-10 Tasti del computer per posizione fisica (#176)
**F12 · P1 · S · voci: ENG-17 · dipende da: nessuna**

Come utente desktop con tastiera AZERTY, QWERTZ o Dvorak, voglio che la tastiera del Piano sia contigua, per suonare in modo naturale.

- Dato `logic/piano.ts`, allora esiste `computerKeyOffset(code)` basata su `e.code` (`KeyA`, `KeyW`, …) al posto di `e.key`.
- Dato una tastiera diversa da QWERTY, allora i tasti fisici corrispondono alla stessa riga di note.
- `piano.spec.ts` è aggiornato in modo coerente.

*Test:* Unit (funzione pura); E2E `piano`.

### S-11 Il replay del Piano si ferma lasciando la pagina (#177)
**F12 · P1 · S · voci: ENG-18 · dipende da: nessuna**

Come utente, voglio che il suono si fermi quando cambio pagina.

- Dato un replay in corso, quando la pagina Piano esce dalla vista (o si smonta), allora viene chiamato `stopAll` e il suono si ferma.
- Dato il background, allora si ferma come oggi.

*Test:* Componente (motore finto che registra `stopAll`).

## Fase 1

### S-12 Microfono: contesto sospeso o interrotto dopo l'avvio (#178)
**F9 · P1 · M · voci: ENG-07 · dipende da: nessuna**

Come utente iPhone, voglio che l'Accordatore mi dica se il microfono si è fermato (chiamata, Siri), per ripartire.

- Dato un `AudioContext` che passa a `suspended` o `interrupted` dopo il consenso, allora `useMicPitch` tenta `resume()` una volta e poi passa a `error` (messaggio `sing.micError`) o a `idle`, con ripartenza dal pulsante.
- Dato un contesto che riprende, allora l'ascolto continua senza messaggi.
- Nessuna chiamata a `resume()` fuori da un gesto dove il browser lo vieta.

*Test:* Unit con `FakeAudioContext` (estende `useMicPitch.test.tsx`); checklist manuale su iPhone nel testo della PR (non verificabile qui).

### S-13 `isMicSupported()` valutato una sola volta, dall'hook (#179)
**F9 · P2 · S · voci: ENG-10 · dipende da: nessuna**

Come sviluppatore, voglio una sola fonte per il supporto del microfono, per test affidabili.

- Dato Tuner e Onboarding, allora nessuna costante di modulo chiama `isMicSupported()`: si usa `mic.status === 'unsupported'`.
- `unsupported.spec.ts` e i test componente restano verdi.

*Test:* Componente; E2E `unsupported`.

### S-14 «Salta» durante la richiesta di permesso del microfono (#180)
**F9 · P1 · S · voci: Issue #118 · dipende da: nessuna**

Come cantante, voglio che Salta durante la richiesta del permesso non rompa il round successivo.

- Dato un tocco su Registra in attesa del permesso e poi su Salta (o Home), quando il permesso arriva, allora la nota di partenza del round successivo non viene interrotta e l'attempt non punta a un round inesistente.
- Dato il permesso negato, allora lo stato resta coerente.

*Test:* Componente con `mic` finto; regressione per #118.

*Nota:* `useSingAttempt.toggle()` usa il `round` catturato prima dell'`await mic.start()`.

### S-15 Hook `useIntervalTraining` estratto da `App.tsx` (#181)
**F13 · P1 · L · voci: ENG-02 · dipende da: S-01**

Come sviluppatore, voglio i flussi di Intervalli in un hook testabile, per modificarli senza toccare `App.tsx`.

- Dato `src/app/useIntervalTraining.ts`, allora compone `usePlayback`, `useSingRound`, `useLevelSuggestion`, `useMicFrames`, `roundReducer`, i totali di sessione e `recentItems`.
- Dato `App.tsx`, allora resta ponte con Gradi e layout, sotto circa 250 righe.
- Dati i test `App.listening/sing/session`, allora cambiano solo gli import.
- Dato l'hook, allora ha test per Start con autoPlay spento, cambio di pool a metà round e risposta registrata una sola volta (`Rng` e storage iniettati).

*Test:* Componente (invariati) + test dell'hook.

### S-16 `FakeAudioContext` e test unit del motore audio (#182)
**F13 · P1 · M · voci: ENG-21 · dipende da: nessuna**

Come sviluppatore, voglio il motore audio coperto da test, per toccarlo senza provarlo solo a orecchio.

- Dato `src/test/`, allora un `FakeAudioContext` registra nodi e chiamate `start/stop/set*AtTime`.
- Dato `audio/engine.ts`, allora i test coprono l'ordine di `stopAll` e riproduzione successiva, `visibilitychange`, nessun nodo orfano dopo `onended`, rilascio minimo di una nota tenuta, budget di parziali.
- Dato CLAUDE.md, allora la tabella dei test ammette il finto solo per il motore (decisione D-C).
- Nessuna modifica a `engine.ts` nella stessa PR.

*Test:* Unit con finto.

### S-17 Politica di interruzione della riproduzione (#183)
**F9 · P1 · M · voci: ENG-22 · dipende da: S-12, S-16**

Come utente, voglio che il suono riparta bene dopo un'interruzione, per non sentire note in ritardo.

- Dato un contesto di riproduzione interrotto, allora un solo punto (`audio/context.ts`) osserva `statechange`, tenta `resume()` al primo gesto e segnala `audioError` solo se la riproduzione fallisce.
- Dato `startHeldNote` dopo un'interruzione, allora la prima nota del Piano parte in modo coerente (attende il contesto).
- La politica del microfono e quella del motore coincidono.

*Test:* Unit con `FakeAudioContext`; checklist manuale iPhone (playback e microfono, standalone, `interrupted`).

### S-18 Confini di import imposti da ESLint sul lato Intervalli (#184)
**F13 · P2 · S · voci: ENG-06 · dipende da: nessuna**

Come sviluppatore, voglio che i confini scritti in CLAUDE.md siano imposti, per non violarli per distrazione.

- Dato `eslint.config.js`, allora `no-restricted-imports` vieta a `src/{logic,audio,app}/**` di importare da `components/` e a `logic/**` da `audio/` e `app/`.
- Dato `SingFeedback.tsx`, allora i componenti neutri passano in `components/shared/` e `playOptions` in `logic/settings.ts`.
- Una violazione di prova fallisce in locale; `npm run lint` resta pulito.

*Test:* Lint.

### S-19 `useFrameHandler` aggiornato in un layout effect (#185)
**F13 · P2 · S · voci: Issue #120 · dipende da: nessuna**

Come sviluppatore, voglio che un frame del microfono non raggiunga mai un gestore vecchio.

- Dato `useFrameHandler`, allora il gestore più recente si aggiorna in `useLayoutEffect`.
- Dato un aggiornamento non discreto (timer, stato da frame), allora nessun frame usa il `round` precedente.

*Test:* Unit/componente (regressione per #120).

## Fase 2

### S-20 Altezza del feedback stabile prima e dopo la risposta (#186)
**F2 · P1 · S · voci: UX-02 · dipende da: S-02**

Come utente, voglio che le risposte non saltino quando compare il feedback, per non sbagliare il tocco successivo.

- Dato l'esercizio di ascolto, quando misuro l'altezza della regione `aria-live` del feedback prima della risposta, dopo una risposta giusta e dopo una sbagliata, allora è identica (tolleranza 0 px) a 390×844 e a 320×568, in en e de.
- Dato un errore con riga "Hai scelto…" e nome che va a capo, allora l'altezza riservata lo contiene senza spostare la griglia delle risposte.

*Test:* E2E `@layout` (en, de; 320 e 390 px); componente sull'altezza minima.

*Nota:* Oggi 60 px prima, 62–68 dopo giusto, 90 dopo errore (`Exercise.tsx:295-303`).

### S-21 Frasi del feedback come in Gradi (#187)
**F2 · P2 · S · voci: UX-06 · dipende da: S-20**

Come utente di screen reader, voglio che il feedback sia letto come due frasi complete, per capire cosa era giusto e cosa ho scelto.

- Dato un errore, quando la live region annuncia il feedback, allora legge due frasi che terminano con il punto in tutte e sei le lingue (es. "Era una terza maggiore, discendente." / "Hai scelto un'ottava.").
- Dato un testo in de o fr a 320 px, allora non va a capo in modo imprevisto.
- `translations.test.ts` resta verde (chiavi e segnaposto).

*Test:* Unit (dizionari), componente (testo della live region), E2E `@layout` a 320 px.

*Nota:* `exercise.was` / `exercise.chosen` oggi senza punto finale e con la direzione tra parentesi.

### S-22 Confronto sonoro dopo la risposta (ascolto) (#188)
**F4 · P1 · M · voci: MUS-04, UX-04 · dipende da: S-15**

Come utente che ha sbagliato, voglio riascoltare l'intervallo giusto e quello scelto, per sentire la differenza.

- Dato un esercizio dopo la risposta, allora i pulsanti restano abilitati in `text-muted` senza opacità, e il gruppo si chiama "Ascolta gli intervalli".
- Dato un tocco su un pulsante, allora suona quell'intervallo con la nota di partenza e la direzione della domanda, senza cambiare statistiche né punteggi adattivi.
- Dato un errore con autoPlay acceso, allora suona l'intervallo giusto; quello scelto solo a richiesta.
- Dato un nuovo round, Home o il background, allora la riproduzione si ferma come ogni playback.
- Il focus resta su Avanti.
- Il contrasto del testo `muted` su `surface` è ≥ 4.5:1.

*Test:* Componente (`engine.playInterval` con la stessa nota, nessuna scrittura in stats/adaptive); E2E con il motore audio reale e nessuna violazione CSP.

*Nota:* Analogo a `playCompare` di `useFunctionalPlayback` (D8).

### S-23 Scorciatoie da tastiera nell'esercizio (#189)
**F3 · P2 · M · voci: UX-05 · dipende da: S-04, S-22**

Come utente da tastiera, voglio rispondere con i tasti, per allenarmi più in fretta.

- Dato il focus dentro l'esercizio di ascolto, quando premo `1`–`9` o `0`, allora risponde la risposta nella posizione mostrata (le altre si raggiungono con Tab); `R` riascolta.
- Dato un tasto con Ctrl/Meta/Alt, un campo di testo o un dialogo aperto, allora nessuna scorciatoia scatta.
- Dato il canto, `R` registra/ferma e `N` va avanti.
- Nessun testo di istruzioni compare nell'interfaccia.

*Test:* Componente (come `degrees-shortcuts`): ogni esclusione e dopo la risposta; modulo neutro in `src/logic/` (non si importa da `src/functional`, D18).

### S-24 Striscia di tasti che si accende durante la riproduzione (#190)
**F4 · P2 · M · voci: UX-07 · dipende da: S-22, S-02**

Come utente, voglio vedere le note dell'intervallo sulla tastiera mentre suonano, per collegare nome, suono e posizione.

- Dato un intervallo dopo la risposta, allora una striscia mostra la nota di partenza (contorno) e quella di arrivo (`accent-key`) che si accendono in sequenza solo mentre suonano.
- Dato `prefers-reduced-motion`, allora cambia solo il colore.
- Dato un viewport landscape corto, allora la striscia si omette sotto una soglia d'altezza.
- Nessun `success`/`danger` sulla striscia.

*Test:* Componente (accensione solo con `playing`); `KeyStrip` spostato in un modulo neutro.

### S-25 "Riprova" nel canto con icona e etichetta propria (#191)
**F4 · P1 · S · voci: UX-10 · dipende da: S-03**

Come cantante, voglio distinguere Riprova da Registra, per ripetere senza esitare.

- Dato il risultato di un tentativo, allora il pulsante di nuovo tentativo ha un'icona diversa da quella di registrazione e un'etichetta visibile di una o due parole, nome accessibile `sing.retry`, almeno 44 px.
- Dato 320 px in en e de, allora l'etichetta non è troncata.

*Test:* Componente; screenshot/E2E `@layout` a 320 px.

### S-26 Salvare la risposta data e la matrice delle confusioni (#192)
**F5 · P1 · M · voci: MUS-05 · dipende da: S-15**

Come utente che si allena, voglio che l'app ricordi cosa scambio con cosa, per ripassare proprio quelle coppie.

- Dato un errore in ascolto, allora vengono registrati l'intervallo chiesto e quello scelto (nel formato dati versionato, senza migrazione: D-F).
- Dato un intervallo confuso, allora la memoria è simmetrica con media mobile (come `confusion` di Gradi) e decade con l'emivita.
- Dato il reset delle statistiche, allora la memoria viene azzerata come gli altri dati.
- Dato un dato salvato non riconosciuto, allora i guard `is*` lo scartano senza far crashare l'app.

*Test:* Unit (`adaptive.ts`, `session.ts`, `storage.ts`).

### S-27 Riproposta ravvicinata delle coppie confuse (#193)
**F5 · P1 · M · voci: MUS-05 · dipende da: S-26**

Come utente che ha sbagliato, voglio rivedere subito l'intervallo scambiato, per consolidare la distinzione.

- Dato un errore, allora l'intervallo chiesto e quello scelto tornano entro pochi round, rispettando `MAX_SHARE` e `MAX_REPEATS`.
- Dato un pool diverso o un livello cambiato, allora la programmazione ravvicinata si azzera.
- Gli item non cambiano mai l'insieme di intervalli del livello, solo la frequenza.

*Test:* Unit con `Rng` iniettato (`seededRng`); componente.

### S-28 "Confuso con" nelle statistiche (#194)
**F5 · P2 · S · voci: MUS-05 · dipende da: S-26**

Come utente, voglio vedere con quale intervallo scambio più spesso ciascuno, per sapere cosa studiare.

- Dato almeno un errore registrato, allora la scheda dell'intervallo mostra "confuso con" l'intervallo più frequente.
- Dato nessun errore, allora la riga non compare.
- Il tono è neutro: nessun `danger`, nessun `secondary` per segnalare debolezze.

*Test:* Componente (Stats); unit sui totali.

### S-29 Padronanza su finestra di risposte, senza minimo di giorni (#195)
**F5 · P1 · M · voci: MUS-06 · dipende da: S-26**

Come utente che migliora, voglio che il livello successivo mi venga offerto in base alle mie risposte recenti, non al calendario.

- Dato un livello, allora la padronanza usa le ultime N risposte per intervallo (N e soglia fissati in refinement, riferimento Gradi 7/8) e nessun minimo di giorni.
- Dato un pool con più direzioni, allora la soglia per direzione vale solo con N adeguata.
- Dato un cambio di livello, allora conta solo il tratto corrente (come "stint" di Gradi).
- L'offerta compare solo a round concluso e "Resta qui" la nasconde fino al ricaricamento.

*Test:* Unit (`mastery.ts`, `levelUpFor`); componente (offerta di livello).

### S-30 Offerta del livello inferiore su finestra (#196)
**F5 · P1 · S · voci: MUS-07 · dipende da: nessuna**

Come utente in difficoltà, voglio che l'app mi proponga un livello più facile solo se sbaglio davvero molto, per non essere frenato da una serie sfortunata.

- Dato un livello, allora la proposta compare con almeno 5 errori sugli ultimi 8 (proporzionata al numero di pulsanti, da fissare in refinement) e non con 3 errori di fila.
- Dato il livello 1, allora non viene mai offerta.
- Dato un'offerta di livello superiore, allora quella inferiore ha la precedenza e non compaiono insieme.
- Il testo resta gentile e rifiutabile.

*Test:* Unit (`session.ts`); componente (`useLevelSuggestion`).

*Nota:* Oggi `ERROR_THRESHOLD = 3` (`session.ts:47`).

### S-31 Test dei hook `app/*` e di `logic/points.ts` (#197)
**F13 · P2 · M · voci: ENG-03 · dipende da: S-15**

Come sviluppatore, voglio i casi limite dei hook verificati direttamente.

- Dato `points.test.ts`, allora esiste e copre i punteggi usati anche da Gradi.
- Dati `usePlayback` (token e timer), `useSingRound.leave` (round lasciato dopo tentativi = 0 punti) e `useLevelSuggestion` (rifiuti), allora hanno test con `renderHook` nel rispetto delle regole di CLAUDE.md.

*Test:* Unit + test di hook.

## Fase 3

### S-32 Tendenza d'intonazione per intervallo nelle statistiche (#198)
**F5 · P2 · M · voci: MUS-16 · dipende da: S-26**

Come cantante, voglio sapere se tendo a calare o a crescere su certi intervalli, per correggermi.

- Dato un tentativo, allora l'errore in cent con segno viene salvato.
- Dato un intervallo con tentativi, allora la scheda mostra la media (calante/crescente) e la stabilità.
- Nessun `success`/`danger` sull'indicazione.

*Test:* Unit (stats); componente (Stats).

*Nota:* Prima ricontrollare `Stats.tsx`, non letto in profondità dall'audit.

### S-33 Otto livelli cumulativi di ascolto (#199)
**F6 · P0 · L · voci: MUS-01, MUS-02 · dipende da: S-29, S-30**

Come utente, voglio una progressione chiara per insiemi crescenti di intervalli, per salire un passo alla volta.

- Dato `logic/levels.ts`, allora esistono 8 livelli cumulativi con la tabella nel JSDoc (ipotesi nell'issue #156, da validare): L1 M3 P5 P8; L2 +m3 P4; L3 +M2 M6 m6; L4 +m2 m7 M7 TT (12); L5–L8 mantengono i 12 intervalli e cambiano un asse alla volta.
- Dato un livello salvato fuori dalla nuova scala, allora si porta al più alto esistente sotto di esso (come `playableLevel`); nessuna migrazione (D-F).
- `isLevelNumber`, `LEVEL_NUMBERS` e la scelta del livello in Start funzionano per 8 livelli; "Personalizzato" resta.
- CLAUDE.md (Practices and pools) e gli header dei moduli sono aggiornati.

*Test:* Unit per ogni livello (insieme, cumulatività, direzione); componente (Start, offerta di livello); E2E `listening`/`level-offer`.

*Nota:* Le sequenze sono ipotesi [E] del PM/musicologo: validarle con tester prima del merge.

### S-34 La direzione la decide il livello (ascolto) (#200)
**F6 · P0 · M · voci: MUS-01 · dipende da: S-33**

Come principiante, voglio cominciare con intervalli solo ascendenti, per non affrontare tre presentazioni insieme.

- Dato un livello numerato, allora la direzione è quella del livello (asc nei primi, poi desc, mista, armonica) e il chip della direzione è nascosto.
- Dato "Personalizzato", allora vale la direzione scelta dall'utente.
- Dato un utente nuovo, allora il livello 1 è solo ascendente (nessun `mixed` con armonico).
- `poolKey` cambia con il pool; la padronanza segue la nuova pool.

*Test:* Unit (`pool.ts`, `levels.ts`, `poolKey`); componente.

### S-35 Intervalli composti nel livello 8 (#201)
**F6 · P1 · M · voci: MUS-10 · dipende da: S-33**

Come corista, voglio riconoscere none e decime, per le armonie reali del repertorio.

- Dato il livello 8, allora includono M9, m10, M10 (elenco finale da fissare con il musicologo) nella pool.
- Dato `INTERVALS`/`IntervalId` esteso, allora statistiche, punteggi adattivi e i18n (nomi e abbreviazioni nelle sei lingue) coprono i nuovi intervalli.
- Dato un'estensione di registro, allora le note restano nei limiti di `logic/question.ts`.

*Test:* Unit (`intervals`, `question`, `stats`); `translations.test.ts`; componente.

### S-36 Il selettore di livello mostra gli intervalli (#202)
**F6 · P2 · S · voci: UX-13 · dipende da: S-33**

Come utente, voglio vedere quali intervalli aggiunge ogni livello, per scegliere con consapevolezza.

- Dato il foglio dei livelli, allora ogni opzione mostra le abbreviazioni degli intervalli quando sono al massimo 6 (come `levelDegreesHint` di Gradi) e il conteggio oltre.
- Dato 320 px in tutte le lingue, allora nessuna etichetta è troncata.

*Test:* Componente; E2E `@layout` (`languages.spec`).

### S-37 Etichetta dei semitoni solo ai primi livelli (#203)
**F6 · P2 · S · voci: MUS-11 · dipende da: S-33**

Come utente avanzato, voglio rispondere a orecchio e non contando i semitoni.

- Dato un livello alto, allora i pulsanti non mostrano più "N semitoni" (soglia di livello da fissare in refinement).
- Dato un livello iniziale, allora l'etichetta resta.

*Test:* Componente.

*Nota:* Beneficio incerto: valutare con i tester prima di implementare.

### S-38 Il canto verifica direzione e ottava dal livello di soglia (#204)
**F7 · P0 · L · voci: MUS-12 · dipende da: S-06**

Come cantante, voglio che l'esercizio misuri l'intervallo che mi viene chiesto, per non superarlo cantando un'altra nota.

- Dato un livello sotto la soglia (fissata in refinement), allora il giudizio resta per classe di altezza come oggi.
- Dato un livello da soglia in su, allora la distanza dalla nota di partenza si valuta senza piegare l'ottava; una nota della classe giusta ma in direzione o ottava sbagliata non dà il punteggio pieno.
- Dato un tentativo con classe giusta e direzione o ottava sbagliate, allora il feedback è neutro e incoraggiante ("giusta, ma in direzione opposta"), senza `danger`.
- Dato che la nota non è raggiungibile nell'ottava indicata, allora si accetta ±1 ottava dentro il range vocale.
- P8 non si supera più ricantando la nota di partenza.
- La guida live (`guidePosition`) e `points.ts` restano coerenti con il nuovo giudizio.

*Test:* Unit (`attempt.ts`, `points.ts`); componente (`SingResult`); E2E `singing` con `voice` fixture.

*Nota:* Decisione D-A. Validare con tester non allenati.

### S-39 Otto livelli di canto con la stessa struttura (#205)
**F6 · P1 · L · voci: MUS-13 · dipende da: S-33, S-38**

Come cantante, voglio livelli pensati per la voce (vicini prima, poi i salti), per avere obiettivi alla mia portata.

- Dato `logic/levels.ts`, allora il canto ha 8 livelli cumulativi con tabella nel JSDoc (ipotesi nell'issue #156: L1 M2 m3 M3; L2 +P4 P5; L3 +m2 m6 M6; L4 +m7 M7 TT e P8; L5 discendente; L6 entrambe; L7–L8 da definire con il musicologo).
- Dato un livello numerato, allora il livello decide la direzione e lo sblocco del discendente non dipende più da uno stato in memoria.
- Ascolto e canto mantengono progressioni separate.
- Un livello salvato fuori dalla scala si porta al più alto sotto di esso.

*Test:* Unit (pool di canto, direzioni); componente; E2E `singing`.

*Nota:* P8 resta solo dove l'ottava è verificata (storia di F7).

### S-40 Su un errore si nomina l'intervallo cantato (#206)
**F7 · P1 · M · voci: UX-08 · dipende da: nessuna**

Come cantante che ha sbagliato, voglio sapere quale intervallo ho cantato, per capire dove sono finito.

- Dato un risultato non centrato, allora una riga corta sotto il titolo dice l'intervallo cantato ("Hai cantato una terza minore"), calcolato tra la nota di partenza e la nota cantata piegata sull'ottava.
- Dato un intervallo non riconducibile a una classe esistente, allora nessuna riga.
- Dato un centro, allora la riga non compare.
- Tono incoraggiante, nessun `danger`, nome accessibile.

*Test:* Unit (funzione pura in `src/logic/`); componente.

*Nota:* Parità con `sungDegree` di Gradi.

### S-41 Tolleranza di canto progressiva (#207)
**F7 · P2 · S · voci: MUS-15 · dipende da: nessuna**

Come cantante, voglio un obiettivo di precisione che cresca con il mio livello.

- Dato un livello numerato, allora la tolleranza di default segue il livello (più ampia ai primi, 15–20 cent agli ultimi, valori da fissare in refinement).
- Dato che l'utente imposta la tolleranza a mano, allora vale la sua scelta.
- Il vibrato ampio non spezza una nota stabile (verifica su `SPLIT_CENTS`).

*Test:* Unit (`singing.ts`, `attempt.ts`); componente (Settings).

### S-42 Scale di passaggio coerenti con i dati (#208)
**F7 · P2 · S · voci: MUS-17 · dipende da: nessuna**

Come cantante, voglio un aiuto di scala coerente con il nome dell'intervallo.

- Dato `scale.ts`, allora il commento e i dati coincidono (m7 documentato come misolidio o corretto) e m6/m7 hanno una scelta di modo dichiarata.
- Dato m2, allora l'aiuto non è una scala di due note: approccio cromatico dal bordo, o nessuna scala dichiarata.

*Test:* Unit (`scale.test.ts`).

## Fase 4

### S-43 Preferenza ♯ / ♭ per i nomi delle note (#209)
**F8 · P2 · M · voci: MUS-22 · dipende da: S-07**

Come corista, voglio leggere "Si♭" e non "La♯", per allinearmi al repertorio.

- Dato Impostazioni, allora c'è una preferenza ♯/♭ (campo nuovo con default, `sanitizeSettings`).
- Dato la preferenza ♭, allora Accordatore, Piano e onboarding mostrano i nomi con i bemolli in tutte le lingue.
- Il nome parlato (storia `spoken_notes`) segue la preferenza.

*Test:* Unit (`noteName`, `sanitizeSettings`); componente; `translations.test.ts`.

*Nota:* Le lingue con tradizione dei bemolli vanno verificate con i revisori.

### S-44 Nome, stato e scia a riposo dell'Accordatore (#210)
**F8 · P2 · S · voci: UX-18 · dipende da: S-07**

Come utente, voglio che il pulsante dica cosa accende e che la scia a riposo non sembri un dato.

- Dato il pulsante dell'Accordatore, allora ha nome accessibile "Accendi il microfono" in sei lingue, con testo visibile invariato.
- Dato lo stato "stale", allora il testo ha contrasto ≥ 4.5:1.
- Dato `prefers-reduced-motion`, allora la scia di esempio è attenuata per distinguerla dai dati.

*Test:* Componente; E2E con `reducedMotion: 'reduce'`.

### S-45 Nota di riferimento e bordone nell'Accordatore (#211)
**F10 · P1 · M · voci: MUS-19, UX-17 · dipende da: S-17, S-05**

Come cantante, voglio sentire la nota da intonare mentre guardo la corsia, per cantare contro un riferimento.

- Dato l'Accordatore, allora un tocco sulla nota vicina (o sul readout) suona quella nota (`startHeldNote`) e la segna come bersaglio; un'opzione tiene il bordone.
- Dato lo strumento libero, allora nessun punteggio e nessun `success`/`danger`.
- Dato che il microfono può rilevare la nota emessa, allora si verifica con cuffie e altoparlante e si documenta il risultato.
- Il focus resta coerente (storia `focus_tuner`).

*Test:* Componente; E2E con motore reale; prova manuale su dispositivi reali.

### S-46 Soglia «in intonazione» propria dell'Accordatore (#212)
**F10 · P2 · S · voci: MUS-20 · dipende da: nessuna**

Come utente, voglio che l'Accordatore sia preciso senza cambiare il canto.

- Dato l'Accordatore, allora la soglia è indipendente (default ±10 cent) e cambiare la tolleranza del canto non la modifica.
- Dato `sanitizeSettings`, allora il campo nuovo ha un default e viene validato.

*Test:* Unit (`settings.ts`); componente.

### S-47 Diapason regolabile (#213)
**F10 · P2 · M · voci: MUS-21, ENG-13 · dipende da: nessuna**

Come corista o strumentista, voglio usare 442 Hz o 415 Hz, per accordare con il mio gruppo.

- Dato Impostazioni, allora A4 è regolabile tra 415 e 466 Hz a passi di 1 Hz (default 440) con campo nuovo e `sanitizeSettings`.
- Dato un A4 diverso, allora motore audio, Piano, Accordatore e giudizio del canto lo usano, passato come parametro e non come stato globale.
- Dato un cambio, allora i test di conversione verificano frequenza e MIDI.

*Test:* Unit (`midi`, `singing`); componente (Settings); E2E audio.

*Nota:* Opzionale: va confermata dal PO prima di implementare.

### S-48 Onboarding: nota catturata annunciata e nessuno stallo (#214)
**F11 · P1 · S · voci: UX-20, ENG-16 · dipende da: S-07, S-08**

Come utente di screen reader, voglio sapere che la mia nota è stata registrata, per proseguire.

- Dato il controllo dell'estensione, quando una nota viene catturata, allora una regione `aria-live="polite"` annuncia "Nota più bassa: C3" (nome parlato) con chiave i18n nelle sei lingue.
- Dato il permesso del microfono negato, allora compare un controllo etichettato che porta al passo Voce, oltre a Salta.

*Test:* Componente (testo della regione; stato `denied`); `translations.test.ts`.

### S-49 Salvare e usare la tessitura misurata (#215)
**F11 · P1 · M · voci: MUS-23 · dipende da: nessuna**

Come cantante, voglio che le note chieste stiano nella mia tessitura reale, per non cantare fuori portata.

- Dato un range misurato, allora `{low, high}` viene salvato (campo opzionale, `sanitizeSettings`) accanto alle voci.
- Dato un range misurato, allora il canto lo usa al posto del range nominale (`rangeForVoices`, `poolKey`).
- Dato Impostazioni, allora si può ripetere la misura.
- Dato "Salta", allora le voci già toccate non vengono scartate.

*Test:* Unit (`voices.ts`, `settings.ts`, `pool.ts`); componente (Onboarding, Settings).

### S-50 Partenze e bersagli nella zona comoda del range (#216)
**F7 · P1 · M · voci: MUS-14 · dipende da: S-49**

Come cantante, voglio note alla mia portata, per sbagliare solo per l'intonazione.

- Dato un livello numerato, allora le note di partenza e di arrivo restano a 2–3 semitoni dai bordi del range (o del range misurato, se presente).
- Dato "Personalizzato", allora il comportamento resta quello di oggi.
- `poolKey` riflette il margine.

*Test:* Unit (`question.ts`, `pool.ts`).

### S-51 Prova di collocazione facoltativa (ascolto e canto separati) (#217)
**F11 · P1 · L · voci: MUS-24 · dipende da: S-33, S-39**

Come nuovo utente, voglio partire dal livello giusto per l'orecchio e per la voce, per non annoiarmi né frustrarmi.

- Dato l'onboarding, allora una prova opzionale e saltabile propone 4–5 domande d'ascolto di difficoltà crescente e 2–3 note da intonare.
- Dato l'esito, allora assegna `level`, `singLevel` e tolleranza iniziale separati.
- Dato che la prova usa `generateQuestion` e `evaluateAttempt`, allora non scrive nelle statistiche dell'utente.
- Dato "Salta", allora resta l'autovalutazione di oggi.

*Test:* Unit (assegnazione dei livelli); componente; E2E `onboarding`.

### S-52 Validazione della misura di tessitura (#218)
**F11 · P2 · S · voci: MUS-26 · dipende da: S-49**

Come utente, voglio una misura affidabile, per non ricevere note sbagliate.

- Dato un'ampiezza minore di 7 semitoni, allora la misura viene segnalata e ripetuta.
- Dato note invertite o troppo vicine, allora l'app lo segnala e non le inverte in silenzio.
- Dato un salto d'ottava dubbio, allora si confronta con un secondo campione.

*Test:* Unit (`updateHold`, `voicesForRange`); componente.

### S-53 Range libero e altri tipi di voce (#219)
**F11 · P2 · M · voci: MUS-25 · dipende da: S-49**

Come utente non corale, voglio indicare la mia estensione senza scegliere tra S, A, T, B.

- Dato l'onboarding, allora è possibile scegliere gli estremi del range (eventualmente per primo) e dedurre la voce.
- Dato un nuovo tipo di voce (es. mezzo, baritono), allora `VOICES`, `isVoice` e le traduzioni sono aggiornati nelle sei lingue.

*Test:* Unit; componente; `translations.test.ts`.

### S-54 Etichette di ottava su ogni Do (#220)
**F12 · P1 · S · voci: UX-23, MUS-27 · dipende da: S-07**

Come utente, voglio sapere a quale ottava mi trovo sulla tastiera.

- Dato la tastiera, allora ogni Do ha un'etichetta nominale ("C3", "C4"…) nella lingua scelta, in `muted`, `aria-hidden` (il nome è già sul pulsante).
- Dato il Do centrale, allora si distingue con un bordo e non con `accent` (che altrove significa azione o bersaglio).
- Dato 390×844, allora in ogni posizione di scorrimento almeno un'etichetta è visibile, con contrasto ≥ 4.5:1 su bianco.

*Test:* Componente; E2E (posizioni di scorrimento).

### S-55 Comandi per cambiare ottava (#221)
**F12 · P1 · M · voci: UX-24 · dipende da: S-10, S-54**

Come utente, voglio spostarmi tra le ottave senza solo lo scorrimento a dito.

- Dato la tastiera, allora ci sono comandi compatti "ottava −/+" (o `Z`/`X`) che spostano la finestra visibile e il Do di riferimento dei tasti del computer.
- Dato un'azione, allora il Do 6 entra in vista da 390 px.
- Dato il gesto sul bordo della tastiera, allora non cambia pagina del pager (Chromium con touch; WebKit in CI).
- Nessun paragrafo di istruzioni.

*Test:* E2E `piano` (`@layout`, `@engines` per un caso senza microfono); componente.

### S-56 Tasti neri a misura di tocco (#222)
**F12 · P2 · S · voci: UX-25 · dipende da: S-54**

Come utente, voglio colpire i tasti neri senza sbagliare.

- Dato i tasti neri, allora il bounding box è almeno 32×44 px, oppure l'eccezione è documentata nel componente (decisione del PM in refinement).

*Test:* E2E (`@layout`).

### S-57 Lettura live e intervallo con un dito (#223)
**F12 · P2 · M · voci: UX-26 · dipende da: S-07**

Come utente con un dito, da tastiera o screen reader, voglio vedere l'intervallo tra due note suonate in sequenza.

- Dato la lettura, allora ha `aria-live="polite"` e annuncia una sola frase.
- Dato due tasti toccati entro un secondo, allora la lettura mostra "Do – Mi · Terza maggiore".
- Dato il rilascio, allora la lettura non mantiene in modo ambiguo l'ultima nota.

*Test:* Componente.

### S-58 Nome accessibile e semantica dei tasti del Piano (#224)
**F12 · P2 · S · voci: UX-27 · dipende da: nessuna**

Come utente di screen reader, voglio un solo "Piano keyboard" e tasti non annunciati come interruttori.

- Dato la pagina Piano, allora `getByRole('group', { name })` e la regione restituiscono un solo elemento.
- Dato un tasto, allora non è annunciato come interruttore (rimuovere `aria-pressed` o giustificarlo con un test su lettore).
- Verifica manuale con VoiceOver/NVDA.

*Test:* Componente (`Piano.test.tsx`).

### S-59 Nomi musicali degli intervalli composti (#225)
**F12 · P2 · S · voci: MUS-29 · dipende da: nessuna**

Come studente, voglio leggere "nona minore" invece di "+ 1 ott.", per usare i nomi corretti.

- Dato due tasti oltre l'ottava, allora il nome è quello musicale (nona, decima…) nelle sei lingue.
- Dato `intervalBetween`, allora i casi P1/P8 restano corretti.

*Test:* Unit (`logic/piano.ts`); `translations.test.ts`.

### S-60 Interruttore di sostegno (#226)
**F12 · P2 · M · voci: MUS-28 · dipende da: S-16**

Come principiante, voglio sentire due note in successione con un dito, per esplorare gli intervalli.

- Dato l'interruttore attivo, allora le note restano per alcuni secondi dopo il rilascio (durata e budget dei parziali in `engine.ts`).
- Dato lo strumento libero, allora nessun punteggio.

*Test:* Unit con `FakeAudioContext`; E2E.

*Nota:* Opzionale: confermare con il PO che rientri nello strumento libero.

## Fase 5

### S-61 Rivalutare emivita e aggregazione dell'adattività (#227)
**F5 · P2 · S · voci: MUS-08 · dipende da: S-26**

Come utente, voglio che gli errori sistematici non vengano dimenticati in pochi giorni.

- Dati i dati d'uso raccolti (almeno alcune settimane di tester), allora si decide se cambiare emivita o aggregare per intervallo, con la decisione scritta nell'issue.
- Se si cambia, i test di `adaptive.ts` sono aggiornati e i valori documentati nell'header del modulo.

*Test:* Unit se si modifica; altrimenti nessun codice.

### S-62 Segni e separatori tramite `format.ts` (#228)
**F8 · P2 · S · voci: ENG-12 · dipende da: nessuna**

Come utente di una lingua diversa dall'inglese, voglio numeri e segni formattati secondo la mia lingua.

- Dato l'Accordatore, allora lo scarto in cent usa `formatSignedCents(n, language)` con `Intl.NumberFormat` (`signDisplay: 'exceptZero'`), senza `+`, `−` o `±` nel componente.
- Dato il Piano, allora i separatori " – " e " · " non sono letterali nel codice.

*Test:* Unit (`format.test.ts`); componente.

### S-63 Canvas dell'Accordatore senza ridisegni a vuoto (#229)
**F10 · P2 · S · voci: ENG-11 · dipende da: nessuna**

Come utente su telefono, voglio meno consumo di batteria.

- Dato la traccia vuota o invariata, allora il canvas non viene ridisegnato a ogni frame.
- Dati i numeri di una build di prova su telefono (misura `performance.measure`, non committata), allora vengono allegati alla PR.
- Nessuna regressione in `tuner.spec.ts`.

*Test:* E2E `tuner`; misura manuale.

### S-64 Flusso dell'onboarding in un riduttore puro (#230)
**F11 · P2 · M · voci: ENG-15 · dipende da: S-08**

Come sviluppatore, voglio le regole dell'onboarding testabili senza DOM.

- Dato un riduttore `{ step, voices, measured, edge, notes }` in `app/` o `logic/`, allora `Onboarding.tsx` resta presentazione (sotto circa 250 righe).
- Dato il caso "nota alta sotto la nota bassa", allora ha un test sul flusso.
- `Onboarding.test.tsx` e `onboarding.spec.ts` restano invariati.

*Test:* Unit (riduttore); componente invariato.

### S-65 Tasti del Piano senza ridisegno completo (#231)
**F12 · P2 · S · voci: ENG-19 · dipende da: nessuna**

Come utente su telefono economico, voglio un Piano senza scatti.

- Dato un tocco, allora non ridisegna 88 tasti: componente `PianoKey` con `React.memo` e callback stabili.
- Il numero di render per pressione è documentato (profiler) prima e dopo.

*Test:* Componente; E2E `piano` invariati.

### S-66 Un solo descrittore di replay (#232)
**F12 · P2 · M · voci: ENG-20 · dipende da: S-11, S-15**

Come sviluppatore, voglio che il Piano non conosca il dominio Intervalli.

- Dato `Piano`, allora riceve un solo descrittore `{ label, icon, onReplay, onStop, keys? }` costruito da `App` per entrambi i domini.
- Dato `Piano.tsx`, allora non importa `logic/question` né `audio/engine` per il replay.
- `App.pianoChip.test.tsx` e `piano.spec.ts` restano invariati.

*Test:* Componente; E2E invariato.

### S-67 Separare `logic/tuner.ts` e `Tuner.tsx` per argomento (#233)
**F13 · P2 · M · voci: ENG-09 · dipende da: S-09**

Come sviluppatore, voglio moduli coesi.

- Dato `logic/tuner.ts`, allora annunci e tenuta della nota vivono in moduli propri (es. `logic/announce.ts`, `logic/hold.ts`), nel rispetto dell'elenco ammesso dal confine ESLint di Gradi.
- Dato `Tuner.tsx`, allora il canvas e il percorso fantasma sono in un modulo del componente e il file è sotto circa 250 righe.
- I test cambiano solo negli import.

*Test:* Unit e componente invariati.

### S-68 Una sola via di riproduzione nel motore (#234)
**F13 · P2 · M · voci: ENG-23, ENG-05 · dipende da: S-16**

Come utente con auricolari Bluetooth, voglio che l'indicatore di riproduzione finisca con il suono.

- Dato `engine.ts`, allora intervallo e sequenza sono espressi come note di `playSchedule`, con ritorno `{ total, startsInMs }`.
- Dato `usePlayback`, allora somma `startsInMs` alla fine di `playing`.
- Il suono resta invariato: verifica d'ascolto documentata, `listening.spec` e `singing.spec` verdi.

*Test:* Unit con il finto; E2E; componente con `startsInMs`.

### S-69 Caricamento differito delle pagine pesanti (#235)
**F14 · P2 · M · voci: ENG-24 · dipende da: nessuna**

Come utente su rete lenta, voglio un avvio più rapido.

- Dato `React.lazy` per Stats, Settings, Onboarding, Piano, Tuner e Gradi, allora il chunk iniziale è inferiore di almeno il 25% (misura prima/dopo, partenza 495 kB, 147,6 kB gzip).
- Dato il precache PWA, allora l'app resta offline e la CSP è invariata.
- `pwa.spec.ts` e `navigation.spec.ts` verdi; nessun flash di contenuto, focus invariato.

*Test:* E2E `pwa`, `navigation`; misura bundle.

*Nota:* Vincolo di efficienza del PO: se il bundle cresce nelle fasi precedenti, questa storia sale di priorità.

### S-70 Lacune di E2E e CI (#236)
**F14 · P2 · M · voci: ENG-25 · dipende da: nessuna**

Come team, voglio una CI che copra le sezioni ancora scoperte.

- Dato il Piano, allora un caso senza microfono è `@engines`.
- Dato Accordatore e Onboarding, allora esiste un test `@layout` (riga voce, passo estensione).
- Dato la CI, allora esegue `npm audit --omit=dev` e un controllo di dimensione del bundle (axe solo dopo conferma sulla nuova dipendenza).
- I test nuovi passano con `--repeat-each=3` sui progetti taggati.

*Test:* E2E; workflow CI.

### S-71 Header di modulo e decisioni documentate (#237)
**F14 · P2 · M · voci: ENG-26 · dipende da: S-15, S-67, S-64**

Come sviluppatore, voglio che i moduli di Intervalli siano documentati come quelli di Gradi.

- Dati i 26 moduli senza header, allora ognuno ha un JSDoc di testa con costanti, forma dei dati e regole.
- Dato un documento breve in `docs/`, allora fissa le decisioni di Accordatore, Piano e Onboarding dopo l'epica.
- CLAUDE.md e i JSDoc non si contraddicono.

*Test:* Nessun test; controllo a mano.

### S-72 Foglio degli intervalli personalizzati: stato bloccato leggibile (#238)
**F14 · P2 · S · voci: UX-12 · dipende da: nessuna**

Come utente, voglio capire perché non posso togliere altri intervalli.

- Dato il minimo di `MIN_CUSTOM_INTERVALS` intervalli, allora le caselle selezionate usano `aria-disabled`, restano raggiungibili con Tab e hanno un aspetto distinto (contrasto del bordo ≥ 3:1), senza testo didattico.
- Dato un toggle, allora non cambia lo stato e il titolo riporta il conteggio.

*Test:* Componente.

### S-73 Statistiche per direzione e grafico scorrevole al tocco (#239)
**F14 · P2 · M · voci: UX-14 · dipende da: nessuna**

Come utente, voglio sapere se sbaglio in salita o in discesa.

- Dato il grafico dei 30 giorni, allora usa `touch-action: pan-y` e un trascinamento che parte lì scorre il foglio (E2E).
- Dato la scheda "Per intervallo", allora mostra per direzione (decisione di forma in refinement).
- Test unit sui totali per direzione.

*Test:* Unit (`stats`); componente; E2E.

### S-74 Annunci di stato del canto in una live region persistente (#240)
**F14 · P2 · S · voci: UX-11 · dipende da: nessuna**

Come utente di screen reader, voglio sentire gli stati del microfono nel canto.

- Dato il canto, allora un contenitore `aria-live="polite"` sempre montato dal primo render annuncia i messaggi del microfono e "non ti sento".
- Dato `GuideLane`, allora l'opacità si applica al disegno e non al nome.
- Verifica manuale con VoiceOver/TalkBack.

*Test:* Componente.

### S-75 Registro e timbro degli intervalli (#241)
**F14 · P2 · M · voci: MUS-09 · dipende da: nessuna**

Come utente su altoparlante di telefono, voglio intervalli udibili e vari.

- Dato un intervallo con il timbro `sine` sotto circa G3, allora suona con `triangle` (regola D15).
- Dato un intervallo armonico, allora la nota più bassa non scende sotto la soglia fissata in refinement (ascolto su telefono).
- Dato un timbro "Misto" opzionale, allora ruota i timbri.

*Test:* Unit (`question.ts`); E2E audio; ascolto documentato.

### S-76 Documentare il temperamento equabile (#242)
**F14 · P2 · S · voci: MUS-30 · dipende da: nessuna**

Come utente, voglio sapere su quale temperamento si basa l'app.

- Dato la documentazione (non l'interfaccia, per la regola «niente didascalie»), allora README e header di `midi.ts` dichiarano che tutto è in temperamento equabile.

*Test:* Nessuno.

### S-77 Rivalutare le duplicazioni con Gradi (#243)
**F14 · P2 · M · voci: ENG-04 · dipende da: nessuna**

Come team, voglio decidere con dati se unificare `Rng` e costanti adattive.

- Dopo la Fase 3, allora la decisione (estrarre un modulo neutro o fissare le costanti con un test) è scritta nell'issue.
- Se si estrae, nessuna copia di `Rng` o costanti e i test passano senza cambiare i valori.

*Test:* Unit.

### S-78 Una modale non si chiude toccando il suo padding (#244)
**F14 · P2 · S · voci: Issue #119 · dipende da: nessuna**

Come utente, voglio che un tocco nello spazio tra titolo e pulsanti non annulli un'azione.

- Dato un `Modal` (ConfirmDialog, OptionSheet, IntervalSheet), quando tocco il padding del dialogo, allora non si chiude; solo un tocco sullo sfondo lo chiude.
- Dato il padding sicuro di iPhone, allora vale lo stesso.

*Test:* Componente (regressione per #119).

### S-79 Verificare lo scroll verticale della home (#245)
**F14 · P2 · S · voci: Issue #10 · dipende da: nessuna**

Come utente, voglio che la home non scorra in verticale.

- Dato un controllo con Playwright sulle pagine della home, allora si stabilisce se #10 è ancora riproducibile.
- Se sì, allora si corregge con un E2E di regressione; se no, si chiude #10.

*Test:* E2E.
