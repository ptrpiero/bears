# Audit tecnico: Intervalli, Accordatore, Onboarding, Piano

Autore: engineering lead. Base: `main` a `c2b8d61`. Metro di paragone: la sezione Gradi (`src/functional/`,
`docs/functional/engineering.md`, `docs/functional/README.md`). Nessun file in `src/` o `e2e/` è stato modificato.
Per misurare ho eseguito `npm ci --ignore-scripts` (solo `node_modules`, ignorato da git), `npm run lint`,
`npm test` e `npm run build`. Playwright non è stato installato né eseguito.

## 1. Stato misurato

| Misura | Risultato |
|---|---|
| `npm run lint` | Pulito, nessun warning. |
| `npm test` | 83 file, 1027 test, tutti verdi (circa 30 s). |
| `npm run build` | Riuscita (`tsc -b` incluso `e2e/`). Un solo chunk JS: `main` 495 kB (147,6 kB gzip), precache PWA 31 voci, 643 KiB. |
| Marcatori `TODO`/`FIXME`/`@ts-ignore`/`any` in codice non di test | Nessuno. Un solo `eslint-disable` (`src/i18n/index.tsx:48`). |
| Stringhe utente hard-coded nei componenti | Nessuna trovata con grep (`aria-label=`, testo in JSX). Restano glifi e separatori nel codice, vedi ENG-12. |
| Plurali con `n === 1 ?` | Nessuno nelle stringhe utente (le occorrenze sono logica di punteggio). |
| Moduli oltre 300 righe (non di test) | `engine.ts` 527, `Tuner.tsx` 362, `Onboarding.tsx` 354, `Piano.tsx` 320, `icons.tsx` 297. `App.tsx` 457. |
| Benchmark `detectPitch` (YIN) | 0,06 ms (880 Hz) – 0,24 ms (110 Hz) – 0,34 ms (rumore) per frame da 4096 campioni, Node 22 su desktop. Non misurato su telefono. |
| E2E | Non eseguiti (Playwright non installabile qui). Ogni giudizio su flakiness è da lettura del codice e delle regole, non da ripetizioni. |

Limite di metodo: non ho provato nulla su browser reali, né su iPhone. Dove una voce dipende dal comportamento del
browser lo dichiaro come non verificato.

## 2. Confronto con lo standard di Gradi

| Aspetto | Gradi | Intervalli / Accordatore / Onboarding / Piano |
|---|---|---|
| Dominio separato e confine imposto da ESLint | Sì (D18, `eslint.config.js`). | Solo il lato "nessuno importa da `functional/`". Il confine inverso, "`logic/`, `audio/`, `app/` non importano da `components/`", è scritto in CLAUDE.md ma non è imposto (oggi rispettato: grep vuoto). |
| Logica pura con `Rng` iniettabile | `functional/logic/random.ts`. | `Rng` presente in `logic/question.ts`; i flussi di round non sono in un hook testabile da solo. |
| Hook dedicato per esercizio | `useFunctionalTraining` (367 righe), `useFunctionalSing`, `useFunctionalStore`. | I flussi Intervalli (Start, Next, risposta, cambio impostazioni, suggerimento, Home) sono funzioni dentro `AppContent` (`App.tsx:129-260`). |
| Persistenza versionata con migrazioni | Sì, e salva solo dopo un cambiamento (`useFunctionalStore.ts:62-69`). | Versionata e con migrazioni, ma `usePersistentState` salva a ogni mount (vedi ENG-01). |
| Test per hook | `useFunctionalSing.test.tsx`, `useFunctionalTraining.{chord,melody}.test.tsx`. | Nessun test dedicato agli hook di `src/app/*` (solo `round.test.ts`, 45 righe); coperti indirettamente da `App.*.test.tsx`. |
| JSDoc di modulo in testa al file | 17 su 22 moduli di logica/app. | 12 su 38 moduli di `logic/`, `app/`, `audio/` (euristica: `/**` nelle prime due righe; alcuni hanno la documentazione dopo gli `import`). |
| Documentazione di decisioni | `docs/functional/*` (D1–D34). | Nessun equivalente per Intervalli, Accordatore, Piano, Onboarding. |

## 3. Copertura test per modulo

Legenda: U = unit (`src/**/*.test.ts`), C = componente (`App.*.test.tsx` o `*.test.tsx`), E = E2E (`e2e/*.spec.ts`),
"–" = nessun test diretto.

### Intervalli
| Modulo | U | C | E |
|---|---|---|---|
| `logic/question,pool,levels,mastery,adaptive,session,score,stats,attempt,days,scale,voices,mic,singing` | tutti con file `*.test.ts` | via `App.listening/sing/session` | `listening`, `singing`, `level-offer`, `layout` |
| `logic/points.ts` (57 righe, condiviso con Gradi) | – (solo indirettamente da `functional/logic/sing.test.ts`, `Stats.test.tsx`) | indiretta | indiretta |
| `logic/settings.ts`, `intervals.ts`, `modes.ts` | – (coperti da `storage.test.ts`, `question.test.ts`, `pool.test.ts`) | indiretta | – |
| `app/round.ts` | `round.test.ts` | indiretta | – |
| `app/usePlayback, useSingRound, useSingAttempt, useLevelSuggestion, usePersistentState, useDayStreak, useSaveNotice, useMicFrames` | – | solo indiretta (`App.listening`, `App.sing`, `App.session`, `App.sharedStreak`) | `singing`, `background`, `microphone` |
| `components/Start, Exercise, SingExercise, SingResult, RecordBar, SingFeedback, useVoiceMeters` | – | `Start.test.tsx` diretto; gli altri via `App.*` | `smoke`, `layout`, `singing` |
| `storage.ts` | `storage.test.ts` (309 righe), `src/test/storageKeys.test.ts` | – | `preferences` |

### Accordatore
| Modulo | U | C | E |
|---|---|---|---|
| `logic/tuner.ts` | `tuner.test.ts` (28 casi) | – | – |
| `audio/pitch.ts` | `pitch.test.ts` | – | – |
| `audio/useMicPitch.ts` | `useMicPitch.test.tsx` (6 casi, tutti sullo stop con permesso pendente) | mock in `setup.ts` | `microphone`, `background` |
| `components/Tuner.tsx` | – | `Tuner.test.tsx`: 2 casi (stop e negato) | `tuner.spec.ts` (3 casi, solo `phone`) + `smoke` landscape (solo visibilità di Start) |

### Onboarding
| Modulo | U | C | E |
|---|---|---|---|
| `logic/voices.ts` (`voicesForRange`) | `voices.test.ts` | – | – |
| `components/Onboarding.tsx` | – | `Onboarding.test.tsx` (225 righe) | `onboarding.spec.ts` (2 casi), `microphone` (salto del range check), `smoke` landscape |

### Piano
| Modulo | U | C | E |
|---|---|---|---|
| `logic/piano.ts` | `piano.test.ts` | – | – |
| `audio/piano.ts`, `envelope.ts` | `piano.test.ts`, `envelope.test.ts` | – | – |
| `audio/engine.ts` | – (per scelta, "solo E2E") | mock in `setup.ts` | `piano`, `listening`, `degrees` (`@engines` solo `listening`, `degrees`, `seo`, `smoke`) |
| `components/Piano.tsx` | – | `Piano.test.tsx` (10 casi), `App.pianoChip.test.tsx` | `piano.spec.ts` (4 casi; 2 con `@layout`) |

## 4. Backlog

Convenzioni: impatto A/M/B (utente o manutenzione), rischio A/M/B (di regressione), sforzo S/M/L.
Priorità: P0 = difetto o rischio dati da risolvere subito; P1 = prima dell'epica; P2 = opportunità.
Nessuna voce è P0: non ho trovato difetti che corrompano dati nel funzionamento normale.

### Intervalli

**ENG-01 – Il salvataggio a ogni avvio può sovrascrivere dati di una versione più recente**
- Problema: `src/app/usePersistentState.ts:30-40` salva impostazioni, statistiche e punteggi adattivi in un effetto che
  gira anche al primo mount. Per una versione sconosciuta o futura `versionedStore.load` restituisce `empty()` o i
  default (`src/storage.ts`, `onUnknownVersion`), quindi il mount riscrive la chiave con dati vuoti. Gradi lo evita
  con una baseline (`useFunctionalStore.ts:62-69`, "nothing is written until the data changes"). CLAUDE.md dichiara
  che "a version bump never resets user data": per il downgrade (rollback di un deploy, service worker vecchio)
  non è garantito. Scrive anche tre chiavi a ogni avvio anche senza modifiche.
- Proposta: stessa baseline di Gradi per le tre chiavi (salvare solo se il valore differisce da quello caricato);
  test di regressione "chiave con versione futura resta intatta dopo il render".
- Impatto M, rischio B, sforzo S. Priorità P1. Dipendenze: nessuna.
- Accettazione: un test di componente (storage con `version: 99`) dimostra che dopo `renderApp()` e una
  navigazione la chiave non è cambiata; ogni chiave viene scritta solo dopo una modifica.
- Non verificato: se esistono oggi percorsi reali di downgrade (dipende da come Vercel e il service worker servono
  versioni vecchie).

**ENG-02 – Estrarre i flussi Intervalli da `App.tsx` in un hook `useIntervalTraining`**
- Problema: `App.tsx` (457 righe) contiene `recordResult`, `newQuestion`, `handleStart`, `handleNext`,
  `handleAnswer`, `updateSettings`, `acceptSuggestion`, `goHome` (righe 129-260), con quattro hook e una dozzina di
  stati nello stesso componente. Gradi ha lo stesso insieme in `useFunctionalTraining` con test propri.
- Proposta: `src/app/useIntervalTraining.ts` che compone `usePlayback`, `useSingRound`, `useLevelSuggestion`,
  `useMicFrames`, il `roundReducer`, i totali di sessione e `recentItems`; `App.tsx` resta il ponte con Gradi e il
  layout. Aggiungere test sull'hook (Rng e storage iniettati).
- Impatto M (manutenibilità, base per le altre modifiche a Intervalli), rischio M (molti test `App.*` dipendono dal
  comportamento), sforzo L. Priorità P1. Dipendenze: ENG-01 (stessa area).
- Accettazione: `App.tsx` sotto circa 250 righe; nessun cambiamento nei test `App.listening/sing/session` salvo
  import; test dell'hook per Start con `autoPlay` off, cambio di pool a metà round, risposta registrata una sola volta.

**ENG-03 – Hook `src/app/*` senza test propri; `logic/points.ts` senza file di test**
- Problema: `usePlayback` (token e timer di fine), `useSingRound.leave` (round lasciato dopo tentativi = 0 punti),
  `useLevelSuggestion` (dismissals) sono verificati solo attraverso l'app intera. `logic/points.ts` è usato anche da
  Gradi (`functional/logic/sing.ts`) ma non ha `points.test.ts`.
- Proposta: `points.test.ts` (unit puro) e test di hook con `renderHook` per i tre hook citati, nel rispetto delle regole
  di CLAUDE.md (nessun `data-testid`, stringhe dai dizionari). I test dell'hook sono ammessi dove il flusso
  sarebbe molto più pesante da guidare dall'app; confermare con il PM.
- Impatto B-M, rischio B, sforzo S (points) + M (hook). Priorità P2. Dipendenze: ENG-02.
- Accettazione: i file esistono, i casi limite sopra sono coperti, `npm test` verde.

**ENG-04 – Duplicazione con `src/functional/` (candidati a modulo neutro o a uniformità)**
- Problema: `Rng`, `pick` e `pickWeighted` esistono due volte (`logic/question.ts:13,48`; `functional/logic/random.ts`),
  la seconda per scelta dichiarata (D18). Le costanti adattive `ALPHA 0.3`, `PRIOR 0.5`, `HALF_LIFE_DAYS 1`,
  `MAX_BOOST 3`, `MAX_SHARE 0.4` e la forma di `decay`/`boost`/pesi sono identiche in `logic/adaptive.ts:14-22` e
  `functional/logic/adaptive.ts:29-39`. Anche le regole di maestria (finestre, "stint" corrente) sono parallele.
- Proposta: decisione del PM e dell'engineering lead prima di toccare codice. Opzione A: un modulo neutro
  `logic/adaptiveCore.ts` e `logic/random.ts` aggiunti all'elenco ammesso dal confine ESLint. Opzione B: lasciare le
  copie e aggiungere un test che fissa i valori delle costanti per segnalare la divergenza. Non unificare `mastery`:
  le regole differiscono apposta.
- Impatto B (nessun effetto utente), rischio M (tocca il confine D18), sforzo M. Priorità P2.
- Accettazione: decisione registrata; se A, nessuna copia di `Rng`/costanti, test unit esistenti verdi senza modifiche
  ai valori.

**ENG-05 – L'indicatore `playing` non tiene conto della latenza di uscita**
- Problema: `usePlayback.ts:61-66` chiude `playing` con un `setTimeout(total)` dopo che la promessa del motore si
  risolve; `playInterval` e `playSequence` restituiscono solo la durata (`engine.ts:395-435`), mentre
  `playSchedule` restituisce anche `startsInMs` (usato da Gradi per accendere i tasti in tempo). Con uscite
  Bluetooth il pulsante torna a riposo prima della fine del suono. Non misurato: l'entità dipende dal dispositivo.
- Proposta: vedi ENG-24 (API del motore unica); `usePlayback` somma `startsInMs`.
- Impatto B, rischio B, sforzo S dopo ENG-24. Priorità P2. Dipendenze: ENG-24.
- Accettazione: test di componente con il motore finto che restituisce `startsInMs` e verifica la fine di `playing`
  (clock di `src/test`, senza fake di `setTimeout`).

**ENG-06 – Confine di import dal lato Intervalli non imposto**
- Problema: CLAUDE.md afferma che `logic/`, `audio/`, `app/` non importano da `components/` e che i moduli
  "neutri" sono condivisi; ESLint impone solo il confine di Gradi. Il componente `SingFeedback.tsx` (238 righe, sei
  componenti: `Stars`, `GuideLane`, `CentsGauge`, `KeyStrip`, `VoiceRing`, `HoldRing`) è neutro ma vive nel nome di
  Intervalli e importa `logic/piano` (`KeyStrip`); `Piano.tsx:2` importa `playOptions` da `app/usePlayback`.
- Proposta: aggiungere regole `no-restricted-imports` per `src/{logic,audio,app}/**` verso `components/` e per
  `logic/**` verso `audio/` e `app/`; spostare i componenti neutri in `components/shared/` (o rinominarli) e
  `playOptions` in `logic/settings.ts`.
- Impatto B, rischio B, sforzo S. Priorità P2. Dipendenze: nessuna.
- Accettazione: la regola fallisce su un import di prova (verificato in locale) e `npm run lint` resta pulito.

### Accordatore

**ENG-07 – Il microfono non gestisce `AudioContext` sospeso o interrotto dopo l'avvio**
- Problema: `useMicPitch.ts:95-100` ignora gli errori di `context.resume()`, poi imposta `listening` anche se il
  contesto non gira; non c'è un listener `statechange` (grep: nessun `statechange`/`onstatechange` in `src/`). Su iOS
  una chiamata o Siri portano il contesto in `interrupted`: le tracce non terminano, il timer a 50 ms continua a
  leggere silenzio e l'Accordatore resta "in ascolto" senza segnalare nulla. Il motore di riproduzione gestisce
  `interrupted` solo al successivo `ensureRunning` (`engine.ts:156-164`).
- Proposta: `context.addEventListener('statechange')`: se non `running` per più di un breve intervallo, tentare
  `resume()` una volta e poi passare a `error` (messaggio `sing.micError` esistente) oppure a `idle` con ripartenza
  dal pulsante. Test unit con `FakeAudioContext` (estendere quello di `useMicPitch.test.tsx`).
- Impatto A (iOS), rischio M, sforzo M. Priorità P1. Dipendenze: nessuna.
- Accettazione: test che simula `suspended` dopo il consenso e verifica lo stato; prova manuale su iPhone
  (chiamata in arrivo) documentata nella PR.
- Non verificato: il comportamento reale di iOS (nessun dispositivo disponibile). Il mio ragionamento viene dalla
  specifica e dai commenti nel codice.

**ENG-08 – `Tuner.tsx` con copertura di componente minima**
- Problema: `Tuner.test.tsx` ha due casi (stop, permesso negato). Non sono coperti nel livello componente: stato
  `flat`/`sharp`/`stale`, tempo di tenuta `TUNER_HOLD_MS`, annunci per screen reader limitati a `ANNOUNCE_MS`
  (`Tuner.tsx:124-130`), effetto di `tolerance`, ripulitura al cambio lingua. Sono verificati solo dall'E2E
  `tuner.spec.ts` (3 casi, un solo progetto).
- Proposta: casi di componente con l'orologio esplicito di `mic` (`mic.hold`, `mic.advance`, `FRAME_MS`), senza
  nuovi hook né `data-testid`: stato `data-status` e testo della regione `aria-live`.
- Impatto M, rischio B, sforzo S. Priorità P1. Dipendenze: nessuna.
- Accettazione: i casi elencati esistono e passano alla prima esecuzione in CI, senza `setTimeout` finti.

**ENG-09 – Coesione di `logic/tuner.ts` e di `Tuner.tsx`**
- Problema: `logic/tuner.ts` (205 righe) mescola tre argomenti: note e smoothing dell'accordatore, traccia del
  grafico (`pushTrail`, `trailSegments`), annunci per screen reader (`ANNOUNCE_MS`, `nextAnnouncement`, usati anche da
  `useVoiceMeters.ts:6`) e tenuta della nota (`updateHold`, usata dall'Onboarding). `Tuner.tsx` (362 righe)
  contiene anche il disegno su canvas (righe 160-219) e il percorso fantasma `GHOST_PATH` (righe 39-45).
- Proposta: separare `logic/announce.ts` e `logic/hold.ts` (nomi indicativi), estrarre `drawTrail(ctx, segments, …)`
  e il percorso fantasma in un modulo del componente. Il confine ESLint di Gradi oggi consente solo
  `logic/{days,settings,attempt,mic,points,singing}`: l'annuncio sarebbe un nuovo modulo neutro.
- Impatto B, rischio B, sforzo M. Priorità P2. Dipendenze: nessuna.
- Accettazione: nessun test da modificare tranne gli import; `Tuner.tsx` sotto circa 250 righe.

**ENG-10 – `isMicSupported()` valutato all'import**
- Problema: `Tuner.tsx:31` e `Onboarding.tsx:38` calcolano `const micSupported = isMicSupported()` a livello di
  modulo, mentre `useMicPitch` lo calcola a ogni mount (`useMicPitch.ts:28-35`, stato iniziale). Un test che
  cambia `navigator.mediaDevices` dopo l'import ottiene valori diversi tra Tuner, Onboarding e il resto
  (`unsupported.spec.ts` lo aggira con `addInitScript`).
- Proposta: usare lo `status` dell'hook (`mic.status === 'unsupported'`) come unica fonte.
- Impatto B, rischio B, sforzo S. Priorità P2. Dipendenze: nessuna.
- Accettazione: nessuna costante di modulo con `isMicSupported`; `unsupported.spec.ts` e i test componente verdi.

**ENG-11 – Prestazioni del ciclo audio e del canvas**
- Misura: YIN su 4096 campioni costa 0,06-0,34 ms per frame su Node/desktop (vedi sezione 1), contro un intervallo di
  50 ms (`useMicPitch.ts:13`). Anche con un telefono 10 volte più lento resta sotto il 7% dell'intervallo. Non
  giustifica un `AudioWorklet`: avrebbe bisogno di un file same-origin nel bundle e di test in Playwright.
- Problema: `Tuner.tsx:170-212` ridisegna il canvas a ogni `requestAnimationFrame` (60 Hz) anche quando la traccia è
  vuota o ferma; la finestra di analisi da 4096 campioni a 48 kHz è circa 85 ms, quindi la latenza percepita dello
  schermo è dell'ordine di 100-150 ms (stima da codice, non misurata). `setInterval` non è preciso in schede
  rallentate (il mic si ferma comunque in background).
- Proposta: (a) misurare su un telefono di fascia media con `performance.measure` in una build di prova, non
  committata; (b) non disegnare quando `trailSegments` è vuoto e la traccia è invariata; (c) non cambiare
  `FRAME_INTERVAL_MS` senza dati.
- Impatto B (batteria), rischio B, sforzo S. Priorità P2.
- Accettazione: nessuna regressione in `tuner.spec.ts`; numeri di (a) allegati alla PR.

**ENG-12 – Formattazione numerica e glifi fuori da `format.ts`**
- Problema: `Tuner.tsx:119-121` compone `+`, `−` (U+2212) e `±` direttamente (`${rounded > 0 ? '+' : …}`);
  CLAUDE.md prescrive che i numeri passino da `format.ts`. In `Piano.tsx:245` i separatori ` – ` e ` · ` sono nel
  codice. Il segno si comporta allo stesso modo in tutte e sei le lingue, ma non è localizzabile (non verificato per
  l'arabo o altre scritture, che oggi non sono supportate).
- Proposta: `formatSignedCents(n, language)` in `i18n/format.ts` con `Intl.NumberFormat` (`signDisplay: 'exceptZero'`)
  e test.
- Impatto B, rischio B, sforzo S. Priorità P2.
- Accettazione: nessun letterale di segno nel componente; `format.test.ts` esteso.

**ENG-13 – Riferimento fisso A4 = 440 Hz**
- Problema: `audio/midi.ts:1-2` fissa `A4_FREQUENCY`. Il valore è usato da motore, Accordatore e canto
  (`logic/singing.ts:8`). Per un accordatore vocale di solito basta; per un coro con riferimento 442 o per
  strumenti non è regolabile.
- Proposta: solo per decisione del PM. Se sì: una nuova impostazione (`Settings`, `sanitizeSettings`, chiavi
  i18n in sei lingue), passata come parametro alle funzioni pure, non come stato globale del modulo.
- Impatto incerto, rischio M, sforzo M. Priorità P2. Dipendenze: decisione di prodotto.
- Accettazione: se approvata, test di conversione con A4 diverso e persistenza con migrazione non necessaria
  (campo nuovo con default).

### Onboarding

**ENG-14 – Il controllo dell'estensione resta senza azione se il microfono si ferma**
- Problema: `RangeCheck` (`Onboarding.tsx:246-353`) mostra i pulsanti "Riprova" e "Avanti" solo dopo una nota catturata
  (righe 332-351). Se il microfono si ferma (app in background, traccia terminata, permesso revocato: `useMicPitch`
  passa a `idle` o `error`), l'utente vede il messaggio o niente e l'unica via è "Indietro" o "Salta". Non c'è un
  pulsante per riprovare l'avvio. Verificato solo per lettura del codice; l'E2E esistente copre solo il salto
  (`microphone.spec.ts:80`).
- Proposta: se `micStatus !== 'listening'` e non c'è una nota catturata, mostrare un pulsante di avvio (gesto utente)
  che chiama `mic.start()`; test di componente (stato `idle` dopo `sendToBackground`) e un E2E per il caso in
  background.
- Impatto M, rischio B, sforzo S. Priorità P1. Dipendenze: nessuna.
- Accettazione: i due test sopra; focus ben gestito sul nuovo pulsante.

**ENG-15 – Logica del flusso di onboarding dentro il componente**
- Problema: le regole "le voci contano come confermate solo dopo Avanti" (`Onboarding.tsx:83-85`), la macchina
  `low → high → misurato` (`RangeCheck`, righe 258-301) e l'ordine dei passi (`PROGRESS`, `goTo`) sono nel
  componente, senza un modulo puro come `app/round.ts` o `functional/app/round.ts`. Gradi tiene queste regole in
  riduttori testabili senza DOM.
- Proposta: `logic/onboarding.ts` (o `app/onboardingFlow.ts`) con riduttore `{ step, voices, measured, edge, notes }`
  e test unit; il componente resta presentazione. Includere il caso "nota alta sotto la nota bassa"
  (`voicesForRange` ordina già gli estremi con `sortedRange`, quindi il risultato è corretto, ma il caso non ha un
  test sul flusso).
- Impatto B-M, rischio B, sforzo M. Priorità P2. Dipendenze: ENG-14 (stessa area).
- Accettazione: riduttore con test; `Onboarding.tsx` sotto circa 250 righe; `Onboarding.test.tsx` e
  `onboarding.spec.ts` invariati.

**ENG-16 – Accessibilità del controllo dell'estensione**
- Problema: la nota in ascolto è `aria-hidden` (`Onboarding.tsx:320`) e la nota catturata compare senza regione live
  (riga 317). Un utente di screen reader sente la propria voce ma non riceve conferma della nota registrata. L'anello
  di tenuta è un `progressbar` (`HoldRing`), quindi il progresso è annunciato.
- Proposta: regione `aria-live="polite"` con "Nota bassa: Do3" alla cattura, una chiave i18n nuova in sei lingue
  (`translations.test.ts` impone placeholder e chiavi).
- Impatto M (accessibilità), rischio B, sforzo S. Priorità P2.
- Accettazione: test di componente sul testo della regione; sei dizionari aggiornati.

### Piano

**ENG-17 – I tasti del computer usano `e.key`, non la posizione fisica**
- Problema: `Piano.tsx:155` legge `COMPUTER_KEYS[e.key.toLowerCase()]` (`logic/piano.ts`, mappa `a w s e d f t g y h u j k`).
  Su tastiere AZERTY, QWERTZ e Dvorak i tasti fisici non formano la riga centrale: su AZERTY `a` e `w` sono in
  altre posizioni, quindi la "tastiera" non è più contigua. Le lettere della mappa sono pensate per QWERTY.
  Non c'è modo di cambiare ottava (il Do centrale è fisso). Non verificato su hardware: deduzione dalla specifica
  di `KeyboardEvent.key` e `code`.
- Proposta: mappare `e.code` (`KeyA`, `KeyW`, …) in `logic/piano.ts` con funzione pura `computerKeyOffset(code)` e test;
  facoltativo: Z/X per l'ottava.
- Impatto M (utenti desktop non QWERTY), rischio B, sforzo S. Priorità P1. Dipendenze: nessuna.
- Accettazione: test unit della funzione; test E2E `piano.spec.ts` (riga 49) aggiornato in modo coerente.

**ENG-18 – La riproduzione dell'ultimo intervallo non si ferma lasciando la pagina**
- Problema: con `!active`, `Piano.tsx:107-115` rilascia le note tenute e chiama `onStop` del solo `replay` di Gradi;
  `replayLast` (righe 178-191) avvia `playInterval` e nessun effetto lo ferma al cambio pagina. Il suono continua
  per la sua durata mentre l'utente è su un'altra pagina. CLAUDE.md afferma che la pagina "stops when the page leaves
  the view". Verificato per lettura; non provato in un browser.
- Proposta: `stopAll()` nell'effetto `!active` (il motore ferma anche le note tenute) e nello smontaggio; test
  componente con il motore finto che registra `stopAll`.
- Impatto B-M, rischio B, sforzo S. Priorità P1. Dipendenze: nessuna.
- Accettazione: il test sopra; E2E `piano.spec.ts` invariato.

**ENG-19 – Rendering di 88 tasti a ogni pressione**
- Problema: `press` crea un nuovo `Set` (`Piano.tsx:81`) e `keyHandlers` costruisce un oggetto di handler per ognuno
  degli 88 pulsanti a ogni render (righe 210-238, 288-315): ogni tocco ridisegna l'intera tastiera, in particolare
  con accordi a più dita. Non misurato; su telefoni economici potrebbe emergere come scatto.
- Proposta: componente `PianoKey` con `React.memo` e callback stabili (`press`, `release` già `useCallback`);
  misura prima/dopo con il profiler di React.
- Impatto B (incerto), rischio B, sforzo S. Priorità P2.
- Accettazione: i test `Piano.test.tsx` e `piano.spec.ts` verdi; numero di render per pressione documentato.

**ENG-20 – Due vie per la stessa chip di replay**
- Problema: `Piano` riceve `lastQuestion` (intervalli) e `replay` (Gradi) e disegna due chip distinte
  (`Piano.tsx:254-279`); `App.tsx` passa sempre una sola delle due (`lastQuestion={pianoReplay ? null : lastQuestion}`).
  Il contratto è implicito e il componente conosce il dominio Intervalli (`Question`, `intervalName`, `playInterval`).
- Proposta: un unico descrittore di replay `{ label, icon, onReplay, onStop, keys?: { start, end } }`
  costruito da `App` per entrambi i domini; `Piano` smette di importare `logic/question` e `audio/engine` per il replay.
- Impatto B, rischio M (`App.pianoChip.test.tsx` e E2E `piano.spec.ts:27`), sforzo M. Priorità P2. Dipendenze: ENG-02 (App) e ENG-18.
- Accettazione: nessun import di dominio in `Piano.tsx` oltre alla tastiera; test della chip invariati.

### Motore audio

**ENG-21 – `audio/engine.ts` è provato solo da E2E; nessun test unit con `AudioContext` finto**
- Problema: 527 righe senza un test diretto (CLAUDE.md: "0% by design"). Contiene logica con rischio reale:
  generazione (`stopAll` incrementa `generation`, `resumeUnlessStopped`), pulizia dei nodi (`releaseVoice`),
  rilascio minimo di una nota tenuta (`HELD_MIN_SOUND`), budget di parziali per `playSchedule`. `envelope.ts` ha
  già i test della parte pura.
- Proposta: un `FakeAudioContext` in `src/test/` che registra nodi e chiamate `start/stop/set*AtTime`, e test unit del
  motore (ordine di `stopAll` e riproduzione successiva, `visibilitychange`, nessun nodo orfano dopo `onended`).
  Contraddice la riga della tabella "Unit: Fakes: none" di CLAUDE.md, quindi serve l'approvazione del PM e
  l'aggiornamento della documentazione.
- Impatto M, rischio B (solo test), sforzo M. Priorità P1. Dipendenze: nessuna.
- Accettazione: copertura dei punti elencati; CLAUDE.md aggiornato; nessuna modifica a `engine.ts` nella stessa PR.

**ENG-22 – Gestione dell'interruzione (`interrupted`/`suspended`) solo in riproduzione e solo alla prossima nota**
- Problema: `bindLifecycle` (`engine.ts:118-129`) sospende il contesto in background e non lo riattiva; la ripresa
  avviene al successivo `playX`. Non esiste ascolto di `statechange`. `startHeldNote` (righe 493-527) chiama
  `ensureRunning` senza attenderlo: la prima nota del Piano dopo un'interruzione parte quando il contesto riprende
  (il suo orologio è fermo), con un ritardo che dipende dal dispositivo. Il contesto non viene mai chiuso; il
  microfono crea e chiude un secondo contesto a ogni avvio (`useMicPitch.ts:94`).
- Proposta: un solo punto (`audio/context.ts`) che osserva `statechange`, tenta `resume()` al primo gesto e
  riporta lo stato alla UI solo se la riproduzione fallisce (già esiste `audioError`). Provare su iPhone reale
  (riproduzione, microfono, standalone, `interrupted`), come richiede CLAUDE.md.
- Impatto A (iOS), rischio M, sforzo M. Priorità P1. Dipendenze: ENG-21 (test) e ENG-07 (stessa politica).
- Accettazione: test con contesto finto; checklist manuale iPhone nel testo della PR.
- Non verificato: tutto il comportamento iOS.

**ENG-23 – Tre vie di riproduzione parallele nel motore**
- Problema: `playInterval` (`engine.ts:395-413`), `playSequence` (419-435) e `playSchedule` (453-475) ripetono lo stesso
  schema (`stopAll`, `resumeUnlessStopped`, calcolo di `t0`, `scheduleNote`), con ritardi diversi
  (`STOPPED_LEAD` contro `STOPPED_LEAD + LEAD_PER_NOTE·n`) e tipi di ritorno diversi (numero contro
  `ScheduleResult`).
- Proposta: esprimere intervallo e sequenza come note di `playSchedule` (i tempi vengono già da
  `intervalTiming`/`sequenceTiming`) e restituire sempre `{ total, startsInMs }`. Il comportamento udibile deve
  restare invariato: confronto per orecchio e test E2E reali.
- Impatto M (coerenza, ENG-05), rischio M (suono), sforzo M. Priorità P2. Dipendenze: ENG-21.
- Accettazione: test unit del motore invariati nei risultati di scheduling; `listening.spec.ts`,
  `singing.spec.ts` verdi; verifica d'ascolto documentata.

### Trasversali

**ENG-24 – Pagine pesanti nel bundle principale**
- Problema: un solo chunk da 495 kB (147,6 kB gzip). Stats, Settings, Onboarding, Tuner e Piano sono caricati al
  primo avvio anche se usati raramente; Gradi non fa eccezione.
- Proposta: `React.lazy` per `Stats`, `Settings`, `Onboarding`, `Piano`, `Tuner` e la pagina Gradi, con
  `Suspense` e senza flash di contenuto. Aggiornare il precache PWA (resta offline) e verificare la CSP.
- Impatto M (avvio su reti lente), rischio M (focus, animazioni, test E2E sul pager), sforzo M. Priorità P2.
- Accettazione: chunk iniziale inferiore di almeno il 25% (da misurare), `pwa.spec.ts` e `navigation.spec.ts` verdi.

**ENG-25 – Lacune di E2E e CI per le sezioni**
- Problema: (a) il Piano non ha test `@engines`: la pressione di un tasto usa `startHeldNote`, il percorso più
  vicino a iOS Safari, ma gira solo su Chromium; (b) `tuner.spec.ts` e `onboarding.spec.ts` sono solo `phone`
  (la variante landscape è coperta solo dalla visibilità dei pulsanti in `smoke.spec.ts`); (c) la CI non ha
  controlli automatici di accessibilità, né soglia sulla dimensione del bundle, né `npm audit --omit=dev`;
  (d) `retries: 1` in CI (`playwright.config.ts:48`) è dichiarato rete di sicurezza, ma non ho dati sulle
  riesecuzioni passate.
- Proposta: taggare `@engines` un caso di Piano che non usa il microfono; un test `@layout` per Accordatore e
  Onboarding (riga voce, passo estensione); passo CI con `npm audit --omit=dev` e controllo di dimensione. Un
  controllo `axe` richiede una nuova dipendenza: chiedere prima.
- Impatto M, rischio B, sforzo S-M. Priorità P2. Dipendenze: nessuna.
- Accettazione: i test passano con `--repeat-each=3` su tutti i progetti dove sono taggati; job CI aggiunti.

**ENG-26 – Debito documentale sul lato Intervalli**
- Problema: 26 moduli di `logic/`, `app/`, `audio/` su 38 non hanno JSDoc di modulo nelle prime righe (elenco in
  fondo); gran parte della conoscenza sta in CLAUDE.md, che per Intervalli è meno dettagliato che per Gradi. Esempi:
  `useMicPitch.ts`, `usePlayback.ts`, `useSingAttempt.ts` (che ha una buona descrizione dopo gli `import`),
  `logic/question.ts`, `logic/stats.ts`. Manca un documento di decisioni per Accordatore, Piano e Onboarding
  paragonabile a `docs/functional/README.md`.
- Proposta: header di modulo per i 26 file (costanti, forma dei dati, regole), con i valori che oggi sono solo in
  CLAUDE.md; un `docs/` breve per le decisioni di Accordatore/Piano/Onboarding quando l'epica li fissa.
  Nessuna modifica di comportamento.
- Impatto B, rischio B, sforzo M (molti file, poco codice). Priorità P2. Dipendenze: dopo ENG-02, ENG-09 e ENG-15
  per non documentare strutture destinate a cambiare.
- Accettazione: ogni modulo elencato ha un header; CLAUDE.md e i JSDoc non si contraddicono (controllo a mano).

Moduli senza header nelle prime due righe: `logic/{adaptive,attempt,intervals,levels,mastery,modes,piano,pool,question,scale,score,session,singing,stats,voices}.ts`,
`app/{round,useDayStreak,useLevelSuggestion,useMicFrames,usePersistentState,usePlayback,useSaveNotice,useSingAttempt,useSingRound}.ts`,
`audio/{midi,useMicPitch}.ts`.

## 5. Punti verificati e senza azione

- Frame del microfono: passano da ref e da `FrameHandler` registrato (`useMicFrames.ts`), non da stato React; il
  Tuner scrive nel DOM tramite ref. Nessuna azione.
- Permessi e pulizia del microfono: `useMicPitch` scarta un avvio il cui permesso arriva dopo uno stop
  (`generation`), condivide richieste concorrenti e ferma le tracce in background e allo smontaggio; ha 6 test.
  Resta il caso di ENG-07.
- Errori di storage: `versionedStore.save` restituisce `false` e `SaveNotice` lo mostra; `load` non lancia mai.
- i18n: nessun testo utente hard-coded rilevato con grep; i plurali passano da `t.plural`. Eccezione: ENG-12.
- Tipi: `tsc -b` passa, senza `any` né `@ts-ignore` nel codice di produzione.
- Codice morto: non ho eseguito uno strumento dedicato (nessuno è configurato nel repository); il grep di
  simboli non ha mostrato esportazioni evidentemente inutilizzate nei moduli esaminati, ma non è un'analisi
  completa.

## 6. Tabella riepilogativa

| ID | Sezione | Titolo | Impatto | Rischio | Sforzo | Priorità | Dipende da |
|---|---|---|---|---|---|---|---|
| ENG-01 | Intervalli | Salvataggio al mount e dati di versione futura | M | B | S | P1 | – |
| ENG-02 | Intervalli | Hook `useIntervalTraining` fuori da `App.tsx` | M | M | L | P1 | ENG-01 |
| ENG-03 | Intervalli | Test per hook `app/*` e `points.ts` | B-M | B | S+M | P2 | ENG-02 |
| ENG-04 | Intervalli / Gradi | Duplicazioni `Rng`, adattivo, maestria | B | M | M | P2 | decisione |
| ENG-05 | Intervalli | `playing` senza latenza di uscita | B | B | S | P2 | ENG-23 |
| ENG-06 | Intervalli | Confini di import non imposti, componenti neutri | B | B | S | P2 | – |
| ENG-07 | Accordatore | `AudioContext` sospeso/interrotto dopo l'avvio | A | M | M | P1 | – |
| ENG-08 | Accordatore | Test di componente del Tuner | M | B | S | P1 | – |
| ENG-09 | Accordatore | Coesione di `tuner.ts` e `Tuner.tsx` | B | B | M | P2 | – |
| ENG-10 | Accordatore | `isMicSupported()` all'import | B | B | S | P2 | – |
| ENG-11 | Accordatore | Canvas a 60 Hz e misure su telefono | B | B | S | P2 | – |
| ENG-12 | Accordatore / Piano | Segni e separatori fuori da `format.ts` | B | B | S | P2 | – |
| ENG-13 | Accordatore | A4 fisso a 440 Hz | incerto | M | M | P2 | PM |
| ENG-14 | Onboarding | Nessuna azione se il mic si ferma nel range check | M | B | S | P1 | – |
| ENG-15 | Onboarding | Flusso in un riduttore puro | B-M | B | M | P2 | ENG-14 |
| ENG-16 | Onboarding | Annuncio della nota catturata | M | B | S | P2 | – |
| ENG-17 | Piano | Tasti del computer per posizione (`e.code`) | M | B | S | P1 | – |
| ENG-18 | Piano | Replay non fermato lasciando la pagina | B-M | B | S | P1 | – |
| ENG-19 | Piano | Rendering di 88 tasti a ogni tocco | B | B | S | P2 | – |
| ENG-20 | Piano | Due chip di replay con un contratto implicito | B | M | M | P2 | ENG-02, ENG-18 |
| ENG-21 | Motore audio | Test unit con `AudioContext` finto | M | B | M | P1 | approvazione PM |
| ENG-22 | Motore audio | Politica di interruzione e `startHeldNote` | A | M | M | P1 | ENG-07, ENG-21 |
| ENG-23 | Motore audio | Unificare `playInterval`/`playSequence`/`playSchedule` | M | M | M | P2 | ENG-21 |
| ENG-24 | Trasversale | Caricamento differito delle pagine pesanti | M | M | M | P2 | – |
| ENG-25 | Trasversale | Lacune E2E e CI | M | B | S-M | P2 | – |
| ENG-26 | Trasversale | Debito documentale sul lato Intervalli | B | B | M | P2 | ENG-02, ENG-09, ENG-15 |

Ordine consigliato per l'epica: ENG-01, ENG-17, ENG-18, ENG-14, ENG-08 (piccoli, indipendenti), poi ENG-21 con
ENG-07 e ENG-22 (politica di interruzione), poi ENG-02 come base per il resto di Intervalli.
