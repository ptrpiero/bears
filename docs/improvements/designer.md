# Audit UX/UI/accessibilità: Intervalli, Accordatore, Onboarding, Piano

Autore: UX/UI designer, sessione di revisione guidata dal PM. Solo lettura su `src/`. Metro di paragone: la sezione Gradi (`src/functional/components/*`, `docs/functional/designer.md`, mockup e screenshot in `docs/functional/`). Regole di progetto: `CLAUDE.md`, "Layout and UI rules".

## 0. Metodo e limiti

- Letti: `docs/functional/designer.md`, i componenti elencati nel mandato più `AnswerButtons`, `RecordBar`, `statsParts`, `PracticeChoice`, `StartButton`, `chips`, e per il confronto `DegreeMap`, `FunctionalStats` e le classi `short-landscape` di `FunctionalExercise`. Non letti per intero: `FunctionalExercise.tsx`, `FunctionalSingExercise.tsx`, `CustomDegreesSheet.tsx`, `HomePager.tsx`, `Modal.tsx`, `OptionSheet.tsx`. Dove li cito per parità è da riga di `grep` e docs, non da lettura completa.
- Screenshot reali: build di produzione servita con `vite preview`, Chromium preinstallato, locale `en-US`, 390x844 e 844x390 (667x375 per Intervalli e Onboarding), file in `docs/improvements/screens/`. Il microfono è il dispositivo finto di Chromium (silenzio): i risultati di canto non sono stati prodotti, quindi `SingResult` è giudicato dal codice.
- Misure fatte con Playwright (valide per quel viewport e quella build): altezza del riquadro feedback, `scrollHeight` in landscape, elemento con il focus dopo Start/Next/Avvia.
- Non verificati: lettori di schermo reali (VoiceOver, TalkBack, NVDA), contrasti calcolati (ci si basa su `palettes.test.ts`, non rieseguito), le sei lingue (le lunghezze sono stimate solo su en/de/it dai file delle stringhe), WebKit e Firefox, iPhone reale, tema scuro e palette diverse da `sky`.
- Priorità: P0 = viola una regola esplicita di `CLAUDE.md` o impedisce l'azione principale; P1 = divario rilevante rispetto a Gradi o barriera di accessibilità; P2 = rifinitura o funzione utile.

## 1. Sintesi dei divari rispetto a Gradi

| Aspetto | Gradi | Intervalli (ascolto) | Intervalli (canto) |
|---|---|---|---|
| Landscape corto | griglia a due colonne, tutto visibile | nessuna classe `short-landscape`, risposte e Salta fuori schermo | scroll di 30 px a 844x390 |
| Altezza feedback stabile | `min-h-18`, uguale prima/dopo | 60 px prima, 62-68 corretto, 90 sbagliato | n.d. |
| Focus a nuovo round | sul pulsante Nota | `body` dopo Start; "Salta" dopo Avanti | `body` (da verificare con autoPlay on) |
| Confronto dopo risposta | tasti attivi, si ascolta ogni grado | tasti disabilitati, opacità 45% | "Confronta" c'è |
| Evidenziazione in riproduzione | tasto acceso in sync | solo forma d'onda sul pulsante | n.d. |
| Scorciatoie da tastiera | cifre 1-7 | nessuna | nessuna |
| Nome del grado/intervallo cantato su errore | `sungDegree` | n.d. | assente |
| Nomi parlati senza glifi ♭/♯ | `useSpokenDegree` | n.d. | `KeyStrip`, Accordatore, Piano usano ♯ |

---

## 2. INTERVALLI

### UX-01 (P0) Esercizio di ascolto inutilizzabile in landscape corto

- **Problema.** `Exercise.tsx` e `AnswerButtons.tsx` non contengono nessuna classe `short-landscape:` (0 occorrenze, verificato con `grep -c`). A 844x390 e a 667x375 il documento è alto 558 px (viewport 390 / 375) e "Salta" finisce a y=454: le risposte sono tagliate dal gradiente dopo il riquadro della domanda e il pulsante principale non è visibile. Screenshot: `screens/exercise-landscape.png`, `screens/exercise-landscape-667.png`. Viola la regola "short landscape: l'azione principale visibile senza scroll". Era già segnalato in `docs/functional/designer.md` §2 e §15.6 ed è ancora aperto.
- **Proposta.** Riusare lo schema di Gradi: due colonne `minmax(0,5fr) | minmax(20.75rem,7fr)`; a sinistra SessionBar e riquadro domanda compatto (badge, titolo, pulsante Riascolta a destra); a destra la griglia di risposte che occupa l'altezza libera (`flex-1`, minimo 44 px), poi feedback e Avanti/Salta a `min-h-13`. Con 13 risposte (livello alto) la griglia diventa 4 colonne in landscape. Nessun gradiente sticky quando non si scorre. `SuggestionBanner` accetta già `beside`.
- **Priorità.** P0.
- **Dipendenze.** Nessuna. Conviene farla insieme a UX-02 (altezza feedback).
- **Criterio di accettazione.** Test E2E `@landscape` (844x390 e 667x375) con livello 1 e con il livello più ampio: ogni pulsante di risposta, Riascolta e Salta/Avanti hanno bounding box dentro il viewport senza scroll, in stato prima e dopo risposta, anche con il banner di suggerimento. Ogni risposta alta almeno 44 px.

### UX-02 (P1) L'altezza del feedback cambia dopo la risposta

- **Problema.** Il segnaposto è `min-h-15` (`Exercise.tsx:303`, 60 px). Misurato a 390x844: 60 px prima, 62-68 px dopo una risposta corretta, **90 px** dopo una sbagliata (la riga "Hai scelto" va a capo, `Exercise.tsx:295-299`; "Era Terza maggiore (discendente)" va a capo anche da solo). Il blocco inferiore è `sticky`, quindi la griglia delle risposte salta di circa 30 px nell'istante in cui l'utente sta guardando. `docs/functional/designer.md` prescrive "altezza stabile prima e dopo" (`min-h-18` in Gradi).
- **Proposta.** Riservare l'altezza del caso peggiore (corretto/sbagliato con riga "Hai scelto" e una riga di nome a capo) con un `min-h` unico per il riquadro e il segnaposto, e provare le lingue lunghe (de, fr). In alternativa scrivere "Era X." e "Hai scelto Y." come due frasi sempre su righe separate e riservare due righe.
- **Priorità.** P1.
- **Dipendenze.** UX-01 (stessa area), UX-06 (testo).
- **Criterio di accettazione.** Test E2E: l'altezza dell'elemento `aria-live` prima della risposta, dopo una risposta giusta e dopo una sbagliata è identica (tolleranza 0 px), a 390x844 e a 320x568, in en e de.

### UX-03 (P1) Il focus va perso o resta sul pulsante sbagliato a ogni nuovo round

- **Problema.** Verificato con Playwright (390x844, `autoPlay` attivo): dopo Start il focus è su `body`; dopo la risposta passa a Avanti (corretto); dopo Avanti è su "Salta questa domanda" (stesso nodo DOM che cambia da Avanti a Salta: `Exercise.tsx:307-324`). Un secondo Invio salta la domanda appena iniziata. L'effetto di focus esiste solo per `waiting` (autoPlay spento, `Exercise.tsx:204-206`). In Gradi il focus va sempre su Nota (`designer.md` §10.2, US-11). Il punto era già un'open question (§15.7).
- **Proposta.** A ogni nuovo round (`round.id`) il focus va sul pulsante di riproduzione, con autoPlay acceso o spento; idem dopo l'accettazione di un suggerimento di livello. Lo stesso criterio per il canto (pulsante della nota di partenza). Aggiornare il test del focus di `Exercise`.
- **Priorità.** P1.
- **Dipendenze.** Nessuna.
- **Criterio di accettazione.** Test di componente: dopo Start, dopo Avanti e dopo "Passa al livello N", `document.activeElement` è il pulsante Riproduci/Riascolta (autoPlay on e off); il secondo Invio non salta la domanda. Test E2E equivalente per il canto.

### UX-04 (P1) Nessun confronto dopo la risposta, tasti spenti al 45%

- **Problema.** Dopo la risposta tutti i pulsanti sono `disabled` (`AnswerButtons.tsx:54`) e quelli non scelti usano `opacity-45` (`:19`, `:63`). L'unica via per riascoltare è "Riascolta", che suona l'intervallo giusto: l'utente non può sentire l'intervallo che ha scelto per confrontarlo (Gradi: US-10, tasti attivi in `text-muted`, gruppo rinominato "Ascolta i gradi"). Il testo a opacità 45% è anche sotto i 4.5:1 (non misurato; per i controlli disabilitati WCAG 1.4.3 esenta, ma qui il testo serve a leggere il risultato).
- **Proposta.** Dopo la risposta i pulsanti restano abilitati, `text-muted` senza opacità, il gruppo si chiama "Ascolta gli intervalli", il tocco suona quell'intervallo con la stessa nota di partenza e direzione della domanda; mai punteggiato né salvato. Il pulsante giusto e quello sbagliato mantengono bordi e icona. Il focus continua ad andare su Avanti. Costo: serve un `playInterval` con parametri della domanda e un nuovo stato di playback (analogo a `playCompare` di `useFunctionalPlayback`).
- **Priorità.** P1.
- **Dipendenze.** UX-07 se si vuole anche la striscia di tasti; riuso della logica di `usePlayback`.
- **Criterio di accettazione.** Test di componente: dopo la risposta ogni pulsante è abilitato, toccarne uno chiama `engine.playInterval` con la stessa nota di partenza, non cambia `stats` né i punteggi adattivi; il nome accessibile del gruppo cambia; il test di contrasto del testo `muted` su `surface` ≥ 4.5:1. Test E2E: il click non produce errori CSP e il motore audio reale suona.

### UX-05 (P2) Nessuna scorciatoia da tastiera nell'esercizio

- **Problema.** Nessun `keydown` in `Exercise.tsx` né in `SingExercise.tsx` (`grep` su `src/`: solo Piano, HomePager e `FunctionalExercise.tsx:284`). Gradi ha le cifre 1-7 attive solo con il focus nell'esercizio, mai con Ctrl/Meta/Alt, in un campo o in un dialogo (D32, `functional/logic/shortcuts.ts`).
- **Proposta.** Stessa regola di attivazione. Ascolto: cifre `1`-`9` per le prime nove risposte nell'ordine mostrato, `0` per la decima, `R` (o barra spaziatrice con il focus fuori dai pulsanti) per riascoltare; Invio su Avanti già funziona. Con più di dieci risposte le restanti si raggiungono con Tab. Niente testo di istruzioni in UI (CLAUDE.md "nessuna descrizione didattica"): le scorciatoie si documentano solo nel README. Canto: `R` registra/ferma, `N` avanti.
- **Priorità.** P2.
- **Dipendenze.** UX-03 (il focus deve essere dentro l'esercizio); riuso di `shortcuts.ts` come modello, senza importare da `src/functional` (confine D18): modulo neutro in `src/logic/`.
- **Criterio di accettazione.** Test di componente come `degrees-shortcuts.spec.ts`: la cifra risponde solo con il focus dentro l'esercizio, mai con Ctrl/Meta/Alt, in un dialogo o in un campo, e dopo la risposta suona l'intervallo (con UX-04).

### UX-06 (P2) Testo del feedback non allineato a Gradi

- **Problema.** `exercise.was` = "It was {name} ({direction})" e `exercise.chosen` = "You chose: {name}" (`en.ts:77-78`, `de.ts:77-78`, `it.ts:74-75`): niente punto finale, due punti nella seconda; in Gradi sono due frasi complete con punto in tutte le lingue, perché la live region le legge in sequenza. La direzione tra parentesi allunga la riga (a capo a 390 px, `screens/exercise-wrong.png`). Lo screen reader legge "It was Major third (descending)" come un'unica frase aperta.
- **Proposta.** Riscrivere le stringhe come frasi complete: "It was a major third, descending." / "You chose an octave." in tutte e sei le lingue (attenzione agli articoli: il nome è un parametro; valutare se mantenere le forme neutre del dizionario). Aggiornare i test che leggono le stringhe dal dizionario (nessuna modifica ai selettori).
- **Priorità.** P2.
- **Dipendenze.** UX-02.
- **Criterio di accettazione.** Il test `translations.test.ts` passa; lo stesso `aria-live` annuncia due frasi che terminano con punto in ogni lingua; nessuna a capo imprevista a 320 px in de/fr (E2E `@layout`).

### UX-07 (P2) Nessuna evidenziazione di cosa suona nell'ascolto

- **Problema.** Durante la riproduzione l'unico segnale è il pulsante che diventa onda (`Exercise.tsx:241-255`). Dopo la risposta la scheda non mostra l'intervallo su niente di visivo, mentre nel canto `KeyStrip` mostra partenza, bersaglio e nota cantata (`SingFeedback.tsx:125-179`). In Gradi ogni passo accende il tasto corrispondente con timer, mai per frame.
- **Proposta.** Dopo la risposta, nel riquadro feedback o sotto la domanda, `KeyStrip` con nota di partenza (contorno) e di arrivo (pieno `accent-key`), che si accendono in sequenza mentre suonano. Il nome accessibile della striscia resta quello esistente (`sing.keys`). Con reduced motion solo cambio di colore. Non riempie lo spazio in landscape (UX-01): lì si omette sotto una soglia d'altezza.
- **Priorità.** P2.
- **Dipendenze.** UX-01, UX-04; `KeyStrip` va spostato in un modulo neutro non legato al canto.
- **Criterio di accettazione.** Test di componente: dopo la risposta la striscia è presente, `aria-hidden` o con un solo nome; i tasti si accendono solo quando `playing`. Nessun uso di `success`/`danger` sulla striscia.

### UX-08 (P1) Canto: su un errore non si dice quale intervallo si è cantato

- **Problema.** `SingResult.tsx:269-290` mostra titolo, `CentsGauge` e `KeyStrip`. Non dice quale intervallo risulta dalla nota cantata. In Gradi la scheda risultato nomina il grado cantato su un errore (`sungDegree` in `functional/logic/sing.ts`).
- **Proposta.** Su un risultato non centrato, una riga corta sotto il titolo: "Hai cantato una terza minore" (nome da `intervalName`, direzione già implicita). Funzione pura in `src/logic/`, con test di unità: intervallo tra la partenza e la nota cantata piegata sull'ottava, solo se compatibile con le classi di intervallo esistenti, altrimenti nessuna riga. Tono incoraggiante, nessun `danger`.
- **Priorità.** P1.
- **Dipendenze.** Nessuna. Occuparsi del cambio di altezza della scheda per la parità con UX-09.
- **Criterio di accettazione.** Unità: dato `startMidi` e `foldedMidi` restituisce l'id corretto o `null`; componente: la riga appare su un errore con nome accessibile, non appare su un centro; contrasto ok.

### UX-09 (P1) Canto: il documento scorre in landscape corto

- **Problema.** A 844x390 `scrollHeight` = 420 (misurato). `SingExercise.tsx:137` ha la griglia a due colonne, ma il pulsante di registrazione, Salta e la scheda risultato si sovrappongono e si scorre di 30 px; con il risultato (`SingResult`, `short-landscape:p-3`) lo spazio è ancora più stretto. Screenshot: `screens/sing-before-l.png`, `screens/sing-result-l.png`. 667x375 non misurato.
- **Proposta.** Rendere la griglia `grid-rows` a altezza piena, la barra di registrazione non sticky ma in fondo alla colonna destra, la corsia guida con `min-h` ridotto, e Stars + aiuti in riga compatta. Verificare le tre dimensioni di landscape.
- **Priorità.** P1.
- **Dipendenze.** Nessuna.
- **Criterio di accettazione.** E2E `@landscape` (844x390 e 667x375): `documentElement.scrollHeight <= innerHeight` e tutti i controlli (Ascolta, tre aiuti, registra/ferma, Salta, e dopo il risultato Riprova/Avanti/Confronta) dentro il viewport, prima, durante e dopo una registrazione.

### UX-10 (P1) Canto: "Riprova" è un'icona uguale a "Registra"

- **Problema.** `RecordBar.tsx:300-308`: il pulsante di nuovo tentativo usa la stessa `MicIcon` del pulsante di registrazione, senza etichetta visibile (solo `aria-label` e `title`). Per chi vede solo l'icona ha lo stesso aspetto di "registra" ma in un riquadro diverso; `title` non appare al tocco. CLAUDE.md consente un'etichetta di una o due parole sotto le icone non ovvie (come "Scale", "Target").
- **Proposta.** Icona di ripetizione (`ReplayIcon` esiste) o microfono con freccia, più etichetta breve "Riprova" sotto, a 44 px minimo di larghezza.
- **Priorità.** P1.
- **Dipendenze.** UX-09 (spazio in landscape).
- **Criterio di accettazione.** Test di componente: il pulsante ha nome accessibile `sing.retry` e testo visibile; screenshot a 320 px in en e de senza troncamento.

### UX-11 (P2) Annunci dinamici di stato nel canto

- **Problema.** `RecordBar.tsx:286-296` rende `<p role="status">` solo quando compare un messaggio: un `status` inserito insieme al contenuto non è annunciato in modo affidabile da tutti i lettori. `SingExercise.tsx:211-215` ha già una regione `aria-live` persistente per risultato e stato, ma lo stato del microfono (richiesta, negato) e "non ti sento" sono fuori. Inoltre `GuideLane` va a `opacity-70` quando non registra (`SingFeedback.tsx:67-69`). Non verificato con un lettore.
- **Proposta.** Un contenitore `aria-live="polite"` sempre montato per i messaggi del microfono e il "non ti sento", con testo che cambia. Per `GuideLane` mantenere l'opacità solo sul disegno, non sul nome.
- **Priorità.** P2.
- **Dipendenze.** Nessuna.
- **Criterio di accettazione.** Test di componente: il contenitore esiste dal primo render e il suo testo cambia; verifica manuale con VoiceOver/TalkBack prima di chiudere (non eseguibile qui).

### UX-12 (P2) Foglio degli intervalli personalizzati: stato "bloccato" non spiegato

- **Problema.** `IntervalSheet.tsx:488-497`: quando restano `MIN_CUSTOM_INTERVALS` intervalli, quelli selezionati diventano `disabled`: a vista sono uguali agli altri selezionati (solo `cursor-not-allowed`, che al tocco non esiste), tolti dall'ordine di tab, senza motivo annunciato. L'etichetta visibile è l'abbreviazione (M3, P5); il nome completo è solo `title` (non su touch) e `aria-label`. Non c'è modo rapido di selezionare/azzerare (13-14 interruttori).
- **Proposta.** Usare `aria-disabled` (mantiene il focus) con un breve annuncio ("almeno 2 intervalli") nel titolo già presente ("Intervalli inclusi (2)") e un aspetto distinto (icona di blocco o bordo tratteggiato); senza testo didattico. Valutare un tocco lungo o un pulsante per ascoltare l'intervallo: da decidere con il PM.
- **Priorità.** P2.
- **Dipendenze.** Nessuna.
- **Criterio di accettazione.** Test di componente: con il minimo raggiunto le caselle selezionate restano focalizzabili con Tab, un toggle non cambia lo stato, il titolo riporta il conteggio; contrasto del bordo bloccato ≥ 3:1.

### UX-13 (P2) Scelta del livello: solo il conteggio, non gli intervalli

- **Problema.** `Start.tsx:83` mostra come suggerimento "{n} intervals". In Gradi `levelDegreesHint` elenca i gradi come numeri. Con il solo conteggio l'utente non sa cosa cambia salendo di livello (screenshot del livello 1: M3, P5, Ottava).
- **Proposta.** Suggerimento con le abbreviazioni degli intervalli ("M3 P5 8ª") quando sono pochi (fino a 6), conteggio oltre. Nessuna frase.
- **Priorità.** P2.
- **Dipendenze.** Nessuna; verificare le lunghezze in de/fr.
- **Criterio di accettazione.** Test di componente: le opzioni del foglio livello riportano le abbreviazioni dal livello; E2E `@layout` a 320 px senza troncamento.

### UX-14 (P2) Statistiche intervalli: dettaglio

- **Problema.** `Stats.tsx:190-228` aggrega le direzioni (`byInterval` somma); non si vede se l'errore è in salita o in discesa, né con quale intervallo si confonde. Gradi ha una scheda per modo. `statsParts.tsx:136-` il grafico dei 30 giorni è `touch-none` sul riquadro da 128 px: un trascinamento che parte lì non scorre il foglio (non verificato su dispositivo).
- **Proposta.** (a) Passare `touch-action: pan-y` al grafico; (b) valutare con il PM una vista per direzione nella scheda "Per intervallo" (due barre sottili con un'etichetta breve); la confusione tra intervalli è un'estensione: P2 da dimensionare.
- **Priorità.** P2.
- **Dipendenze.** Struttura dati in `logic/stats.ts` (già per direzione).
- **Criterio di accettazione.** E2E: scorrimento del foglio partendo sul grafico su touch; test di unità sui totali per direzione.

---

## 3. ACCORDATORE

### UX-15 (P1) Il focus si perde all'avvio e all'arresto

- **Problema.** Verificato: premendo Invio su "Turn on" il focus finisce su `body` (`Tuner.tsx:261-283` smonta il pulsante Avvia quando `listening` e monta "Stop" a `:340-350`). Un utente da tastiera o da lettore deve ripartire dall'inizio della pagina per fermare il microfono; lo stesso quando si ferma. In Gradi il focus segue l'azione.
- **Proposta.** Dopo l'avvio il focus va su "Stop"; dopo l'arresto torna su "Turn on". Soluzione semplice: un solo pulsante che cambia etichetta o `ref` + `focus()` negli effetti dopo il cambio di stato.
- **Priorità.** P1.
- **Dipendenze.** Nessuna.
- **Criterio di accettazione.** Test di componente (con `mic` finto): dopo Invio su Avvia `document.activeElement` è Stop; dopo Stop è Avvia.

### UX-16 (P1) Nomi di nota con glifi ♯ letti ai lettori di schermo

- **Problema.** `Tuner.tsx:125` costruisce l'annuncio con `noteName` (es. "G♯ 4, Sharp") e `Piano.tsx:299` usa lo stesso `noteName` come `aria-label` dei 88 tasti; stesso per `KeyStrip` (`SingFeedback.tsx:154-158`) e per l'intervallo cantato nell'onboarding. `docs/functional/designer.md` §7.2 e CLAUDE.md (`useSpokenDegree`) stabiliscono che il glifo è solo testo visibile e che a voce si dice "sharp". Non verificato con un lettore reale; la regola di progetto assume che ♯/♭ siano letti in modo inaffidabile.
- **Proposta.** Funzione `spokenNoteName(midi, language)` accanto a `noteName` (en: "C sharp 4", it: "Do diesis 4", de: "Cis 4" o "C Kreuz"? da concordare con chi cura le lingue) usata in `aria-label` e annunci; testo visibile invariato. Una chiave di dizionario per "sharp".
- **Priorità.** P1.
- **Dipendenze.** Chiavi i18n nelle sei lingue (test `translations.test.ts`).
- **Criterio di accettazione.** Test di unità: ogni pitch class con alterazione ha un nome parlato senza ♯/♭ in tutte e sei le lingue; i tasti del Piano e l'annuncio del tuner lo usano; i test esistenti che leggono i nomi si adeguano.

### UX-17 (P2) Nessun suono di riferimento

- **Problema.** L'accordatore è solo lettura: l'utente che vuole intonare una nota (la sezione Piano lo permette ma in un'altra pagina) non può sentire la nota di riferimento mentre guarda la corsia. Non è in CLAUDE.md come requisito.
- **Proposta.** Un tocco sull'etichetta della nota vicina (sopra/sotto) o sul readout riproduce la nota (usa `startHeldNote` del Piano) e la evidenzia come bersaglio. Resta uno strumento libero: nessun punteggio, nessun `success`/`danger` (vincolo CLAUDE.md). Da decidere con il PM se serve.
- **Priorità.** P2.
- **Dipendenze.** UX-15; il microfono e l'uscita dello stesso contesto possono generare feedback acustico: da provare con auricolari e con altoparlante.
- **Criterio di accettazione.** E2E: toccando la nota il motore suona; il microfono non la rileva come voce (prove manuali con altoparlante).

### UX-18 (P2) Nome e stati del pulsante e dell'area di lettura

- **Problema.** (a) Il pulsante si chiama "Turn on" (`tuner.start`): non dice cosa si accende (il microfono); nel resto dell'app l'avvio è "Start". (b) La lettura è tutta `aria-hidden` (`Tuner.tsx:238`) e il testo dello stato "stale" ha `opacity-60` su `text-muted` (non misurato); solo la regione `aria-live` a `:233` parla, con la frequenza limitata da `nextAnnouncement`. (c) A riposo la corsia mostra una scia di esempio animata e un punto (`:300-330`): è decorativa e rispetta `motion-safe`, ma con reduced motion resta un tracciato statico che può sembrare un dato.
- **Proposta.** (a) `aria-label` "Turn on the microphone" in sei lingue, testo visibile invariato; (b) verificare con un lettore che la regione annunci nota e stato senza ripetizioni; portare lo stato "stale" a un contrasto ≥ 4.5:1 se il testo resta visibile; (c) con `prefers-reduced-motion` attenuare la scia di esempio (opacità ridotta) per distinguerla dai dati.
- **Priorità.** P2.
- **Dipendenze.** UX-16.
- **Criterio di accettazione.** Test di componente sul nome accessibile; E2E con `reducedMotion: 'reduce'` senza animazioni a riposo; contrasto verificato per lo stato stale.

---

## 4. ONBOARDING

### UX-19 (P1) Nessun modo di scegliere la lingua durante il primo avvio

- **Problema.** In onboarding l'intestazione non ha statistiche, temi e impostazioni (screenshot `screens/onboarding-voice.png`: solo logo); la lingua è fissata da `navigator.languages` e la scelta è nelle Impostazioni (raggiungibili solo dopo). Un utente il cui browser è in una lingua non supportata (cade su inglese) non può cambiarla nel primo avvio; è l'unica schermata in cui si pongono domande a parole ("Which voice are you?").
- **Proposta.** Un selettore di lingua compatto (un `OptionSheet` come quello dei livelli, aperto da un chip con il nome nativo) nell'angolo del primo passo, oppure mostrare l'icona Impostazioni solo con la lingua. Nessuna spiegazione. Il passo "Voce" in landscape ha spazio (4 schede in riga) ma controllarlo.
- **Priorità.** P1.
- **Dipendenze.** `LANGUAGE_CHOICES` esiste; test che l'onboarding resti ordinato e saltabile.
- **Criterio di accettazione.** Test di componente: dal primo passo si cambia la lingua e il titolo cambia subito; la scelta persiste dopo Skip; E2E 667x375 senza scroll.

### UX-20 (P1) Il controllo dell'estensione non annuncia la nota e può bloccarsi

- **Problema.** `Onboarding.tsx:314-323` mostra la nota catturata ma non è in una regione live: un utente da lettore non sa che la cattura è avvenuta (la nota in corso è `aria-hidden`, `:320`). Se il permesso del microfono è negato (`:327-331`) l'utente resta sul passo senza un'azione evidente: Indietro è un'icona (`:94-101`) e Riprova compare solo dopo una cattura (`:333-350`). Non verificato con il permesso negato in browser reale.
- **Proposta.** `aria-live="polite"` che annuncia "Nota più bassa: C3" alla cattura; con errore del microfono mostrare un pulsante "Scegli a mano" (riusa `onboarding.back` o una chiave nuova) oltre al messaggio; Salta resta.
- **Priorità.** P1.
- **Dipendenze.** UX-16 (nome parlato).
- **Criterio di accettazione.** Test di componente: alla cattura un messaggio live con la nota; con `micStatus` negato esiste un controllo etichettato che porta al passo Voce.

### UX-21 (P2) Ordine e pertinenza dei passi

- **Problema.** Il primo passo chiede la voce (serve solo al canto, `Onboarding.tsx:126-173`; `README`/CLAUDE.md: voci "set the range of the notes only in singing"). Chi vuole solo ascoltare risponde a una domanda che non lo riguarda e la domanda utile (livello) è seconda. Il livello (`:189-203`) chiede "Can you recognise intervals by ear?" e completa subito al tocco, senza conferma né Indietro ricordato: chi tocca per errore non può correggere; la domanda non copre i Gradi (non verificato se `levelsForExperience` tocca anche il livello funzionale). Saltare al primo passo scarta le voci già toccate (`:84`: `confirmed` vuoto).
- **Proposta.** Da discutere con il PM: (a) invertire l'ordine (esperienza, poi voce); (b) mantenere la voce solo come passo dopo aver scelto Cantare; (c) far confermare il livello con un pulsante Avanti o con "Annulla" per qualche secondo. Nessun testo aggiuntivo.
- **Priorità.** P2.
- **Dipendenze.** Decisione PM; test e2e `onboarding.spec.ts`.
- **Criterio di accettazione.** Dipende dalla scelta: nessun tocco singolo chiude l'onboarding con effetti irreversibili; Skip a qualsiasi passo mantiene quanto già toccato.

### UX-22 (P2) Il focus visibile sul titolo e la barra di avanzamento

- **Problema.** Il titolo riceve il focus programmatico ma con `focus:outline-none` (`Onboarding.tsx:224`): corretto per un titolo, ma il cambio di passo non è annunciato oltre al titolo; i puntini di avanzamento sono `role="img"` con "Step 1 of 2" e il passo Estensione non ha un conteggio proprio. Nessun problema di target (tutto ≥ 44 px) né in landscape (`screens/onboarding-range-landscape.png`, 667x375 senza scroll).
- **Proposta.** Nessuna azione obbligatoria; se si adotta UX-21 rivedere il conteggio dei passi.
- **Priorità.** P2.
- **Dipendenze.** UX-21.
- **Criterio di accettazione.** Il numero di passi annunciati coincide con quelli raggiunti.

---

## 5. PIANO

### UX-23 (P1) I tasti non hanno etichette né punti di riferimento per le ottave

- **Problema.** Il Piano mostra 88 tasti (A0-C8) in una tastiera di 143 rem che scorre in orizzontale (`Piano.tsx:287`, 52 bianchi a 2.75 rem). Nessun tasto ha testo; solo il Do centrale è colorato in `accent` (`keyFill`, `:205`), un colore che altrove è azione/bersaglio. L'utente non sa a quale ottava è finché non tocca e legge il nome sopra (`:243-253`). Screenshot: `screens/piano-p.png`, `screens/piano-l.png`.
- **Proposta.** Etichetta visibile "C3", "C4"... in basso su ogni Do (piccola, `muted`), e il Do centrale distinto dal bordo invece che da `accent` per non confonderlo con il bersaglio. Nomi per le lingue con Do/Re/Mi (`noteName` già li gestisce). Nessun testo didattico.
- **Priorità.** P1.
- **Dipendenze.** UX-16 per i nomi parlati (le etichette visive possono essere `aria-hidden`: il nome è sul pulsante).
- **Criterio di accettazione.** Test di componente: ogni Do ha un'etichetta nominale; E2E: a 390x844 almeno un'etichetta di ottava è visibile in ogni posizione di scorrimento; contrasto dell'etichetta ≥ 4.5:1 su bianco.

### UX-24 (P1) Navigare tra le ottave

- **Problema.** Con 7 tasti bianchi visibili a 390 px (screenshot) l'unica via è lo scorrimento orizzontale a dito (`touch-pan-x`, `overscroll-x-contain`, `:285`). Da tastiera i tasti del computer coprono 13 semitoni da Do centrale (`COMPUTER_KEYS`, `logic/piano.ts:44-46`) senza un comando per cambiare ottava; le frecce spostano il focus tra i tasti (`navigateKey`) ma non scorrono in vista (da verificare: `focus()` del browser scorre normalmente). Non verificato su iPhone se lo swipe sul bordo della tastiera cambia pagina del pager.
- **Proposta.** (a) Pulsanti compatti "ottava −/+" (o `Z`/`X` da tastiera come nei tastierini MIDI) che spostano la finestra e il Do di riferimento dei tasti del computer; (b) una mini-mappa sottile dei 88 tasti con la zona visibile per saltare; (c) mantenere lo scorrimento. Il mini-controllo non deve aggiungere un paragrafo.
- **Priorità.** P1.
- **Dipendenze.** UX-23.
- **Criterio di accettazione.** E2E: un'azione porta il Do 6 in vista da 390 px; con la tastiera `A` suona la nota dell'ottava scelta; il gesto sul bordo non cambia pagina del pager (provare su Chromium con touch, e su WebKit in CI).

### UX-25 (P2) Tasti neri sotto i 44 px

- **Problema.** Larghezza nera = 0.6 × 2.75 rem ≈ 26 px (`Piano.tsx:35`, misurata sul 2× dello screenshot: 52 px a 2×). Rispetta il minimo di 24 px di WCAG 2.5.8 ma non i 44 px di CLAUDE.md e di Gradi; i bianchi sono 44 px.
- **Proposta.** Alzare la larghezza dei neri a ~0.7 e l'altezza utile (`h-3/5` → `h-2/3`) senza coprire i bianchi, oppure mantenere il disegno e accettare l'eccezione per analogia con una tastiera reale. Decisione PM.
- **Priorità.** P2.
- **Dipendenze.** UX-23.
- **Criterio di accettazione.** Test E2E: bounding box dei tasti neri ≥ 32x44 px, oppure documentata l'eccezione nella nota del componente.

### UX-26 (P2) Lettura delle note e intervalli con un solo dito

- **Problema.** La lettura (`Piano.tsx:243-253`) non è una regione live: premere un tasto con la tastiera/VoiceOver annuncia il nome del pulsante, ma l'intervallo tra due note tenute non è annunciato; per vedere un intervallo servono due dita simultanee (`held` multi-touch), difficile per chi usa un dito o la tastiera. L'ultima nota resta in lettura dopo il rilascio (`shown`).
- **Proposta.** `aria-live="polite"` sulla lettura (con UX-16); regola "ultime due note toccate in sequenza": se la seconda arriva entro un secondo dalla prima, la lettura mostra l'intervallo e la chip lo suona come in "Replay". Da concordare con il PM se è il comportamento atteso.
- **Priorità.** P2.
- **Dipendenze.** UX-16.
- **Criterio di accettazione.** Test di componente: toccare due tasti in sequenza produce la lettura "Do – Mi · Terza maggiore"; la regione live annuncia una sola frase.

### UX-27 (P2) Nome accessibile duplicato e semantica dei tasti

- **Problema.** `<section aria-label={t('piano.keyboard')}>` (`:241`) e il `<div role="group" aria-label={t('piano.keyboard')}>` (`:281-284`) hanno lo stesso nome: un lettore annuncia due volte "Piano keyboard". I tasti hanno `aria-pressed` (`:300`) anche se sono momentanei: i lettori li annunciano come interruttori ("toggle button"). Non verificato con VoiceOver/NVDA.
- **Proposta.** Togliere il nome dal `group` o dalla `section`; sostituire `aria-pressed` con un annuncio non interruttore (nessun attributo di stato, il nome basta) o mantenerlo se un test con un lettore lo giustifica.
- **Priorità.** P2.
- **Dipendenze.** Nessuna; aggiornare `Piano.test.tsx` se cerca per `aria-pressed`.
- **Criterio di accettazione.** `getByRole('group', { name })` e `getByRole('region')` restituiscono un solo elemento; i test di focus e tastiera passano.

---

## 6. Trasversale

- **Parità dei test.** Ogni nuovo comportamento sopra richiede un test di componente; per UX-01, 02, 09, 15, 24 anche E2E (`@landscape`, `@layout`), come previsto da CLAUDE.md "Maintenance". Non sono stati scritti test in questa revisione.
- **Confine D18.** Gli interventi che riusano logica di Gradi (scorciatoie, `KeyStrip`, nomi parlati) vanno spostati in moduli neutri (`src/logic/`, `src/components/`): `src/functional/` non può essere importato dal resto dell'app.
- **Regole di colore.** Le proposte non introducono `success`/`danger` fuori dall'esito di una risposta e non usano `secondary` per pulsanti.
- **Lingue.** Ogni nuova stringa va in tutte e sei le lingue; le lunghezze di de/fr non sono state misurate in questa revisione.

---

## 7. Tabella riepilogativa

| ID | Sezione | Problema (sintesi) | Prio. | Dipendenze |
|---|---|---|---|---|
| UX-01 | Intervalli | Esercizio d'ascolto non entra in landscape corto (risposte e Salta fuori schermo) | P0 | - (con UX-02) |
| UX-02 | Intervalli | Altezza feedback instabile: 60/68/90 px | P1 | UX-01, UX-06 |
| UX-03 | Intervalli | Focus perso (Start) o su "Salta" (Avanti) a ogni round | P1 | - |
| UX-04 | Intervalli | Nessun confronto dopo la risposta, tasti spenti al 45% | P1 | usePlayback; UX-07 |
| UX-05 | Intervalli | Nessuna scorciatoia da tastiera | P2 | UX-03; modulo neutro |
| UX-06 | Intervalli | Frasi del feedback senza punto, direzione tra parentesi | P2 | UX-02 |
| UX-07 | Intervalli | Nessuna evidenziazione di cosa suona (striscia di tasti) | P2 | UX-01, UX-04 |
| UX-08 | Intervalli (canto) | Non si nomina l'intervallo cantato su un errore | P1 | - |
| UX-09 | Intervalli (canto) | Scroll di 30 px a 844x390 | P1 | - |
| UX-10 | Intervalli (canto) | "Riprova" è l'icona del microfono, senza etichetta | P1 | UX-09 |
| UX-11 | Intervalli (canto) | Annunci di stato non in una live region persistente | P2 | - |
| UX-12 | Intervalli | Foglio personalizzato: stato bloccato muto, `title` su touch | P2 | - |
| UX-13 | Intervalli | Scelta livello: solo il conteggio degli intervalli | P2 | - |
| UX-14 | Intervalli | Statistiche aggregate per direzione; grafico `touch-none` | P2 | logic/stats |
| UX-15 | Accordatore | Il focus si perde a Start/Stop | P1 | - |
| UX-16 | Accordatore / Piano / Canto | Nomi di nota con ♯ letti a voce | P1 | chiavi i18n |
| UX-17 | Accordatore | Nessun suono di riferimento | P2 | UX-15 |
| UX-18 | Accordatore | Nome "Turn on", stato stale, scia di esempio | P2 | UX-16 |
| UX-19 | Onboarding | Nessuna scelta della lingua nel primo avvio | P1 | - |
| UX-20 | Onboarding | Estensione: nota catturata non annunciata, stallo con microfono negato | P1 | UX-16 |
| UX-21 | Onboarding | Ordine dei passi, livello chiuso con un tocco, Skip scarta le voci | P2 | decisione PM |
| UX-22 | Onboarding | Conteggio passi e focus sul titolo | P2 | UX-21 |
| UX-23 | Piano | Tasti senza etichette né punti di riferimento per ottava | P1 | UX-16 |
| UX-24 | Piano | Navigazione tra le ottave (solo swipe, nessun comando) | P1 | UX-23 |
| UX-25 | Piano | Tasti neri a ~26 px, sotto i 44 px | P2 | UX-23 |
| UX-26 | Piano | Lettura non live; intervalli solo con due dita | P2 | UX-16 |
| UX-27 | Piano | Nome accessibile duplicato, `aria-pressed` su tasti momentanei | P2 | - |

Conteggio: 27 voci, 1 P0 (UX-01), 12 P1 (UX-02, 03, 04, 08, 09, 10, 15, 16, 19, 20, 23, 24), 14 P2.
