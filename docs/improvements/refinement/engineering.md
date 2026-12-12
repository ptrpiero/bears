# Refinement tecnico dell'epica #165 (engineering lead)

Autore: engineering lead. Base: `main` a `8c47a76`. Metro di paragone: `src/functional/` e `docs/functional/engineering.md`.
Ho letto `stories.md`, i tre audit, `pm.md` e il codice di ogni modulo citato. Ho eseguito `npm run build` (495,18 kB, 147,61 kB gzip, 31 voci di precache, 643,5 KiB) e una build di misura con chunk manuali (vedi S-69, nessun file del repository modificato). Non ho modificato `src/`, `e2e/` né `stories.md`. Non ho eseguito i test E2E (non servivano per fissare i fatti qui sotto).

Convenzioni: «PR» = una pull request autonoma con lint, `npm test` e `npm run build` verdi. «Nuova issue» = sotto-storia da creare. Le costanti nuove vanno importate nei test, mai copiate (CLAUDE.md). I valori numerici che spettano al musicologo sono scritti come **Richiesta al musicologo (RM-n)** e hanno un valore provvisorio, quello usato nel piano: la PR può partire con il valore provvisorio e cambiare solo la costante. Le richieste al designer sono **RD-n**, quelle al PO **RPO-n**.

## 0. Fatti verificati nel codice che correggono o precisano le storie

| # | Storia | Fatto | Conseguenza |
|---|---|---|---|
| F-1 | S-01 | Il criterio «dopo un esercizio la chiave resta identica» non è raggiungibile: rispondere a una domanda scrive statistiche e punteggi adattivi (`recordResult`), e una chiave di versione futura non si può fondere. | Il criterio diventa: navigazione, apertura dei fogli, Start, Salta e Home non scrivono nulla; la prima modifica reale scrive solo la chiave modificata (e sovrascrive la versione futura: accettato, app prototipo). |
| F-2 | S-01 | `App.session.test.tsx` «shows a discreet notice once per session» (riga 76) si aspetta `setItem` già al primo render. | Il test va cambiato nella stessa PR: il notice compare alla prima modifica (cambio palette), non all'avvio. |
| F-3 | S-06 | `HIT_HOLD_MS` è usato solo in `attempt.ts` e nei test (`attempt.test.ts`, `App.sing.test.tsx`, commenti in `test/mic.ts` e `e2e/singing.spec.ts`); Gradi non lo importa. Il test «a wrong note sung without pause ends after MAX_ATTEMPT_MS» (`App.sing.test.tsx:313`) e `attempt.test.ts:259-260` contraddicono D-G e vanno riscritti. | Vedi S-06. |
| F-4 | S-11 | Il Piano ferma già il replay di Gradi (`replay.onStop` su `!active` e a smontaggio, `Piano.tsx:97-104`). Il buco è la chip di Intervalli: `replayLast` chiama `playInterval` direttamente e nessuno lo ferma. Chiamare `stopAll()` incondizionato a smontaggio sarebbe un bug: il pager si smonta quando parte un esercizio e `stopAll` ucciderebbe l'autoplay appena avviato. | Si ferma solo ciò che il Piano ha avviato (flag). |
| F-5 | S-18 | In ESLint flat config un secondo blocco con `no-restricted-imports` **sostituisce** le opzioni del primo, non le fonde. Il blocco esistente di `src/**` (pattern `functional/`) sarebbe perso per `src/{logic,audio,app}`. Inoltre `logic/singing.ts` importa `audio/midi` (puro) e deve restare lecito. | Il blocco nuovo ripete il pattern `functional/` e vieta di `audio/` solo `engine`, `context` e `useMicPitch`. |
| F-6 | S-18 | Spostare `SingFeedback.tsx` in `components/shared/` non serve a nessuna regola (il confine riguarda `logic/audio/app` verso `components`), tocca almeno 6 file e Gradi, e confligge con S-24. | Scartato; resta solo `playOptions` → `logic/settings.ts`. |
| F-7 | S-23, S-10 | Su tastiere AZERTY le cifre della riga alta richiedono Maiusc: `e.key` dà `&`, `é`… (Gradi usa `e.key` con `1`–`7`, per Intervalli con `1`–`9`,`0` non basta). | Cifre per `e.code` (`Digit1`…, `Numpad1`…); lettere `R`/`N` per `e.key`. Il Piano per `e.code` (S-10). |
| F-8 | S-59 | Gli id `m9 M9 m10 M10` esistono solo se S-35 estende `IntervalId`; la storia dichiara «dipende da: nessuna». | S-59 dipende da S-35 (Fase 3 precede Fase 4: nessun costo). |
| F-9 | S-24 | I tasti si accendono «in sequenza»: servono gli istanti reali di inizio. `playInterval` restituisce solo la durata; `startsInMs` esiste solo in `playSchedule`. | S-68 va anticipato prima di S-24 (vedi §2). |
| F-10 | S-53 | Il PM (`pm.md` §2) mette «voci oltre SATB (MUS-25)» tra i non-obiettivi, ma S-53 le chiede. | S-53 si riduce al range libero; i nuovi tipi di voce sono scartati (RPO-1). |
| F-11 | S-51, S-41 | S-51 assegna «tolleranza iniziale», S-41 la rende automatica per livello: due fonti. | S-51 assegna solo `level` e `singLevel`; la tolleranza segue S-41. |
| F-12 | S-69 | Misura (vedi S-69): caricare in modo differito Stats, Impostazioni+Temi, Onboarding, Piano, Accordatore e i componenti di Gradi toglie ~21,6% dei byte e ~23% del gzip, non il 25%. Gli hook e la logica di Gradi restano nel chunk iniziale (il serbatoio dei giorni di pratica e la pagina Gradi li usano subito). | Criterio rivisto; il resto richiede le lingue differite (S-69b, decisione del PO). |
| F-13 | S-16 | `engine.ts` usa `document` (guardato) e `window.setTimeout` (non guardato): in `node` basta `vi.stubGlobal('window', globalThis)` e un `document` finto, senza happy-dom e senza toccare `engine.ts` (la storia vieta di toccarlo nella stessa PR). | Il test del motore sta nel progetto `unit` (`src/audio/engine.test.ts`). |
| F-14 | S-13 | Anche `PracticeChoice.tsx:8` ha la costante di modulo `micSupported = isMicSupported()`; la storia non la nomina. | Incluso. |
| F-15 | S-62 | `Intl.NumberFormat` con `signDisplay: 'exceptZero'` scrive `0` per lo zero, il codice di oggi scrive `±0`. | Accettato: lo scarto 0 si legge «0 cent». |
| F-16 | S-08 | Il passo dell'intervallo ha già in alto «Indietro» e «Salta» (`Onboarding.tsx:96-125`): il terzo criterio (permesso negato) è già soddisfatto dalla UI. Manca invece il riavvio del microfono anche per **Riprova** e per il passaggio basso→alto. | Vedi S-08. |
| F-17 | S-26/S-29/S-30 | Le statistiche sono tally per giorno (`logic/stats.ts`): non esiste un registro delle singole risposte, quindi la padronanza «sulle ultime N risposte» e lo «stint» richiedono un registro nuovo (come `recent` di Gradi). | Campo `recent` nella chiave `stats` (S-26.1). S-30 dipende da S-26. |
| F-18 | S-02 (non mia) | `playwright.config.ts` ha solo il viewport 915×412 per `phone-landscape`; le storie S-02/S-03 chiedono 844×390 e 667×375. | Segnalato al designer: servono progetti o `test.use({ viewport })` per i due valori. |

## 1. Testi esatti da cambiare in CLAUDE.md

Ogni PR cita il suo blocco. Le righe sono quelle di oggi.

**C-1 (D-F, nessuna migrazione; PR di S-26.1, la prima che cambia la forma dei dati).** In **Persistence**, sostituire
`each versioned with a migrations table and validated on load with \`is*\` guards from the logic modules: a version bump never resets user data.`
con
`each versioned with a migrations table and validated on load with \`is*\` guards from the logic modules. Until the app leaves the prototype stage (decision D-F of #166) a change of shape may discard what the guards no longer recognise instead of migrating it; an unknown or future version is never overwritten by a load (nothing is saved until the data has changed since it was loaded).`
e, nello stesso paragrafo, `an incompatible change of shape: bump the version and add a migration.` con `an incompatible change of shape: bump the version (add a migration only when the old data is worth keeping).`

**C-2 (D-C, `FakeAudioContext`; PR di S-16.1).** Nella tabella **Tests**, riga Unit, colonna Fakes: sostituire `none (inject \`Rng\`…` con
`none, except \`audio/engine.test.ts\` (the Web Audio API, \`FakeAudioContext\` of \`src/test/audioContext.ts\`; inject \`Rng\`…`
e nella riga Component, in fondo alla colonna Fakes, aggiungere `; \`audio/useMicPitch.test.tsx\` runs the real hook on the same \`FakeAudioContext\``. Nel paragrafo **Rules for every test** aggiungere in fondo: `The \`FakeAudioContext\` is the only fake of a browser API allowed in a test of \`src/\`; it exists for \`audio/engine.ts\` and \`audio/useMicPitch.ts\` and nowhere else.` Nel paragrafo **Component tests**, `Do not fake \`setTimeout\`` diventa `Do not fake \`setTimeout\` in a test that uses Testing Library's waits (\`audio/*.test.*\` and the unit tests may, with \`vi.useFakeTimers\`, because they use none)`.

**C-3 (S-06).** In **Singing**: `ends on silence, a second tap or once the target note has been held in tune for \`HIT_HOLD_MS\` (no need to stop singing)` → `ends on silence, a second tap or once a stable note has lasted \`NOTE_HOLD_MS\`, in tune or not (no need to stop singing)`; `(\`noteProgress\`, full at \`MIN_NOTE_MS\`, the same in tune or not)` → `(\`noteProgress\`, full at \`NOTE_HOLD_MS\`, the very moment the attempt closes, the same in tune or not)`. Nel paragrafo **Component tests**: `(and shorter than \`HIT_HOLD_MS\`, which ends the attempt on a hit)` → `(and shorter than \`NOTE_HOLD_MS\`, which ends the attempt)`.

**C-4 (S-15.1).** Nella **Map**, dopo `\`App.tsx\` and its hooks in \`src/app/*\` hold all app state`: `... (the interval exercise's flows are \`app/useIntervalTraining.ts\`; \`App.tsx\` is the bridge with Degrees and the layout)`. In **Tests / Component tests**, dopo `single components only when a flow would be much heavier`: `; hooks of \`src/app/*\` and \`src/functional/app/*\` with \`renderHook\` when driving them through the app would take many steps`.

**C-5 (S-18).** In **Architecture / Map**: `Modules under \`src/logic\`, \`src/audio\` and \`src/app\` never import from \`src/components\`` aggiungere `; \`src/logic\` imports of \`src/audio\` only the pure \`midi\`, never \`src/app\`; ESLint enforces both (\`eslint.config.js\`, \`src/test/lintBoundaries.test.ts\`)`.

**C-6 (S-33/S-39).** In **Practices and pools** sostituire la frase sui livelli con la tabella finale e `With a numbered sing level the level decides the direction and the direction chip is hidden` con `With a numbered level, in listening and in singing, the level decides the directions and the mode chip is hidden`; aggiungere `levels are 1–8 (\`MAX_LEVEL\`), a stored level above it is brought to 8`. Rimuovere ogni riferimento a `DESCENDING_UNLOCK_RUN` (S-39).

**C-7 (S-26/S-29/S-30).** In **Level suggestions** sostituire il testo con la regola su finestra: `the lower level after \`LEVEL_DOWN_MIN_WRONG\` wrong answers among the last \`LEVEL_DOWN_WINDOW\` of the current stint, the next level once every interval of the level (per direction of the pool) is solid over its last answers of the stint (\`logic/mastery.ts\`, read from \`StatsHistory.recent\`); no minimum number of days`. In **Statistics** aggiungere `\`StatsHistory.recent\` (the capped log of answers, per practice) and \`DayRecord.confused\` (asked → chosen)`.

**C-8 (S-07/S-43).** In **i18n**, dopo `\`noteNames\``: `\`flatNoteNames\`, \`spokenNoteNames\`, \`spokenFlatNoteNames\` (the same 12 names with ♭, and both spelled as words for screen readers: "C sharp", "Do diesis"; the ♯ and ♭ glyphs are visible text only, never in an \`aria-label\` or a live region)`; **Numbers** aggiungere `\`formatSignedCents\``; **Settings** (Header section) aggiungere il campo `accidentals`.

**C-9 (S-69/S-70).** In **Commands** aggiungere `node scripts/check-bundle-size.mjs   # entry-chunk budget (after npm run build)`; in **Definition of done** aggiungere `run \`node scripts/check-bundle-size.mjs\` when a change adds an import to the entry chunk`.

## 2. Ordine di merge e dipendenze corrette

Le dipendenze dichiarate in `stories.md` sono mantenute salvo dove indicato (**in grassetto** le modifiche).

- **Fase 0** (tutte indipendenti, ordine libero): S-01, S-06, S-07, S-08, S-09, S-10, S-11, **S-78** (anticipabile qui: una riga di logica e un test), S-62 (può viaggiare con S-07).
- **Fase 1**: **S-16.1 (finto condiviso) → S-12 → S-16.2 (test del motore) → S-17**; S-13, S-14, S-19, S-18 liberi; S-15.1 → S-15.2 (S-15 dopo S-01).
- **Fase 2**: **S-26.1 → S-26.2 → S-29 → S-30** (S-30 dipende ora da S-26), poi S-27, S-28; **S-68 anticipato qui, subito dopo S-16.2 e prima di S-22 e S-24**; S-24 dopo S-68; S-23 dopo S-04 e S-22; S-31.1 dopo S-15; **S-31.2 dopo S-30**.
- **Fase 3**: S-33.1 → S-33.2 → S-34 → S-35; S-38 dopo S-06; S-39 dopo S-33 e S-38; S-32 dopo S-26 e (per i cent con segno) dopo S-38.1.
- **Fase 4**: S-43 (dopo S-07), S-46, S-47, S-49 → S-50, S-51 (dopo S-33, S-39), **S-59 dopo S-35**, S-60.
- **Fase 5**: **S-67 prima di S-63** (stesso loop di disegno), S-64, S-65, S-66 (dopo S-11, S-15), S-69, S-70, S-71 (ultima), S-72, S-73, S-74, S-75, S-76, S-77, S-79.

Ordine suggerito del filone audio: S-16.1, S-12, S-16.2, S-17, S-68, S-22, S-24. Gli ultimi tre non cambiano l'API di chi chiama, salvo il tipo di ritorno (S-68).

Conflitti tra storie da risolvere (decisioni mie, dove sono nel mio campo; le altre sono richieste):
1. S-68 prima di S-24 (F-9): decisione mia, il PM aggiorna la fase.
2. S-30 dipende da S-26 (F-17): decisione mia.
3. S-53 contro i non-obiettivi del PM (F-10): RPO-1.
4. S-51 contro S-41 sulla tolleranza (F-11): decisione mia.
5. S-67 e S-63 sullo stesso file: decisione mia (ordine).

## 3. Storie

Le storie sono in ordine di numero. Ogni sezione ha Decisione, Piano tecnico, Criteri di accettazione (sostitutivi o aggiuntivi), Rischi. I test usano `renderApp()`, `seedSettings` e le funzioni dell'app, mai JSON scritto a mano e mai `data-testid` (regole CLAUDE.md).

### S-01 Una versione più recente dei dati non viene sovrascritta

**Decisione.** Tieni, con il criterio corretto (F-1, F-2). Nessuna copia di backup: l'app è un prototipo (D-F).

**Piano tecnico.**
1. `src/app/usePersistentState.ts`: per ogni chiave una baseline come in `useFunctionalStore.ts:62-69`.
   ```ts
   const [loadedSettings] = useState(loadSettings);
   const [settings, setSettings] = useState(loadedSettings);
   const [loadedHistory] = useState(loadStats);
   const [history, setHistory] = useState(loadedHistory);
   const [loadedAdaptive] = useState(() => decayScores(loadAdaptive(), new Date())); // il decadimento fa parte della baseline
   const [adaptive, setAdaptive] = useState(loadedAdaptive);
   ```
   Un helper locale `useSaveOnChange(value, loaded, save, onSaved)` con `useEffect(() => { if (value !== loaded) onSaved(save(value)); }, [...])`. I tre `useEffect` attuali (righe 30-40) spariscono.
2. `resetStats` non cambia: crea oggetti nuovi, quindi scrive (azione esplicita dell'utente, anche su dati di versione futura: accettato).
3. `src/test/storageKeys.test.ts` non cambia. `storage.ts` non cambia (la regola «versione sconosciuta → `empty()`» resta; è il salvataggio a non partire).
4. Aggiornare `App.session.test.tsx` (F-2): il test «shows a discreet notice once per session» rompe lo storage, cambia la palette dal foglio Temi e poi si aspetta il notice; le asserzioni su «una volta per sessione» restano.
5. Header di `usePersistentState.ts`: dire «saved only after the value has changed since load».

**Criteri di accettazione (sostitutivi).**
- Per ciascuna delle tre chiavi con `version: 99` (si parte da `saveSettings`/`saveStats`/`saveAdaptive` e si cambia solo il campo `version` del JSON ottenuto), dopo `renderApp()`, il giro delle quattro pagine, l'apertura di Impostazioni, Temi e Statistiche, Start e Salta di un round di ascolto e Home, il valore della chiave è identico (`getItem` uguale) e `setItem` non è stato chiamato su nessuna delle tre.
- Un avvio senza modifiche non chiama `setItem` per `settings`, `stats`, `adaptive`.
- Cambiare la palette chiama `setItem` solo per la chiave `settings`.
- Rispondere a una domanda scrive `stats` e `adaptive` e non `settings`.
- Il test sul notice (sopra) passa dopo il primo cambio.

**Test da scrivere.** Componente `src/App.persistence.test.tsx` (nuovo): i quattro punti sopra con uno spy su `Storage.prototype.setItem`. Nessun unit: la logica di `versionedStore` non cambia.

**Rischi.** (1) Il `SaveNotice` non compare più all'avvio con storage pieno o bloccato, ma alla prima modifica: dichiarato in F-1. (2) Un test che dava per scontato il salvataggio all'avvio: ho cercato `setItem`/`saveNotice` e ho trovato solo `App.session.test.tsx` e `App.degrees.test.tsx` (quest'ultimo riguarda la chiave funzionale, già con baseline). (3) `decayScores` restituisce lo stesso oggetto se `days <= 0`: la baseline è comunque l'oggetto restituito, nessuna differenza.

### S-06 Il tentativo di canto si chiude dopo 2 s di nota stabile e l'anello lo mostra

**Decisione.** Tieni, modifica. La costante si chiama `NOTE_HOLD_MS` (non descrive più il solo centro). Il resto è D-G.

**Piano tecnico.**
1. `src/logic/attempt.ts`:
   - Rinominare `HIT_HOLD_MS` in `NOTE_HOLD_MS = 2000`, doc: «A stable note held this long ends the attempt, in tune or not (the ring that shows it is pitch-neutral)».
   - `isAttemptOver(samples, now)` perde `targetMidi` e `tolerance`: `if (last && last.end - last.start >= NOTE_HOLD_MS) return true;` al posto della riga con `evaluateNote(...).hit`. Il resto (MAX_ATTEMPT_MS, silenzio `END_SILENCE_MS`) resta.
   - `noteProgress(samples, now)`: ultimo tratto stabile `current = runs.at(-1)`; se `now - current.end <= MAX_GAP_MS` torna `min(1, (current.end - current.start) / NOTE_HOLD_MS)`; altrimenti (voce ferma) la frazione dell'ultima nota catturata (`runs.filter(isNote).at(-1)`) o 0 se non ce n'è. Resta vero che nessun argomento riceve il bersaglio.
   - Header e JSDoc: l'anello non segna più la cattura a `MIN_NOTE_MS`; `MIN_NOTE_MS` serve solo a decidere cosa vale come nota.
2. `src/app/useSingAttempt.ts`: `isAttemptOver(items, time)`; aggiornare il commento di classe («held hit» → «a held note»).
3. `src/components/SingFeedback.tsx` (`HoldRing`) e `src/components/holdRing.ts`: solo la documentazione («fills while a stable note is held, up to NOTE_HOLD_MS»). `useVoiceMeters.ts:98` non cambia (chiama già `noteProgress(samples, time)`).
4. Gradi Sing: nessuna modifica di codice. `FunctionalSingExercise` usa `useSingAttempt`, `useVoiceMeters`, `RecordBar` e `HoldRing` neutri e cambia comportamento con S-06 (voluto, D-G).
5. Test esistenti da riscrivere (elenco completo):
   - `src/logic/attempt.test.ts`: blocco `noteProgress` (righe 64-100) in frazioni di `NOTE_HOLD_MS`; blocco `isAttemptOver` (righe 227-267): «ends while singing once the target note has been held» diventa «once a stable note has been held for `NOTE_HOLD_MS`» con `held(NOTE_HOLD_MS - STEP, TARGET + 1)` falso e `held(NOTE_HOLD_MS, TARGET + 1)` vero; le righe 259-260 (`held(3 * HIT_HOLD_MS, TARGET + ...)` falso) diventano vere; resta il caso di una nota breve (< `MIN_NOTE_MS`) che non chiude.
   - `src/App.sing.test.tsx`: test riga 299 (rinomina), 313 («a wrong note sung without pause ends after MAX_ATTEMPT_MS» → si chiude a `NOTE_HOLD_MS` con `sing.miss`/`sing.close`; il limite `MAX_ATTEMPT_MS` si prova con una voce che cambia nota ogni < `NOTE_HOLD_MS` di oltre `SPLIT_CENTS`), righe 416-445 (`describe('hold ring')`: `percent` in frazione di `NOTE_HOLD_MS`; «once the voice stops the captured note stays full» → «stays where it got to»), riga 527 (commento).
   - `src/App.degreesSing.test.tsx:252`: l'anello dopo `MIN_NOTE_MS` fuori tono vale `round(MIN_NOTE_MS / NOTE_HOLD_MS * 100)`, non 100.
   - `src/test/mic.ts:115` (commento), `e2e/singing.spec.ts:34` (commento).
6. CLAUDE.md: blocco C-3.

**Criteri di accettazione (aggiuntivi).**
- `isAttemptOver` non ha più i parametri `targetMidi` e `tolerance`; nessuna riga di `attempt.ts` cita «hit» in relazione alla chiusura.
- Una nota fuori tono tenuta `NOTE_HOLD_MS` chiude il tentativo con esito `miss` o `close`; una tenuta `NOTE_HOLD_MS - FRAME_MS` no.
- `aria-valuenow` dell'anello cresce con la nota e raggiunge 100 nel frame stesso che chiude il tentativo; con voce ferma resta alla frazione raggiunta e il tentativo si chiude dopo `END_SILENCE_MS`.
- L'anello vale uguale con nota giusta e sbagliata (test esistente «gives nothing away», adattato).
- `NOTE_HOLD_MS` non è più importato come `HIT_HOLD_MS` in nessun file (`grep`).

**Test da scrivere.** Unit: sopra. Componente: `App.sing.test.tsx` e `App.degreesSing.test.tsx` (sopra) più un caso Gradi «una nota sbagliata tenuta `NOTE_HOLD_MS` chiude il tentativo». E2E `e2e/singing.spec.ts`: nuovo `test('holding a wrong note closes the attempt after NOTE_HOLD_MS')` con `round.record.click()`, `voice.sing(midiToFrequency(target + 4))` senza silenzio e `await expect(round.result('sing.miss')).toBeVisible({ timeout: NOTE_HOLD_MS + 5000 })` (nessuna attesa fissa); il test esistente sul centro resta. Tutti con `--repeat-each=3`.

**Rischi.** (1) Chi canta una nota lunga ma sbagliata perde l'attesa di 15 s: voluto da D-G, da validare con un tester (già nella nota della storia). (2) Il segno «la nota è stata catturata» a 250 ms sparisce: **RD-1 al designer**, se serve un segnale non legato all'intonazione (non lo prevedo). (3) Un attempt chiuso a 2 s usa la mediana dell'intera nota (`evaluateNote`, invariato): una nota che deriva dentro i 2 s è valutata come oggi. (4) Gradi Sing cambia comportamento: i suoi test sono già nella lista sopra.

### S-07 Nomi di nota letti senza i glifi ♯/♭

**Decisione.** Tieni, modifica (la forma tedesca è decisa qui; la rivede il revisore di lingua).

**Piano tecnico.**
1. `src/i18n/types.ts`: `Locale` guadagna `spokenNoteNames: NoteNames` (12 nomi, alterati scritti a parole, naturali uguali a `noteNames`). Documentare accanto a `noteNames`.
2. Sei locali, valori:
   - en: `C, C sharp, D, D sharp, E, F, F sharp, G, G sharp, A, A sharp, B`.
   - it: `Do, Do diesis, Re, Re diesis, Mi, Fa, Fa diesis, Sol, Sol diesis, La, La diesis, Si`.
   - es: `Do, Do sostenido, Re, Re sostenido, Mi, Fa, Fa sostenido, Sol, Sol sostenido, La, La sostenido, Si`.
   - pt: `Dó, Dó sustenido, Ré, Ré sustenido, Mi, Fá, Fá sustenido, Sol, Sol sustenido, Lá, Lá sustenido, Si`.
   - fr: `Do, Do dièse, Ré, Ré dièse, Mi, Fa, Fa dièse, Sol, Sol dièse, La, La dièse, Si`.
   - de: `C, Cis, D, Dis, E, F, Fis, G, Gis, A, Ais, H` (nomi tedeschi parlati; il testo visibile resta `C♯`).
3. `src/logic/singing.ts`: `formatSpokenNote(midi, names)` → `` `${name} ${octave}` `` (spazio, perché i nomi sono parole: «C sharp 4»); `splitNoteName` resta per i nomi visibili.
4. `src/i18n/format.ts`: `spokenNoteName(midi, language)`.
5. Nuovo componente `src/components/NoteText.tsx`: `<NoteText midi={m} />` rende il nome visibile in uno `span aria-hidden="true"` e lo spoken in uno `span className="sr-only"`. Usarlo dove il nome è testo visibile letto da un lettore: `RangeLabel` e nota catturata (`Onboarding.tsx:236,317`), lettura del Piano (`Piano.tsx:193-205`). Dove il nome è un `aria-label` o una live region si usa direttamente `spokenNoteName`: tasti del Piano (`Piano.tsx:299`), `KeyStrip` (`SingFeedback.tsx:155-157`), annuncio dell'Accordatore (`Tuner.tsx:127`, oggi `${name} ${octave}` con il glifo), regione live di `Onboarding.tsx:273` (è `aria-hidden`, resta).
6. Aggiornare i test che cercano un tasto per nome visibile: `src/components/Piano.test.tsx`, `e2e/piano.spec.ts` (funzione `key`), `src/App.*` che usano `noteName` per un ruolo `button`; `src/test/i18n.ts` e `e2e/helpers.ts` esportano `spokenNoteName(midi)` per il test; il testo visibile si cerca ancora con `noteName`.
7. CLAUDE.md: C-8 (parte spoken).

**Criteri di accettazione (aggiuntivi).**
- Nessun `aria-label`, nome accessibile o regione live dei quattro punti nominati contiene `♯` o `♭` (test: query per ruolo, nome senza glifi).
- Il testo visibile è invariato (stesse stringhe di prima).
- `translations.test.ts`: ogni locale ha 12 `spokenNoteNames`, nessuno con `♯`/`♭`, i naturali uguali ai visibili, i dodici distinti.

**Test da scrivere.** Unit `src/i18n/format.test.ts`: per ognuna delle 6 lingue e per i 12 pitch class `spokenNoteName(60 + pc)` senza glifi, con l'ottava, e per i 5 alterati diverso dal visibile; `de` tutto in `Cis Dis Fis Gis Ais` e `H`. Componente: `Tuner.test.tsx` (annuncio «A sharp 4, …» con `mic.hold` su La♯4, in en), `Piano.test.tsx` (nome del tasto), `Onboarding.test.tsx` (nota catturata), `SingResult` via `App.sing` (nome del `role="img"` della striscia).

**Rischi.** (1) Parlato tedesco e lingue romanze da far rivedere (nessun revisore nel repository): i valori sopra sono lo standard di ogni lingua; la revisione cambia solo le stringhe. (2) Molti test cercano i tasti per nome: elenco al punto 6. (3) Il tasto E2E del Piano viene cercato con `exact: true`: la funzione `key` di `piano.spec.ts` passa a `spokenNoteName`.

### S-08 Onboarding: riavvio del microfono nel controllo dell'estensione

**Decisione.** Tieni, modifica: oltre al pulsante di avvio, «Riprova» e il passaggio basso→alto devono assicurare il microfono (F-16). Il caso «permesso negato» è già coperto da Indietro/Salta, da provare con un test.

**Piano tecnico.**
1. `Onboarding.tsx`: `RangeCheck` riceve `onRestart: () => void` (= `() => { void mic.start(); }` del genitore).
2. In `RangeCheck`: funzione `ensureMic()` = `if (micStatus !== 'listening') onRestart()`; `listen(next)` la chiama dopo aver azzerato `hold`, `tuner` e anello (sono gesti dell'utente: Riprova e Avanti).
3. Pulsante «Misura» (chiave esistente `onboarding.measure`, nessuna stringa nuova) nell'area delle azioni (`min-h-14`), visibile solo con `captured === undefined` e `micStatus` in `idle` o `error`; non per `denied` (un nuovo tentativo non cambia la decisione del browser: restano il messaggio e i pulsanti in alto).
4. Focus: dopo il clic il pulsante si smonta; il focus va al titolo (`titleRef.current?.focus()`), come per i cambi di passo.
5. Nessun cambio in `useMicPitch` (lo stato `idle` dopo il background già c'è, `useMicPitch.ts:146`).

**Criteri di accettazione (sostitutivi).**
- Con `micStatus` `idle` o `error` e nessuna nota catturata compare «Misura»; il clic chiama `mic.start()` (una volta) e il focus è sul titolo.
- Dopo `sendToBackground` e `bringToForeground` il pulsante c'è.
- Con il microfono fermo, «Riprova» e «Avanti» (passaggio basso→alto) lo riavviano.
- Con `mic.deny = true` non c'è «Misura»; ci sono il messaggio (`role="alert"`), «Indietro» e «Salta»; «Indietro» porta al passo Voce (titolo `onboarding.voice` focalizzato).

**Test da scrivere.** Componente `Onboarding.test.tsx`: `mic.interrupt()` → pulsante; clic → `mic.starts` aumenta e il pulsante sparisce; «Riprova» con microfono fermo; denied; indietro. E2E `e2e/onboarding.spec.ts`: `sendToBackground`/`bringToForeground` durante la misura, pulsante, clic, `voice.sing` cattura la nota. `--repeat-each=3`.

**Rischi.** (1) `mic.start()` dentro il gestore di clic è un gesto valido: garantito. (2) Doppio clic: `useMicPitch.start` condivide la richiesta pendente.

### S-09 Test di componente dell'Accordatore

**Decisione.** Tieni.

**Piano tecnico.** Estendere `src/components/Tuner.test.tsx` (oggi 2 casi). Helper locale `startTuner()` (seed, `renderApp`, clic su Accordatore e su `tuner.start`). Casi, tutti con `mic.hold`/`mic.advance`, `FRAME_MS`, costanti importate da `logic/tuner` e `logic/singing`:
1. `flat`, `in`, `sharp`: `mic.hold(midiToFrequency(69 + c/100), 10 * FRAME_MS)` con `c = ±(tolerance + 5)` e `0`; lo stato è `data-status` di `region` «Tuner».
2. `tolerance`: con `seedSettings({ tolerance: 50 })` +30 cent è `in`; con `10` è `sharp`.
3. `stale`: dopo la nota, `mic.hold(null, TUNER_HOLD_MS - FRAME_MS)` resta `in`; poi `mic.hold(null, 2 * FRAME_MS)` → `stale`; il nome della nota resta.
4. Annunci: la regione `aria-live` (`getByText` del testo atteso: `${spoken}, ${t('tuner.in')}`) compare una volta; un cambio di nota entro `ANNOUNCE_MS` non la cambia; dopo `ANNOUNCE_MS` sì.
5. Cambio lingua: durante l'ascolto di La♯ si cambia lingua dalle Impostazioni; il nome mostrato è quello della nuova lingua (e `data-status` resta).
6. Fuori vista: cambiare pagina ferma il microfono e riporta a `idle` (già in E2E; aggiungere in componente).
Nessun `setTimeout` finto, nessun `data-testid`.

**Criteri di accettazione.** I 6 casi passano alla prima esecuzione, 3 volte di fila (`npx vitest run src/components/Tuner.test.tsx` ripetuto) e in CI.

**Rischi.** (1) Il test 4 usa `performance.now()` pilotato da `mic.now` (già in `setup.ts`). (2) Con S-07 il testo annunciato cambia: usare `spokenNoteName` di `src/test/i18n.ts` sin dall'inizio; se S-09 va prima, il helper non c'è ancora e si usa il testo visibile da correggere in S-07.

### S-10 Tasti del computer per posizione fisica

**Decisione.** Tieni.

**Piano tecnico.**
1. `src/logic/piano.ts`: sostituire `COMPUTER_KEYS` con `COMPUTER_CODES: Readonly<Record<string, number>>` = `{ KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12 }` e `computerKeyOffset(code: string): number | undefined`.
2. `Piano.tsx` `midiFor`: `computerKeyOffset(e.code)`; stesse esclusioni (Ctrl/Meta/Alt, campi, dialog, ripetizione).
3. `e2e/piano.spec.ts` importa `COMPUTER_KEYS`: passa a `COMPUTER_CODES`/`computerKeyOffset` e a `page.keyboard.press('KeyA')` (Playwright accetta il codice fisico).
4. `Piano.test.tsx`: i casi con tastiera usano `fireEvent.keyDown(window, { key, code })`.

**Criteri di accettazione (aggiuntivi).** `computerKeyOffset('KeyA') === 0`, `('KeyK') === 12`, `('KeyZ')`, `('Digit1')`, `('')` indefiniti. Un evento con `key: 'q', code: 'KeyA'` (AZERTY) suona il Do centrale; con `key: 'a', code: 'KeyQ'` non suona nulla.

**Test da scrivere.** Unit `piano.test.ts` (sopra); componente `Piano.test.tsx` (evento AZERTY); E2E `piano.spec.ts` (esistente, aggiornato).

**Rischi.** `e.code` è vuoto in alcuni test sintetici: i test esistenti che usano `user.keyboard('a')` ricevono `code: 'KeyA'` da user-event; verificato nel codice di user-event (mappa di default).

### S-11 Il replay del Piano si ferma lasciando la pagina

**Decisione.** Tieni, riformulata (F-4): il replay della chip di Gradi si ferma già; manca quello della chip di Intervalli.

**Piano tecnico.**
1. `Piano.tsx`: `const replaying = useRef(false)`; `replayLast` lo mette a `true` dopo `playInterval`; nel `useEffect` su `!active` e in quello di smontaggio: `if (replaying.current) { stopAll(); replaying.current = false; }` (import di `stopAll` da `audio/engine`; S-66 sostituirà `stopAll` con `replay.onStop`). Un tocco su un tasto o un secondo replay riazzera il flag solo quando suona un nuovo suono (`press`, `replayLast`).
2. Mai `stopAll()` senza flag (F-4).
3. S-66 assorbirà la logica nel descrittore (stessa semantica).

**Criteri di accettazione (sostitutivi).** Dopo il clic sulla chip di Intervalli, cambiando pagina (`active` → false) `engine.stopAll` è chiamato una volta; senza replay, cambiare pagina non lo chiama; avviare un esercizio di ascolto con il Piano già visitato non chiama `stopAll` dal Piano (autoplay intatto: `engine.playInterval` chiamato una volta e `stopAll` non dopo di esso); il background fa quel che fa oggi (`visibilitychange` nell'engine).

**Test da scrivere.** Componente `Piano.test.tsx` (con `engine.stopAll`) e `App.pianoChip.test.tsx` (flusso app: replay, cambio pagina, Start).

**Rischi.** Un replay terminato da solo e poi `stopAll` a pagina cambiata è innocuo (nessuna nota viva); il flag evita solo il caso dello smontaggio.

### S-12 Microfono: contesto sospeso o interrotto dopo l'avvio

**Decisione.** Tieni, con macchina a stati definita qui. Un solo punto per la politica: `audio/context.ts` (S-17 lo riusa per il motore).

**Piano tecnico.**
1. `src/audio/context.ts` aggiunge (modulo senza React):
   ```ts
   export const INTERRUPTION_GRACE_MS = 1500;
   export const RESUME_TIMEOUT_MS = 1500;
   /** resume() bounded in time: true when the context is running afterwards. Never throws, never waits forever. */
   export function resumeWithin(context: AudioContext, ms = RESUME_TIMEOUT_MS): Promise<boolean>;
   /** Calls `onFailed` once if the context leaves 'running' (suspended, interrupted) and does not come back. */
   export function watchContext(context: AudioContext, onFailed: () => void, timing?: { graceMs?: number; resumeMs?: number }): () => void;
   ```
   Macchina a stati di `watchContext` (un episodio alla volta):
   - `ok` → su `statechange` con `state` in `suspended|interrupted` (non `closed`) → `lost` e parte il timer `graceMs`;
   - `lost` + ritorno a `running` entro `graceMs` → `ok`, nessun messaggio;
   - `lost` allo scadere → `resuming`: **una** `resumeWithin(context, resumeMs)`;
   - `resuming` → `running` → `ok`; altrimenti → `failed`: `onFailed()` una sola volta e la funzione di chiusura è già attiva.
   Il listener viene tolto da `dispose()`. All'avvio, se il contesto non è già `running`, l'episodio parte subito.
2. `src/audio/useMicPitch.ts`: dopo `resources.current = current` (riga ~123) `current.unwatch = watchContext(context, () => { release(); setStatus('error'); })`; `release()` chiama `current.unwatch?.()` prima di chiudere il contesto. `MicResources` guadagna `unwatch`. Lo stato `error` mostra `sing.micError` (`micMessage`, già su ogni schermata) e la ripartenza è dal pulsante (Start dell'Accordatore, registra nel canto, «Misura» dell'Onboarding con S-08).
3. Un tentativo di canto in corso al momento del fallimento viene scartato dall'effetto su `micStatus` di `useSingAttempt` (righe 117-124): nessun costo.
4. Nessun `resume()` fuori dall'unico tentativo, né con la pagina nascosta (in background `stop()` ha già rilasciato tutto).
5. `useMicPitch.test.tsx` usa oggi un `FakeContext` locale: si passa al `FakeAudioContext` condiviso di S-16.1 (S-12 dopo S-16.1).
6. Aggiungere `callback.current = onFrame` in `useLayoutEffect` (stessa finestra di S-19).

**Criteri di accettazione (sostitutivi).**
- `suspended` o `interrupted` dopo il consenso, con ritorno a `running` entro `INTERRUPTION_GRACE_MS`: lo stato resta `listening`, nessun messaggio, nessuna chiamata a `resume()`.
- Senza ritorno: una sola chiamata a `resume()`; se `resume()` si risolve ma lo stato non è `running` entro `RESUME_TIMEOUT_MS`, o è rifiutata, o non si risolve mai: stato `error`, tracce fermate, contesto chiuso, `onFailed` una volta.
- Con `resume()` che riesce lo stato resta `listening`.
- `dispose()`/`stop()`/smontaggio cancellano i timer.
- Nessuna chiamata a `resume()` con `document.visibilityState === 'hidden'`.

**Test da scrivere.** Unit `src/audio/context.test.ts` (nuovo, `vi.useFakeTimers`, `FakeAudioContext`): i quattro percorsi della macchina, `closed` ignorato, doppio `statechange`, `dispose`. Componente `useMicPitch.test.tsx` esteso (un caso end-to-end del hook: `suspended` → `error` e poi `start()` riapre un contesto nuovo). Scheda manuale iPhone nel testo della PR: (a) Accordatore acceso e chiamata in arrivo, rifiutata, ritorno all'app; (b) Siri; (c) blocco schermo e sblocco; (d) connessione e disconnessione di AirPods; (e) Centro di controllo e riproduzione di un'altra app audio. Per ogni caso: atteso `error` con messaggio e ripartenza dal pulsante, oppure ripresa muta entro 1,5 s. Non verificabile qui.

**Rischi.** (1) iOS può restare `suspended` senza mai emettere `statechange`: l'episodio parte anche all'avvio se il contesto non è `running`; un contesto che è già `suspended` e non emette nulla dopo il consenso non è rilevato (limite noto, coperto dalla scheda). (2) Il valore 1,5 s è una scelta: la costante è unica e si cambia in un posto. (3) Faccio una sola `resume()` anche se potrebbe riuscire dopo: preferisco un messaggio chiaro a un ascolto muto.

### S-13 `isMicSupported()` valutato una sola volta, dall'hook

**Decisione.** Tieni; estendo a `PracticeChoice` (F-14).

**Piano tecnico.**
1. `Tuner.tsx`: rimuovere `const micSupported = isMicSupported()` (riga 31); `disabled={mic.status === 'unsupported' || mic.status === 'requesting'}`; `micMessage(mic.status)` (riga 221).
2. `Onboarding.tsx`: rimuovere la riga 38; `{mic.status !== 'unsupported' && (...pulsante «Misura»...)}`.
3. `PracticeChoice.tsx` (`SingSetup`): `const [supported] = useState(isMicSupported)` dentro il componente (valutato al primo render del componente, non all'import), poiché non possiede un microfono.
4. `src/test/mic.ts`: `mic.unsupported` (default false, azzerato da `reset()`); `useFakeMicPitch` parte da `mic.unsupported ? 'unsupported' : 'idle'`, `start()` con `mic.unsupported` torna `false`; `micModule.isMicSupported = () => !mic.unsupported`.
5. `e2e/unsupported.spec.ts` resta (`addInitScript`).

**Criteri di accettazione (aggiuntivi).** Nessun `isMicSupported(` fuori da `useMicPitch.ts`, `PracticeChoice.tsx` (dentro un componente) e i test. Con `mic.unsupported = true`: Accordatore con pulsante disabilitato e messaggio `sing.micUnsupported`; Onboarding senza «Misura»; Start in canto con l'avviso.

**Test da scrivere.** Componente: tre casi sopra (`Tuner.test.tsx`, `Onboarding.test.tsx`, `Start.test.tsx`); E2E `unsupported.spec.ts` esistente.

**Rischi.** Nessuno rilevante: i test già esistenti per l'avviso non cambiano.

### S-14 «Salta» durante la richiesta di permesso del microfono

**Decisione.** Tieni; la soluzione è decisa.

**Piano tecnico.**
1. `src/app/useSingAttempt.ts`: `const roundRef = useRef(roundId)` aggiornato in `useLayoutEffect` (come S-19). In `toggle()`: `const forRound = roundId;` prima dell'`await`; dopo `if (mic.status !== 'listening' && !(await mic.start())) return;` aggiungere `if (roundRef.current !== forRound) return;` (round cambiato durante il permesso: nessun `onRecordStart`, nessun campione, nessuno stato). Per le altre stesse regole: un secondo `toggle()` con la richiesta pendente è già coperto da `useMicPitch.start` (richiesta condivisa).
2. Un effetto su `roundId`: se `recordingRef.current !== -1 && recordingRef.current !== roundId` azzera `recordingRef`, `samples`, `setRecordingId(-1)` e `reset.current()` (Salta durante la registrazione: oggi il campione resta nel vecchio round e `handleFrame` lo ignora, ma `recordingRef` rimane sporco).
3. `src/test/mic.ts`: aggiungere `mic.defer = true` (default false) che fa restituire a `start()` una promessa pendente e `mic.grant()` / `mic.refuse()` che la risolvono con `true` o `false` (e stato `listening` / `denied`). Serve per il test; resta dentro `src/test/`.
4. Gradi usa lo stesso `useSingAttempt`: il fix vale anche lì.

**Criteri di accettazione (sostitutivi).**
- Tocco su Registra con `mic.defer`, poi Salta (nuovo round, nota di partenza in riproduzione), poi `mic.grant()`: `engine.stopAll` non è chiamato dopo la nuova partenza, nessun pulsante «Stop» compare, il record del nuovo round è «Registra» attivo.
- Come sopra con Home al posto di Salta: nessun errore, nessuno stato residuo (`mic.listening.size` 0 dopo `stop`).
- Permesso negato dopo Salta: stato `denied` coerente, messaggio `sing.micDenied`.

**Test da scrivere.** Componente `App.sing.test.tsx` (3 casi) e `App.degreesSing.test.tsx` (1, Salta/Next di Gradi).

**Rischi.** Il `roundRef` aggiornato in layout effect evita di leggere un round vecchio nella stessa commit di S-19; l'ordine S-19 → S-14 non è obbligatorio ma conviene (S-19 introduce l'helper).

### S-15 Estrarre il flusso dell'esercizio di Intervalli da `App.tsx`

**Decisione.** Tieni, divisa in due PR. Il ponte con Gradi (`setHomePage`, `setLastDomain`, `degrees.stopReplay`, `markDay` tramite il wrapper di `degreesStore`) resta in `App.tsx`.

**Piano tecnico.**
- **S-15.1 (spostamento meccanico, nessun cambio di comportamento).** Nuovo `src/app/useIntervalTraining.ts`: possiede `roundReducer`, i totali di sessione, `recentItems`, `usePlayback`, `useSingRound`, `useLevelSuggestion`, `useMicFrames`. Firma:
  ```ts
  useIntervalTraining({ settings, setSettings, history, adaptive, recordResult, onResultRecorded, singRange }): {
    round, session, playback, singRound, suggestion, mic,
    start, replay, aid, compare, next, answer, updateSettings, acceptSuggestion, dismissSuggestion, home }
  ```
  `onResultRecorded(date)` serve a `markDay`; `home()` non chiama `setHomePage`: lo fa `App`. Le funzioni oggi in `App.tsx` (`newQuestion`, `handleStart`, `handleReplay`, `handleAid`, `handleCompare`, `handleNext`, `handleAnswer`, `updateSettings`, `acceptSuggestion`, `goHome`) passano nell'hook con gli stessi nomi senza prefisso `handle`. `App.tsx` rimane con: persistenza (`usePersistentState`), Gradi (`useFunctionalStore`, `degreesStore`), pager, Onboarding, Stats, notice. Obiettivo: `App.tsx` ≤ 300 righe (250 solo estraendo anche il JSX di Gradi in un componente, fuori da questa storia).
- **S-15.2 (test dell'hook).** `src/app/useIntervalTraining.test.tsx` con `renderHook` (consentito da C-4): coda `questions.push(...)`, `seedSettings`. Casi: Start di ascolto riproduce l'intervallo e fissa il round; Salta registra l'errore solo dopo una risposta; risposta giusta e sbagliata chiamano `recordResult` una volta e `onResultRecorded` con la data; `autoPlay` spento non riproduce e sposta il focus; Home ferma e azzera; cambio di pool azzera `previous`; canto: Start, registrazione, esito; offerta del livello dopo il round e «Resta qui».
- CLAUDE.md: C-4.

**Criteri di accettazione (aggiuntivi).** Dopo S-15.1: `npm test` verde senza toccare nessun test di `App.*.test.tsx` (prova di non regressione); `App.tsx` ≤ 300 righe; nessun import da `src/functional/` fuori da `App.tsx`; ESLint invariato. Dopo S-15.2: i casi sopra passano.

**Rischi.** (1) L'ordine di dichiarazione degli hook decide l'ordine degli effetti: lo spostamento deve mantenere l'ordine relativo (`useMicFrames` prima di `useSingRound`). (2) `degrees.stopReplay` deve essere chiamato prima di avviare un esercizio di Intervalli: resta nel wrapper di `App` (`onStart`). (3) Più sorgenti di verità per `settings`: l'hook riceve `settings` e non ne tiene una copia.

### S-16 Test del motore audio con un `AudioContext` finto

**Decisione.** Tieni, divisa in due. Eccezione D-C: C-2. Il motore non si modifica in S-16.2 (i test lo fissano com'è).

**Piano tecnico.**
- **S-16.1: `FakeAudioContext` condiviso.** `src/test/audioContext.ts` esporta `FakeAudioContext` (stato `running|suspended|interrupted|closed` modificabile, `resume()`/`suspend()`/`close()` controllabili con `holdResume()`, `rejectResume()`, `setState(s)` che emette `statechange`), `currentTime` pilotato (`advance(s)`), `destination`, `outputLatency`, nodi `OscillatorNode`, `GainNode`, `BiquadFilterNode`, `DynamicsCompressorNode`, `AudioBufferSourceNode`, `AnalyserNode`, `MediaStreamAudioSourceNode` con registrazione di `connect/disconnect`, `AudioParam` che registra `setValueAtTime`, `linearRampToValueAtTime`, `exponentialRampToValueAtTime`, `setTargetAtTime`, `cancelScheduledValues`, `start/stop/onended`. `useMicPitch.test.tsx` migra dal `FakeContext` locale a questo file (S-12 ne dipende). Nessun file di test lo usa oltre `engine.test.ts` e `useMicPitch.test.tsx` (regola in C-2).
- **S-16.2: `src/audio/engine.test.ts`** (progetto `unit`, `node`): per ogni test `vi.resetModules()`, `vi.stubGlobal('window', globalThis)`, un `document` minimo (`addEventListener`, `visibilityState`), `vi.stubGlobal('AudioContext', FakeAudioContext)` e `await import('./engine')` (F-13). Casi: (1) `playInterval` programma le due note agli istanti attesi (`intervalTiming`) con gli inviluppi di `envelope.ts`; (2) `playSequence` e `playSchedule` restituiscono `total` e `startsInMs` coerenti con `sequenceTiming`; (3) `stopAll` sfuma in `STOP_ALL_FADE` e ferma a `STOP_ALL_END`; (4) `stopAll` durante `resume()` pendente non crea nodi; (5) `visibilitychange` nascosto sospende, visibile riprende; (6) nessun nodo orfano dopo `onended` (`disconnect` chiamato); (7) nota tenuta: rilascio minimo `HELD_MIN_SOUND` anche con rilascio immediato (timer reale piccolo o `vi.useFakeTimers`, consentiti nei test audio); (8) il budget delle parziali coincide con `partialBudget` e `overlapBudget`; (9) pianoforte: la frequenza di partenza è `midiToFrequency`.
  Una funzione pura estratta, se un caso la richiede, va in `envelope.ts` con test unit (non in S-16.2).
- Ordine: S-16.1 → S-12 → S-16.2 → S-17 → S-68 (i casi 1-2 diventano golden prima di S-68).

**Criteri di accettazione.** `npm run test:unit` esegue `src/audio/engine.test.ts` con i 9 casi; il file di test del motore non importa happy-dom; `engine.ts` non cambia in S-16.1/S-16.2; `useMicPitch.test.tsx` invariato nei casi, solo la fabbrica del contesto.

**Rischi.** (1) Il finto deve restare piccolo: ogni metodo non esercitato dal motore non si implementa (ESLint di test ammette pochi `any`, usare tipi parziali). (2) Se il motore tocca un'API non finta il test fallisce con un messaggio chiaro: aggiungere il metodo, mai aggirarlo. (3) Divergenza tra finto e browser reale: lo copre l'E2E con motore vero (restano `smoke`, `singing`).

### S-17 Motore: interruzioni, ripresa e contesto bloccato

**Decisione.** Tieni; la politica è decisa qui e riusa `audio/context.ts` (S-12).

**Piano tecnico.**
1. `audio/context.ts` aggiunge `onFirstGesture(run: () => void): () => void`: registra un listener `pointerdown`/`keydown`/`touchend` su `document`, una sola volta (`{ once: true, capture: true }`), richiama `run`, e restituisce la funzione di annullamento.
2. `engine.ts`: alla creazione del contesto `watchContext`-simile con `statechange`:
   - se il contesto esce da `running` e non è stato sospeso dal motore stesso (flag `suspendedByUs` messo da `bindLifecycle`), parte `resumeWithin(ctx)`; se fallisce, `onFirstGesture(() => void resumeWithin(ctx))` (un solo ascoltatore armato alla volta).
   - `resumeUnlessStopped` restituisce `'stopped' | 'ready' | 'blocked'` (oggi inghiotte gli errori). `blocked` = `interrupted` o `resume()` rifiutato/scaduto (regola: **solo** questi due casi; `suspended` senza rifiuto resta `ready` e il primo gesto lo sblocca: così Chromium e WebKit senza uscita audio, in CI, non si bloccano).
3. `playNote`, `playInterval`, `playSequence`, `playSchedule` lanciano `new Error('audio-blocked')` su `blocked`; `usePlayback` e `useFunctionalPlayback` gestiscono già l'errore con `audioError` (stesso avviso `StartButton`). Il pulsante Riproduci resta usabile: un nuovo tocco (gesto) riprova.
4. `startHeldNote` (Piano) resta sincrona: restituisce un `HeldNote` «in attesa» che programma l'oscillatore all'arrivo del contesto; `release()` prima dell'arrivo annulla senza creare nodi.
5. `bindLifecycle` rimane (sospende nascosto, riprende visibile, via `resumeWithin`).

**Criteri di accettazione (aggiuntivi).** Test del motore (S-16.2 esteso): `interrupted` → la prima `playInterval` lancia `audio-blocked`; dopo `setState('running')` suona; con `resume()` rifiutato il primo gesto (`pointerdown` sintetico su `document`) riprende; `suspended` senza rifiuto non lancia; nota tenuta con contesto in attesa non crea nodi se rilasciata prima. Componente: con `engine.playInterval` che lancia `audio-blocked`, compare l'avviso audio e un secondo tocco riprova (`App.listening.test.tsx`).

**Test da scrivere.** `src/audio/engine.test.ts` (sopra), `src/audio/context.test.ts` (`onFirstGesture`: una volta, annullabile), `App.listening.test.tsx` (avviso e ripartenza). Verifica manuale su iPhone nella PR (chiamata, Siri, blocco schermo, AirPods) come S-12.

**Rischi.** (1) WebKit headless in CI può restare `suspended`: per questo `suspended` non è `blocked` (vedi sopra); i job `e2e-webkit` e `e2e-firefox` esistenti lo verificano. (2) Non verificabile su iOS reale qui. (3) Un ascoltatore di gesto non annullato: `onFirstGesture` si disarma alla prima esecuzione e a `stopAll`.

### S-18 Confini di dipendenza imposti da ESLint

**Decisione.** Tieni, ridotta (F-5, F-6): niente spostamento di `SingFeedback`; si sposta solo `playOptions`.

**Piano tecnico.**
1. `eslint.config.js`: due blocchi nuovi, ciascuno con il pattern `functional/` ripetuto:
   - `src/{logic,audio,app}/**` (esclusi i test): vieta `(^|/)components(/|$)` e `(^|/)functional(/|$)` (eccetto `src/app` che oggi non importa da functional: vale il blocco generale già presente, ripetuto).
   - `src/logic/**` (esclusi i test): vieta anche `^\.\./audio/(?!midi$)` e `^\.\./app/`.
2. `playOptions` (oggi in `app/usePlayback.ts`, importato da `Piano.tsx` e `Settings.tsx`) → `logic/settings.ts` come funzione sulla forma strutturale `{ a4?: number; timbre?: ...; noteDuration: number; ... }`; `usePlayback.ts` la re-importa. Verificare con `grep` che nessun `logic/` importi `app/usePlayback`.
3. Test permanente `src/test/lintBoundaries.test.ts` (progetto `unit`): `new ESLint({ overrideConfigFile: 'eslint.config.js' })` e `lintText(source, { filePath })` per 6 casi: `logic` importa `components` (errore), `logic` importa `audio/engine` (errore), `logic` importa `audio/midi` (ok), `audio` importa `components` (errore), `app` importa `functional` (errore), `functional` importa `src/logic/question` (errore, già esistente). Il test conferma che i blocchi non si sostituiscono tra loro.
4. CLAUDE.md: C-5.

**Criteri di accettazione (sostitutivi).** `npm run lint` verde sul repository; `lintBoundaries.test.ts` con i 6 casi; aggiungere `import ... from '../components/Header'` in `src/logic/x.ts` fa fallire il lint; `SingFeedback.tsx` non si sposta.

**Rischi.** (1) Un import legittimo ancora ignoto: l'elenco di violazioni lo trova subito, si sistema nella stessa PR. (2) `lintText` con la config completa è lento (~secondi): un solo file di test e `timeout` esplicito.

### S-19 Gestori dei frame microfono aggiornati dopo il render

**Decisione.** Tieni.

**Piano tecnico.** `src/app/useMicFrames.ts`: `useFrameHandler` aggiorna `latest.current = handler` in `useLayoutEffect` (oggi `useEffect`); `src/audio/useMicPitch.ts`: `callback.current = onFrame` in `useLayoutEffect`. Nessun cambio API.

**Criteri di accettazione.** Un frame consegnato nello stesso commit in cui cambiano le props (`targetMidi`, `tolerance`) è valutato con le props nuove.

**Test da scrivere.** Componente `src/app/useMicFrames.test.tsx` (nuovo): un componente di prova registra un gestore che legge `props.value`, dichiara dopo l'hook un proprio `useLayoutEffect` che chiama subito `emit` del gestore registrato; dopo il rerender con `value` nuovo, l'ultimo frame vede il valore nuovo (con `useEffect` vecchio il test fallisce: è la regressione). Analogo per `useMicPitch` in `useMicPitch.test.tsx` con `onFrame`.

**Rischi.** `useLayoutEffect` non gira in render lato server: l'app non ha SSR; nessun avviso.

### S-23 Scorciatoie da tastiera nell'esercizio di Intervalli

**Decisione.** Tieni, divisa in una sola PR di dimensione M con modulo neutro. Cifre per `e.code` (F-7).

**Piano tecnico.**
1. `src/logic/shortcuts.ts` (neutro; Gradi non lo importa, ha il suo): `shortcutFor(e: { key: string; code: string; ctrlKey; metaKey; altKey }): { kind: 'answer'; index: number } | { kind: 'replay' } | { kind: 'next' } | null`: `Digit1..Digit9`/`Numpad1..9` → indice 0..8, `Digit0`/`Numpad0` → 9; `e.key.toLowerCase() === 'r'` → replay, `'n'` → next; `null` con Ctrl/Meta/Alt.
2. `Exercise.tsx` (e `SingExercise` per `r` e `n`): `onKeyDown` sulla `section` dell'esercizio, attivo solo se `event.target` è dentro la sezione e non in `input/textarea/select/[contenteditable]` né dentro un `dialog[open]`. La risposta `index` seleziona il pulsante in **ordine visivo** (`sortIntervalIds`, i pulsanti già nel DOM); nessuna risposta dopo che la domanda ha avuto risposta; `n` = Avanti/Salta, `r` = Riproduci.
3. Nessun testo visibile nuovo (regola «niente didascalie»); le scorciatoie si dichiarano nella scheda dei crediti/Impostazioni solo se S-22 lo prevede.
4. i18n: nessuna chiave.

**Criteri di accettazione.** `Digit3` risponde con il terzo pulsante visibile; con AZERTY (`key: '"', code: 'Digit3'`) idem; `r` riproduce, `n` passa; Ctrl+R non fa nulla; con il focus in un `dialog` aperto o in un campo di Impostazioni nulla; dopo la risposta `Digit1` non registra una seconda risposta; Gradi non cambia.

**Test da scrivere.** Unit `src/logic/shortcuts.test.ts` (tabella, AZERTY, modificatori); componente `src/components/Exercise.test.tsx` o `App.listening.test.tsx` (3 casi).

**Rischi.** `n` e `r` possono confliggere con tasti dei lettori di schermo (modalità navigazione): l'evento arriva solo con il focus nell'esercizio; documentato nel JSDoc.

### S-24 Striscia di tasti accesa durante la riproduzione dell'intervallo

**Decisione.** Tieni, dopo S-68 (F-9). Il modulo neutro è `src/components/PianoStrip.tsx` (props `notes: readonly { midi: number; role: 'start' | 'target' | 'plain' }[]`, `lit: ReadonlySet<number>`), estratto da `KeyStrip` di `SingFeedback.tsx`, che lo usa con `lit` vuoto: Gradi non cambia.

**Piano tecnico.**
1. `playInterval`/`playSequence` restituiscono `{ total, startsInMs }` (S-68). `usePlayback` espone `lit` come stato aggiornato da un timer per cambio di piano (come `highlightPlan` di Gradi, non per frame): per ogni nota, `setTimeout(startsInMs + offset)` per accendere, `+ durata` per spegnere; i timer si azzerano con il token già usato.
2. `Exercise.tsx` mostra la striscia con `lit`; con `prefers-reduced-motion` cambia solo il colore (`accent`), nessuna animazione.
3. Il pulsante di riproduzione conserva l'accessibilità: la striscia è `aria-hidden`.

**Criteri di accettazione.** Dopo `engine.playInterval` con `startsInMs: 80` il primo tasto si illumina non prima di 80 ms (`waitFor` reale con `lit`); non si illumina alcun tasto prima della risposta nel round di scelta (la domanda non rivela la risposta); nell'esercizio di canto durante la riproduzione della nota di partenza si accende solo la nota di partenza; ogni tasto si spegne a fine nota; `stopAll` spegne tutto.

**Test da scrivere.** Componente `App.listening.test.tsx`; unit del calcolo dei piani (`logic/playbackPlan.ts`, puro: `litPlan(notes, startsInMs)` → elenco `{atMs, midi, on}`), E2E `listening.spec.ts` (una striscia si accende e si spegne, senza attese fisse oltre la durata reale).

**Rischi.** La striscia in canto non deve indicare la risposta: in ascolto compare solo dopo la risposta, in canto solo la nota di partenza.

### S-26 Registro delle risposte recenti e confusioni

**Decisione.** Tieni, divisa in due PR, senza migrazione (D-F: campi opzionali, versione invariata).

**Piano tecnico.**
- **S-26.1 (dati, `recent`).** In `logic/stats.ts`: `RecentResult = { practice, id, direction, score, level?, day }` (`score` 1/0 in scelta, i punti 0..3 in canto, come `points.ts`), `StatsHistory.recent: RecentResult[]` (max `RECENT_CAP = 400` per pratica), `sanitizeHistory` ripara campo per campo e scarta ciò che non riconosce, `emptyHistory` lo azzera, il reset delle statistiche lo svuota. `attemptFor(question, result, date, level?)` e `recordResult(question, result, date, level?)`: `level` è indefinito per il livello Personalizzato (nessuno stint). `useIntervalTraining` passa il livello numerico corrente. C-1 e C-7.
- **S-26.2 (confusioni).** `DayRecord.confused?: Record<asked, Record<chosen, number>>` per giorno, scritto da `recordAnswer` in scelta quando la risposta è sbagliata; `confusedWith(history, id)` per Statistiche (elenco ordinato). Nessun nuovo UI qui: **RD-2 al designer** per la riga di Statistiche («Spesso scambiato con …») in S-28.

**Criteri di accettazione.** `sanitizeHistory` accetta uno storico senza `recent`, ne crea uno vuoto; scarta voci con `practice` ignoto; il registro è limitato a 400 per pratica (le più recenti restano); il reset lo svuota; `confusedWith` è simmetrico solo nel report (i dati restano `asked → chosen`).

**Test da scrivere.** Unit `stats.test.ts` (tutti i punti); `storageKeys.test.ts` aggiornato (la chiave `stats` con `recent`); componente `App.listening.test.tsx` (una risposta sbagliata incrementa `confused`).

**Rischi.** Dimensione della chiave: 400 voci × 2 pratiche ≈ 40 kB; il limite è sotto la quota localStorage; il salvataggio resta per modifica (S-01).

### S-27 Pesi adattivi con le confusioni

**Decisione.** Tieni (dopo S-26). Copia propria in Intervalli del meccanismo di Gradi (D-D).

**Piano tecnico.**
1. `logic/adaptive.ts`: `AdaptiveScores` guadagna `confusion: Record<pairKey, number>` (opzionale, assente = vuoto); `pairKey(a, b)` simmetrica (ordine fisso, senza direzione); stesse costanti di Gradi (`CONFUSION_BETA 0.5`, half-life 1 giorno, pavimento `0.02`); `confusionOf(scores, id)`; `itemWeights(errors, confusions)` somma l'errore e il rimbalzo delle coppie dell'intervallo, `MAX_BOOST 3`, `MAX_SHARE 0.4` invariati. `decayScores` decade anche `confusion`.
2. `logic/confusion.ts`: coda in memoria `scheduleConfusion(queue, asked, chosen, round)`, `dueIntervals(queue, round)` (ritorno dopo 2–3 round e di nuovo a 5), `afterQuestion`; si azzera al cambio di `poolKey` e a Start. `generateQuestion({ due })` privilegia un intervallo `due` che sta nel pool.
3. `recordResult` aggiorna `confusion` solo nelle risposte di scelta sbagliate.

**Criteri di accettazione.** Dopo una risposta sbagliata sia l'intervallo chiesto sia quello scelto tornano entro 5 round (con `seededRng`); mai fuori dal pool; nessun cambio per Gradi; i punteggi con `confusion` assente si caricano come vuoti.

**Test da scrivere.** Unit `adaptive.test.ts`, `confusion.test.ts`, `question.test.ts` (`due`); componente `App.listening.test.tsx` con `questions.lastCall()`.

**Rischi.** I pesi non devono cambiare il pool (invariante esistente): test esistente «adaptive never changes the pool» esteso.

### S-28 Statistiche: confusioni e andamento per intervallo

**Decisione.** Tieni (dopo S-26.2 e S-27). La UI è del designer (**RD-2**): la logica fornisce `confusedWith(history, id)` e `perIntervalSeries`.

**Piano tecnico.** `logic/stats.ts`: `confusedWith(history, id, limit = 3)` → `{ id, count }[]` (le coppie in entrambi i sensi sommate); componente `statsParts.tsx`: riga dentro la scheda «Per intervallo» già presente, solo se `count >= 3`; stringa `stats.confusedWith` con segnaposto (6 lingue). Nessun colore di `danger` (non è un esito).

**Criteri di accettazione.** Con tre scambi M3→m3 compare «Spesso scambiato con m3» (testo da dizionario) sulla riga di M3 e viceversa; sotto soglia nulla.

**Test da scrivere.** Unit `stats.test.ts`; componente `Stats.test.tsx`.

**Rischi.** Stringa nuova in 6 lingue: `translations.test.ts` la impone.

### S-29 Padronanza dalla finestra recente

**Decisione.** Tieni; interfaccia fissata. Valori provvisori **RM-1 al musicologo**: scelta `{ window: 8, minScore: 0.75, minAnswers: 20 }`, canto `{ window: 6, minScore: 2/3, minAnswers: 12 }`.

**Piano tecnico.** `logic/mastery.ts`: `MasteryRule = { window, minScore, minAnswers }`; `levelUpFor(recent, practice, level, directions)` con `MAX_LEVEL` (nessuna offerta all'ultimo livello): per ogni intervallo del pool e per ogni direzione, sulle ultime `ceil(window / directions.length)` voci del tratto corrente (`currentStint`: la sequenza finale di voci registrate a quel livello, come Gradi), media ≥ `minScore`; in totale ≥ `minAnswers` voci nel tratto. La regola dei giorni sparisce (C-7).

**Criteri di accettazione.** Dato un registro con 20 risposte giuste a livello 2 la suggerisce; con 19 no; un tratto interrotto da un livello inferiore ricomincia; il livello massimo mai; Personalizzato mai.

**Test da scrivere.** Unit `mastery.test.ts` riscritto (tabelle per pratica e direzione); componente `App.levelOffer.test.tsx` (se esiste; altrimenti `App.listening.test.tsx`) per l'offerta nel round.

**Rischi.** Il vecchio test «days» da rimuovere; i valori sono provvisori (una costante).

### S-30 Livello inferiore dalla finestra recente

**Decisione.** Tieni, dopo S-29 e S-26 (F-17). **RM-2 al musicologo** per la soglia in canto (provvisorio: errore = punti ≤ 1).

**Piano tecnico.** `levelDownFor(recent, practice, level)`: tra le ultime `LEVEL_DOWN_WINDOW = 8` voci del tratto, ≥ `LEVEL_DOWN_MIN_WRONG = 5` errate; mai al livello 1, mai in Personalizzato; vince sul livello successivo. Sparisce `ERROR_THRESHOLD`, `ErrorStreak`, `isStruggling` (`logic/session.ts`, `app/useLevelSuggestion.ts`). «Resta qui»: `Set` in memoria `kind:practice:level`.

**Criteri di accettazione.** 5 errori su 8 offrono il livello inferiore, 4 no; dopo «Resta qui» non ricompare fino al ricaricamento; al livello 1 mai.

**Test da scrivere.** Unit `mastery.test.ts` e `session.test.ts` aggiornati; componente: offerta e «Resta qui».

**Rischi.** Cancellare `ErrorStreak` tocca `App.listening.test.tsx` (3 test): aggiornare nella stessa PR.

### S-31 Test mancanti su punti, riproduzione e offerte

**Decisione.** Tieni, divisa: **S-31.1** (`points.test.ts`, `usePlayback.test.tsx`, `useSingRound.test.tsx`, dopo S-15.2) e **S-31.2** (`useLevelSuggestion.test.tsx`, dopo S-30). Nessuna logica nuova.

**Criteri di accettazione.** S-31.1: `points.ts` coperto per tutte le fasce e i suggerimenti (aiuti, confronto, tentativi), `usePlayback` per token, timer `total*1000 + startsInMs` e arresto, `useSingRound` per le sessioni. S-31.2: offerta, rifiuto, «Resta qui» e priorità del livello inferiore.

**Rischi.** Se un test rivela un bug, correggerlo nella stessa PR con test di regressione (regola CLAUDE.md).
