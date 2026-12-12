# Audit musicale e pedagogico: Intervalli, Accordatore, Onboarding, Piano

Ruolo: musicologo / pedagogo dell'ascolto. Metro di paragone: la sezione Gradi (`docs/functional/musicologist.md`, `docs/functional/README.md`, `src/functional/`). Tono neutro. Sola lettura del codice: non ho eseguito l'app né modificato `src/`.

Convenzioni sulle prove: **[V]** = verificato nel codice (file:riga). **[E]** = giudizio professionale mio, senza fonte esterna controllata. **[?]** = incertezza dichiarata. Non ho potuto consultare fonti esterne in questa sessione; le affermazioni sulla pedagogia (Kodály, canzoni-riferimento, psicoacustica) vengono dalla mia conoscenza e sono marcate [E].

## 0. Cosa ho letto

- Gradi: `docs/functional/musicologist.md` (livelli motivati, contesto tonale con cadenza, mastery a finestra 7/8 senza giorni minimi, memoria delle confusioni, risoluzione e confronto dopo la risposta, melodie, accordi, sing con tonica e drone) e `docs/functional/README.md`.
- Intervalli: `src/logic/{levels,intervals,modes,question,adaptive,mastery,score,points,session,pool,singing,attempt,scale,settings}.ts`, `src/components/{Start,Exercise,SingExercise,SingResult,SingAids,AnswerButtons,IntervalSheet}.tsx`, `src/app/{usePlayback,useLevelSuggestion}.ts`, `src/App.tsx` (handler), `src/audio/{engine,envelope}.ts`.
- Accordatore: `src/logic/tuner.ts`, `src/components/Tuner.tsx`, `src/audio/{pitch,midi,useMicPitch}.ts`.
- Onboarding: `src/components/Onboarding.tsx`, `src/logic/voices.ts`, `levelsForExperience` in `levels.ts`.
- Piano: `src/logic/piano.ts`, `src/components/Piano.tsx`, `src/audio/piano.ts`, `src/audio/envelope.ts`.

Non ho letto `Stats.tsx` oltre l'intestazione, né `useSingAttempt`/`useVoiceMeters`: i giudizi su statistiche e guida live sono limitati a ciò che emerge da `logic/stats.ts`, `logic/session.ts` e `SingExercise.tsx`.

## 1. Differenze strutturali rispetto a Gradi (sintesi)

| Aspetto | Gradi | Intervalli (stato attuale) |
|---|---|---|
| Contesto | Cadenza ogni round, tonalità nuova | Due note isolate, nessun contesto [V `question.ts:98-105`] (scelta classica, non un difetto in sé) |
| Feedback dopo la risposta | Risoluzione sonora, confronto per orecchio, tasti illuminati | Solo testo "Era X" + "Hai scelto Y"; nessun suono automatico [V `Exercise.tsx:147-157`, `App.tsx:219-225`] |
| Mastery | Finestra delle ultime risposte (7/8), nessun minimo di giorni (#108) | Totali per giorno, minimo 2 giorni [V `mastery.ts:21`, `mastery.ts:49-60`] |
| Level-down | 5 errori su 8 | 3 errori consecutivi [V `session.ts:47`] |
| Confusioni | Memoria simmetrica e schedulazione ravvicinata | Non registrata: la risposta data non viene salvata [V `session.ts:12-17`] |
| Aiuti mnemonici | Risoluzione verso la tonica come ancora | Nessuna canzone-riferimento né ancora (ricerca nel repo senza esito) |
| Sing | Tonica/drone, gradi cantati con cadenza | Nota di partenza + intervallo da cantare, giudizio sulla sola classe di altezza [V `attempt.ts:143-162`] |
| Livelli oltre il quarto | Livelli 5-8, melodie, accordi | Il livello 4 aggiunge il solo tritono; poi nulla [V `levels.ts:10-15`, `mastery.ts:123`] |

---

## 2. INTERVALLI: Listen

### Cosa c'è (descrizione)
Quattro livelli cumulativi: L1 `M3 P5 P8`, L2 `+M2 P4 M6`, L3 `+m2 m3 m6 m7 M7`, L4 `+TT` [V `levels.ts:10-15`]. Direzione indipendente dal livello: `ascending / descending / harmonic / mixed`, default `mixed` [V `settings.ts:56`, `modes.ts:1-6`]. Note di partenza uniformi in C3-C5 (48-72), discendenti non sotto A2 [V `question.ts:8-11`, `question.ts:63-76`]. Note da 0,9 s, pausa 0,12 s, armonico 1,44 s [V `settings.ts` default, `envelope.ts:29-31`]. Timbro scelto dall'utente: sine / triangle / piano [V `envelope.ts:22-26`].

### Lacune

**L-1. Direzione e livello sono scollegati; il default è la configurazione più difficile.**
`mixed` pesca fra le tre presentazioni, armonico incluso, già al livello 1 [V `question.ts:43-46`, `pool.ts:34`, `settings.ts:56`]. Nel Sing il livello decide la direzione (`levels.ts:80-83`); nel Listen no. L'onboarding non tocca `mode` (`levelsForExperience` imposta solo i livelli, `levels.ts:117-124`). Un principiante vede subito 3 intervalli × 3 presentazioni = 9 item. Per la didattica ascendente/discendente/armonico sono tre abilità distinte: il riconoscimento armonico (fusione, battimenti) è di norma introdotto dopo quello melodico [E].

**L-2. Sequenza dei livelli: salti di dimensione irregolari e ordine discutibile.**
Gli intervalli aggiunti sono 3 / 3 / 5 / 1 [V `levels.ts:10-15`], cioè 3, 6, 11, 12 pulsanti. Il livello 3 aggiunge cinque intervalli in un colpo e raddoppia quasi i pulsanti. Osservazioni di merito [E]:
- m3 compare solo al L3, mentre la coppia M3/m3 (qualità maggiore/minore) è la distinzione più fondativa; in Kodály sol-mi (m3) è il primo intervallo.
- M6 al L2 senza m6 né m7 va bene come contrasto con P5, ma m7 e m6 arrivano insieme a M7 e m2 (tutti i "difficili" nello stesso scaglione).
- Il L4 è un solo intervallo (TT). Il livello esiste per una questione di numerazione, non di avanzamento didattico.
- Il tritono è presentato come `TT` unico (nome "Tritone"); nessun problema terminologico per l'ascolto, dove la distinzione 4ª aumentata / 5ª diminuita non è percepibile in ET [E].

**L-3. Nessun aiuto mnemonico né canzone-riferimento.** [V: nessun riferimento nel repo; `grep` di "song/mnemonic" senza esito nei moduli degli Intervalli]
È l'aiuto più diffuso nella didattica degli intervalli da adulti e coristi. Manca anche un'ancora diversa (colore, "carattere") che Gradi invece offre con la risoluzione verso la tonica. [E] Tensione con le regole del progetto: `CLAUDE.md` vieta le didascalie didattiche; un'etichetta di una o due parole ("Twinkle Twinkle") è nel limite delle etichette brevi, ma va decisa dal PM.

**L-4. Feedback povero dopo la risposta.**
Dopo la risposta compaiono una frase e i colori dei pulsanti [V `Exercise.tsx:147-157`, `AnswerButtons.tsx:40-48`]; non suona nulla in automatico e non c'è confronto per orecchio fra l'intervallo scelto e quello giusto (il "confronto" D8 di Gradi). L'utente può solo toccare Riproduci. Nel Sing esiste "Confronta" (`SingResult.tsx`), che rivela la risposta e vale come aiuto (`App.tsx:201-206`). Il Listen non ha l'analogo.

**L-5. Nessuna memoria delle confusioni.**
`attemptFor` salva solo `correct` booleano (`session.ts:12-17`), non la risposta data; le statistiche sono tally per giorno/intervallo/direzione. Quindi non si può sapere che M6 si scambia con m7, né ripresentare i due ravvicinati. Gradi ha `confusion` e una schedulazione dedicata (`functional/logic/adaptive.ts:11`, `:86-91`). Il costo è una nuova forma dati (migrazione `storage.ts`).

**L-6. Regola di padronanza: granularità giornaliera e minimo due giorni.**
- `choose: { minAttempts: 10, minScore: 0.8, minDays: 2 }` [V `mastery.ts:21`]. Gradi ha deciso di non imporre giorni minimi (#108: prove deboli che la distanza temporale giovi all'apprendimento percettivo, `functional/musicologist.md` §5.1) [E su quel giudizio].
- `recentResults` accumula **giornate intere** finché supera `minAttempts` e `minDays` (`mastery.ts:44-60` e commento "stats are aggregated per day"): una sessione di 40 risposte pesa per intero, anche se gli errori sono tutti dei primi minuti.
- Con direzione `mixed`, ogni intervallo deve raggiungere la soglia 0,8 in ciascuna delle 3 direzioni separatamente, su `ceil(10/3)=4` risultati almeno (`mastery.ts:76-78`, `mastery.ts:105-110`): sono 3 intervalli × 3 direzioni = 9 celle da riempire al L1 prima che il livello 2 sia offerto. [V per la struttura; non l'ho simulata: l'effetto pratico sul tempo di avanzamento è **[?]**]
- Manca un criterio di precisione (non necessario con soli pulsanti di intervallo, dove "rispondere sempre P5" fallisce già il richiamo degli altri). Qui l'assenza non è un difetto.

**L-7. Level-down su 3 errori consecutivi.**
`ERROR_THRESHOLD = 3` (`session.ts:47`), contatore in memoria che si azzera al cambio livello. Una striscia di 3 errori accade spesso anche con un'accuratezza del 70% [E: dell'ordine di un terzo delle sessioni da 30 risposte, calcolo a mente, non simulato]; con 6-12 pulsanti e item pesati sui deboli (adattività) è ancora più probabile. Gradi usa 5 su 8 (US-9). L'offerta è gentile e rifiutabile, quindi il danno è motivazionale, non bloccante. Al livello 1 non viene mai offerta (`previousLevel`, `session.ts`).

**L-8. Adattività: dimenticanza rapida e item diluiti.**
Punteggi per `pratica:intervallo:direzione`, EMA α=0,3, prior 0,5, **emivita di 1 giorno** verso il prior [V `adaptive.ts:14-18`, `adaptive.ts:85-92`]. Dopo una settimana un errore sistematico è praticamente cancellato (`0,5^7≈0,8%`). Con 3 direzioni, un intervallo si divide in 3 item, e un item mai chiesto resta a 0,5 (cioè "debole", boost 2): comportamento voluto per la copertura ma che sposta peso sugli item non ancora visti. Gradi usa la stessa emivita (`functional/logic/adaptive.ts:33`): non è una differenza, ma l'effetto è più pesante qui perché lo spazio degli item è 3× più grande. **[?]** Non ho dati reali per dire quale emivita sia giusta.

**L-9. Registro, timbro e udibilità.**
- Il registro di partenza è uniforme su 25 semitoni, senza controllo sulla sonorità: un intervallo armonico minore in C3-G3 ha battimenti/ruvidità forti (banda critica larga in basso) [E, psicoacustica Plomp-Levelt; **[?]** non misurato sul sintetizzatore dell'app].
- Il timbro `sine` viene suonato com'è per gli intervalli fino ad A2 (110 Hz), quasi inudibile su altoparlante di telefono [V `question.ts:11`, `engine.ts:269`]. Gradi ha la regola D15 (sine → triangle nelle cadenze, `envelope.ts:181-183`), ma vale solo per le cadenze: le note degli intervalli la ignorano.
- Un solo timbro per sessione: il riconoscimento resta legato al suono scelto. Variare timbro e registro è la difesa classica contro l'apprendimento "del suono" anziché dell'intervallo [E].
- Durate fisse (0,9 s + pausa 0,12 s): nessuna progressione per tempo di ascolto.

**L-10. Nessun percorso oltre il livello 4.**
`levelUpFor` restituisce `null` al L4 (`mastery.ts:123`); L4 contiene un solo intervallo nuovo. Un utente "avanzato" parte dal L3 (`levels.ts:111-115`) e finisce subito la sequenza. Non ci sono intervalli composti (9ª, 10ª: rilevanti per la musica corale), intervalli in contesto tonale (dove Gradi offre l'altra strategia; la ricerca citata in Gradi, Lake [S8], dice che sono abilità diverse), né catene melodiche.

**L-11. Etichetta dei semitoni su ogni pulsante.**
Ogni pulsante mostra "N semitoni" [V `AnswerButtons.tsx:63-65`]. Aiuta a collegare nome e distanza, ma incoraggia il conteggio mentale al posto del riconoscimento; valore dubbio ai livelli alti. **[?]** Dipende dal pubblico (principianti vs. studenti di teoria).

### Proposte (Listen)

**MUS-01. Livelli legati alla presentazione (asc → desc → armonico) e default sicuro.**
- Sezione: Intervalli/Listen.
- Problema: L-1; il default `mixed` al L1 inclusa l'armonia.
- Proposta: nei livelli numerati la modalità dipende dal livello come nel Sing (esempio: L1-2 solo ascendente, L3 + discendente, L4 + armonico), con "Personalizzato" libero come oggi; oppure, minimo, default `ascending` per i nuovi utenti. Il chip direzione resta per il custom.
- Valore didattico: riduce il carico iniziale (3 → 1 presentazione); sequenza coerente con la didattica; allinea il Listen al Sing.
- Priorità: **P0** (tocca l'esperienza di ogni principiante).
- Dipendenze: MUS-02 (nuova sequenza); `mastery.ts` già legge `questionDirections`, quindi la padronanza segue la nuova pool; `poolKey`.

**MUS-02. Riordino dei livelli in scaglioni più piccoli.**
- Problema: L-2.
- Proposta (da validare con utenti, [E]): L1 `P5 M3 P8` (invariato, contrasti netti); L2 `m3 P4 M2`; L3 `M6 m7 m2`; L4 `m6 M7`; L5 `TT`. Un nuovo intervallo di qualità opposta (m3 accanto a M3) prima possibile; i semitono pieni prima dei vicini.
- Valore: 3-4 pulsanti nuovi per volta, coppie maggiore/minore insegnate in contrasto.
- Priorità: P1.
- Dipendenze: `LEVEL_NUMBERS` e `isLevelNumber` (`levels.ts:7`, `:57-59`), migrazione dei livelli salvati (`settings`: un L3 vecchio non deve diventare un L3 più facile o più difficile senza avviso); `levelsForExperience`; test e i18n delle ipotesi "Livello N".

**MUS-03. Canzoni-riferimento per intervallo (facoltative).**
- Problema: L-3.
- Proposta: per ogni intervallo, un'ancora di una-due parole, per direzione, mostrata nello `IntervalSheet`/dopo la risposta o come aiuto opzionale; localizzata per lingua (le canzoni sono culturali). Preferire repertorio di pubblico dominio o tradizionale per evitare questioni di diritti. Esempi plausibili [E, **[?]** da far verificare a un revisore per ogni lingua]: M2 asc "Fra Martino/Frère Jacques"; m3 disc "Hey Jude" (diritti: preferire "Greensleeves" asc); P4 asc "Marcia nuziale" (Lohengrin); P5 asc "Brilla brilla"; P8 "Over the Rainbow" (diritti).
- Valore: la strategia mnemonica più usata dai principianti; costruisce una rappresentazione condivisa col canto.
- Priorità: P1.
- Dipendenze: decisione PM sulla regola "niente didascalie"; chiavi i18n per sei lingue; test lingua per lingua.

**MUS-04. Confronto sonoro dopo la risposta (Listen).**
- Problema: L-4.
- Proposta: dopo la risposta, un tocco sul pulsante di un intervallo lo riproduce dalla stessa nota di partenza e nella stessa direzione, senza punteggio (come il compare D8 di Gradi); dopo un errore, suonare automaticamente l'intervallo corretto (solo con `autoPlay`) e poi, a richiesta, quello scelto. Opzionale: illuminare le note sulla tastiera del Piano.
- Valore: l'ascolto contrastivo giusto/sbagliato è l'esercizio più efficace dopo un errore; oggi non c'è.
- Priorità: P1.
- Dipendenze: `usePlayback` (`play` con parte "interval" già esiste, `usePlayback.ts:75-89`); `AnswerButtons` deve restare abilitato dopo la risposta (oggi `disabled`, `AnswerButtons.tsx:55`) o ottenere un gruppo separato; i18n; test componenti.

**MUS-05. Memoria delle confusioni per gli intervalli.**
- Problema: L-5.
- Proposta: salvare la risposta data; mantenere una coppia confusa simmetrica con EMA come in Gradi; dopo un errore ripresentare i due intervalli entro pochi round (rispettando `MAX_SHARE` e `MAX_REPEATS`); mostrare in Statistiche "confuso con". Calcolo suggerito: peso `boost(e)·(1+β·max c)` come Gradi.
- Valore: lavora sulle coppie realmente confuse (di solito m6/M6, m7/M7, P4/TT; [E] da confermare coi dati).
- Priorità: P1.
- Dipendenze: nuova forma dati e migrazione in `storage.ts` (chiave `stats`/`adaptive`); `attemptFor`; `adaptive.ts`; Stats; MUS-04 per il contrasto sonoro.

**MUS-06. Regola di padronanza basata su finestra, senza minimo di giorni.**
- Problema: L-6.
- Proposta: sostituire l'aggregazione per giorno con una finestra sulle ultime N risposte per intervallo (come 7/8 in Gradi); eliminare `minDays`; la soglia per direzione vale solo se la pool ha più direzioni e con N adeguata, altrimenti il test per direzione è ridondante.
- Valore: l'offerta del livello successivo segue le prestazioni recenti anziché l'orologio; progressi percepibili.
- Priorità: P1.
- Dipendenze: i risultati di dettaglio per risposta non sono nel `stats` per giorno (vedi MUS-05: stessa migrazione); `levelUpFor`, `useLevelSuggestion`; test delle soglie.

**MUS-07. Level-down su finestra.**
- Problema: L-7.
- Proposta: sostituire "3 errori di fila" con "almeno 5 errori sugli ultimi 8" (il valore di Gradi), con eventuale proporzione al numero di pulsanti (il caso è molto più probabile con 3 pulsanti che con 12).
- Valore: meno falsi allarmi, tono più incoraggiante.
- Priorità: P1.
- Dipendenze: `session.ts` (`ErrorStreak`), `useLevelSuggestion.ts`; test.

**MUS-08. Emivita dell'adattività e peso degli item.**
- Problema: L-8.
- Proposta: valutare emivita maggiore (es. 3-7 giorni) per gli item con molti risultati, o aggregare per intervallo e usare la direzione solo come moltiplicatore; verificare con dati reali prima di cambiare.
- Valore: gli errori sistematici non si perdono fra una sessione e l'altra.
- Priorità: P2 (**[?]** nessun dato empirico).
- Dipendenze: dati di utilizzo; `adaptive.ts` e i test esistenti; MUS-05.

**MUS-09. Registro e timbro: udibilità e varietà.**
- Problema: L-9.
- Proposta: (a) applicare agli intervalli la regola D15 (`sine` → `triangle` sotto ~G3, oppure fino a una frequenza minima); (b) alzare il limite inferiore degli intervalli armonici (es. non sotto C3-G3 [E, da verificare all'ascolto su telefono]); (c) timbro "Misto" opzionale che ruota i timbri; (d) a livelli alti, accorciare la durata o ridurre la pausa.
- Valore: intervalli udibili su altoparlanti piccoli; difesa contro l'apprendimento legato a un timbro.
- Priorità: P2.
- Dipendenze: `question.ts` (limiti), `engine.ts`, `settings.ts` (nuovo valore timbro e migrazione), test E2E audio.

**MUS-10. Percorso avanzato: intervalli composti e in contesto.**
- Problema: L-10.
- Proposta: livelli 5+ con 9ª minore/maggiore e 10ª minore/maggiore (spesso incontrate nel canto corale); un livello "in contesto" in cui l'intervallo segue una cadenza e si chiede come relazione fra gradi, collegato al motore di Gradi senza importarlo (rispetto del confine D18).
- Valore: continuità oltre il livello 4; rilevanza per un coro.
- Priorità: P1 (senza questo il percorso finisce rapidamente per l'utente avanzato).
- Dipendenze: MUS-02; `INTERVALS`/`IntervalId` da estendere (`intervals.ts:1-13`) con effetti su stats, adattività e i18n; il confine `no-restricted-imports` fra dominio intervalli e funzionale (`CLAUDE.md`, D18) impone che il contesto sia riscritto o passi da `App.tsx`.

**MUS-11. Etichetta dei semitoni opzionale.**
- Problema: L-11.
- Proposta: mostrarla ai primi livelli e nasconderla (o renderla disattivabile) ai livelli più alti.
- Valore: meno spinta al conteggio.
- Priorità: P2 (**[?]** dubbio sul beneficio reale).
- Dipendenze: `AnswerButtons.tsx`, stringhe `answers.semitone.*`.

---

## 3. INTERVALLI: Sing

### Cosa c'è
Livelli di canto: L1 `P1 M2`, L2 `+m2 m3 M3`, L3 `+P4 P5 P8`, L4 `+m6 M6 m7 M7 TT` [V `levels.ts:21-26`]. L1 solo ascendente; L2 ascendente, con il discendente sbloccato dopo 3 round da ≥2 punti di fila in sessione; da L3 entrambi [V `levels.ts:74-83`, `score.ts:11-33`]. Punti 3/2/1/0 per tentativi e aiuti [V `points.ts`]. Aiuti: scala di passaggio, guida live, nota bersaglio [V `SingAids.tsx`]. Tolleranza predefinita 25 cent (10-50) [V `singing.ts:3-5`]. Gamma delle note = unione dei range delle voci scelte [V `voices.ts:12-17`, `:40-46`].

### Lacune

**S-1. Il giudizio sulla classe di altezza non verifica l'intervallo.**
`evaluateNote` calcola `foldCents((note.midi − target) × 100)` [V `attempt.ts:143-147`] e `evaluateAttempt` prende l'ultima nota stabile [V `attempt.ts:154-162`]. Dunque l'ottava è ignorata:
- "P8" richiesta si supera cantando di nuovo la nota di partenza (stessa classe di altezza del P1);
- "m7 ascendente" si supera cantando una "M2 discendente" (stesso risultato di classe), e in generale la direzione richiesta (icona freccia, `SingExercise.tsx:116-118`) non è verificata.
Per un esercizio il cui scopo è "cantare l'intervallo" il giudizio verifica solo la classe di altezza del bersaglio. La scelta è comprensibile per voci diverse che cantano in ottave diverse; ma non è dichiarata e nessuna informazione torna all'utente.

**S-2. Sequenza dei livelli di canto.**
- P8 al L3 coincide con P1 nel giudizio (S-1): non è un item nuovo.
- m2 al L2 prima di P4/P5 va contro una sequenza per tonalità (so-mi, so-do: gli intervalli dell'accordo di tonica, M3/P5/P8, e la 4ª) che i metodi corali usano come primi [E]; il semitono è fra i più difficili da intonare da adulti non allenati [E].
- Il discendente al L2 dipende da uno stato in memoria (`SingSession`, "in memory only", `score.ts:11-33`): chiusa l'app, lo sblocco si perde. Al L1 il discendente non esiste.

**S-3. Note di partenza ai bordi del range.**
`startCandidates` con `range` copre da `low` a `high − semitones` (ascendente) senza margini [V `question.ts:63-76`], e i range sono le tessiture nominali da coro amatoriale [V `voices.ts:11-17`]. Il bersaglio può cadere sulla nota più alta o più bassa della voce (zona di passaggio, fatica), quindi un errore non dipende dalla discriminazione intervallare. L'onboarding raccoglie la tessitura misurata, ma poi la scarta (vedi O-1).

**S-4. Tolleranza costante.**
25 cent per ogni intervallo e livello [V `singing.ts:5`], `CLOSE_FACTOR = 2` [V `attempt.ts:33`]. Piccoli intervalli (m2) richiedono più precisione ai fini dell'identità dell'intervallo (un errore di 25 cent su un semitono è una variazione di un quarto), mentre per grandi intervalli a freddo è un obiettivo ambizioso per i principianti [E].

**S-5. Nessun feedback sulle tendenze d'intonazione.**
`CentsGauge` mostra l'errore del singolo tentativo [V `SingResult.tsx`]; non c'è una sintesi per intervallo/direzione (es. "tendi a calare sulle ascendenti ampie") nelle statistiche. **[?]** Non ho letto `Stats.tsx` oltre l'intestazione; verificare prima se è già presente.

**S-6. Scala di passaggio: commento e dati divergono, m2 senza scala.**
Il commento dice "major for the major and perfect intervals, natural minor for the minor ones, Lydian for the tritone" [V `scale.ts:3-6`], ma `m7` è `[0,2,4,5,7,9,10]` (misolidio, non minore naturale) [V `scale.ts:18`]; `m2` è `[0,1]` (nessuna scala vera); `m6` `[0,2,3,5,7,8]` è minore naturale (coerente). Musicalmente la scelta è difendibile (la 7ª minore dentro un colore dominantico), ma il commento è inesatto. Da decidere se `m6` e `m7` debbano appartenere alla stessa tonalità.

**S-7. Nessuna fase di ascolto/eco.**
L'utente ascolta solo la nota di partenza e canta il bersaglio. Non c'è un esercizio "ascolta l'intervallo e riproducilo" (eco), né canto collegato al riconoscimento (identifica poi canta). Gradi ha melodie e accordi; qui non c'è un passaggio intermedio fra Listen e Sing. **[?]** Potrebbe duplicare Sing con aiuto "bersaglio".

### Proposte (Sing)

**MUS-12. Verifica dell'intervallo oltre la classe di altezza.**
- Problema: S-1.
- Proposta: calcolare anche la distanza dall'altezza di partenza **senza** piegare l'ottava (nota cantata − nota di partenza), e: (a) mostrare feedback neutro quando la classe è giusta ma la direzione o l'ottava no ("giusta, ma in direzione opposta"); (b) richiedere direzione corretta per i 3 punti dal L2 in su; (c) per P8 richiedere l'ottava superiore (e per P1 la stessa ottava), con tolleranza di ±1 ottava sul range vocale quando la nota non è raggiungibile nell'ottava indicata.
- Valore: l'esercizio misura finalmente ciò che dichiara; elimina il percorso banale di P8 e della direzione.
- Priorità: **P0** (**[?]** o P1: dipende dalla scelta di prodotto "classe di altezza vs intervallo"; l'incertezza è come reagiscono utenti che cantano abitualmente in un'altra ottava).
- Dipendenze: `evaluateNote` e `AttemptResult` (nuovi campi), `points.ts`, `SingResult.tsx`, `useVoiceMeters`/guida (la guida piega già l'ottava: `guidePosition`, `attempt.ts:194-197`); test; i18n; MUS-13 e MUS-14.

**MUS-13. Riordino dei livelli di canto e sblocco persistente del discendente.**
- Problema: S-2.
- Proposta ([E], da validare): L1 `P1 M2 M3` ascendenti; L2 `P5 P4 m3` + discendenti sbloccati; L3 `m2 M6 P8 (a ottava verificata)`; L4 il resto. Salvare lo sblocco del discendente per livello (persistenza), non solo nella sessione.
- Valore: gli intervalli dell'accordo di tonica per primi; il semitono dopo che l'orecchio è affinato.
- Priorità: P1.
- Dipendenze: MUS-12 per P8; `levels.ts`, `singDirections`, `SingSession`; migrazione dello sblocco; test di pool.

**MUS-14. Note di partenza nella zona comoda del range.**
- Problema: S-3.
- Proposta: escludere 2-3 semitoni ai bordi del range (o usare il range misurato con margine) per partenze e bersagli, salvo per il custom.
- Valore: gli errori dipendono dall'intonazione, non dall'estensione.
- Priorità: P1.
- Dipendenze: MUS-23 (memorizzare la tessitura misurata); `question.ts`, `pool.ts`, `poolKey`.

**MUS-15. Tolleranza di canto progressiva.**
- Problema: S-4.
- Proposta: tolleranza per livello (es. più ampia ai primi, 15-20 cent agli ultimi) o per dimensione dell'intervallo, mantenendo l'impostazione manuale come scelta esplicita.
- Valore: obiettivo che cresce con l'abilità.
- Priorità: P2 (**[?]** anche su soglie: il vibrato di un cantante classico supera ±25 cent; `SPLIT_CENTS = 70` rispetto alla mediana `attempt.ts:23, :63-77` potrebbe spezzare note con vibrato ampio; non verificato).
- Dipendenze: `settings.ts` (`tolerance`), `Settings.tsx`; test.

**MUS-16. Tendenza d'intonazione per intervallo nelle statistiche.**
- Problema: S-5.
- Proposta: salvare l'errore in cent (con segno) per ogni tentativo e mostrare nella scheda dell'intervallo la media (calante/crescente) e la stabilità.
- Valore: feedback specifico e azionabile.
- Priorità: P2.
- Dipendenze: nuovo campo nelle statistiche e migrazione; `Stats`.

**MUS-17. Scale di passaggio coerenti e documentate.**
- Problema: S-6.
- Proposta: allineare commento e dati (o decidere quale modo per m6/m7); fornire per m2 un aiuto diverso (la scala non esiste: ad es. approccio cromatico dal bordo).
- Valore: aiuto coerente con il nome dell'intervallo.
- Priorità: P2.
- Dipendenze: `scale.ts` e suoi test.

**MUS-18. Esercizio d'eco (opzionale).**
- Problema: S-7.
- Proposta: modalità "ascolta e canta" in cui l'intervallo suona per intero (due note) e l'utente canta il secondo suono, senza nome; ponte fra Listen e Sing.
- Valore: transfer dal riconoscimento alla produzione.
- Priorità: P2 (**[?]** da validare con i tester).
- Dipendenze: MUS-12; nuova pratica o variante di `Practice`, impatto su settings e stats.

---

## 4. ACCORDATORE (Tuner)

### Cosa c'è
Accordatore vocale: nota più vicina in temperamento equabile con A4 = 440 Hz, errore in cent, grafico ±50 cent, scia degli ultimi 4 s [V `tuner.ts:7-20`, `midi.ts:1-7`]. Stato "in intonazione" entro la tolleranza del canto (default 25 cent) [V `Tuner.tsx:24-28`, `:223`, `App.tsx:414`]. Rilevamento YIN 70-1200 Hz, chiarezza ≥ 0,85, buffer 4096 [V `pitch.ts:22-27`, `useMicPitch.ts:15`, `:98`].

### Lacune

**T-1. Nessun riferimento sonoro.**
L'accordatore ascolta e basta [V `Tuner.tsx`]: nessuna nota da emettere né bordone da cui partire. L'esercizio abituale con un accordatore per voce è cantare contro un riferimento. Gradi ha il drone della tonica (D28).

**T-2. Una sola soglia con due significati.**
La banda "in intonazione" è la tolleranza del canto (10-50 cent, default 25 [V `singing.ts:3-5`]); per uno strumento che si chiama "Accordatore" ±25 cent è larga [E: ±5-10 cent è la soglia ordinaria; **[?]** per la voce con vibrato è accettabile]. Modificare la tolleranza nelle impostazioni cambia anche l'esercizio di canto.

**T-3. Diapason fisso a 440 Hz.**
`A4_FREQUENCY = 440` costante [V `midi.ts:2`], usata da `frequencyToMidi` (`singing.ts:8`), dal motore audio e dal piano. Nessuna impostazione per 442 (usato da molte orchestre e cori), né per accordature barocche (415) [E].

**T-4. Nomi enarmonici solo con diesis.**
Le nomi delle note usano solo diesis (`noteNames` di ogni lingua, es. `it.ts:324`: "La♯", "Do♯"…). Un corista legge "Si♭" per la nota 70 in un brano in Mi♭; "La♯" è un nome meno usato nel repertorio e nel solfeggio [E].

**T-5. Solo temperamento equabile.**
Il bersaglio è sempre la nota ET più vicina. Per la voce in armonia (terze/quinte pure) le deviazioni teoriche sono −14 cent (M3), +2 (P5), +16 (m3) rispetto a ET [E: rapporti 5/4, 3/2, 6/5], tutte entro la tolleranza di 25 cent; per un coro che canta accordi è un riferimento utile ma non necessario. **[?]** Opzione di nicchia.

**T-6. Nessuna misura di stabilità.**
Il grafico mostra la scia ma non c'è sintesi (vibrato ampiezza/frequenza, deriva). **[?]** Non necessario per l'obiettivo "strumento gratuito".

### Proposte (Accordatore)

**MUS-19. Nota di riferimento e bordone nell'accordatore.**
- Problema: T-1.
- Proposta: pulsante "Suona la nota" (nota scelta o quella corrente) con timbro triangolo/piano, con la banda calcolata sul bersaglio; opzione bordone continuo. Riusa `startHeldNote` del motore.
- Valore: l'accordatore diventa uno strumento di studio dell'intonazione, non solo un misuratore.
- Priorità: P1.
- Dipendenze: `audio/engine.ts` (`startHeldNote`, già usato dal Piano), timbro; interazione microfono/uscita (rischio di retroazione e rilevamento della propria nota: **[?]** test su dispositivi reali, cuffie vs altoparlante).

**MUS-20. Soglia propria dell'accordatore.**
- Problema: T-2.
- Proposta: soglia indipendente (default ±10 cent) con la tolleranza del canto invariata; oppure fascia fissa.
- Valore: lo strumento diventa preciso; il canto non cambia comportamento per effetto collaterale.
- Priorità: P2.
- Dipendenze: nuova impostazione e `sanitizeSettings`; `Tuner.tsx`; test.

**MUS-21. Diapason regolabile.**
- Problema: T-3.
- Proposta: impostazione A4 (415-466 Hz, passo 1 Hz, default 440) applicata a motore audio, piano, accordatore e giudizio del canto.
- Valore: uso con pianoforte o coro a 442; accordature barocche.
- Priorità: P2.
- Dipendenze: tutti i punti che usano `A4_FREQUENCY` (`midi.ts`, `singing.ts`, `engine.ts`, `piano.ts`); `settings.ts` e migrazione; risposta del microfono (nessuna variabile oltre il calcolo).

**MUS-22. Nomi enarmonici (♯/♭).**
- Problema: T-4.
- Proposta: preferenza "♯" / "♭" (o "A♯/B♭" doppio) per accordatore, piano e onboarding.
- Valore: terminologia coerente con il repertorio.
- Priorità: P2 (**[?]** anche sul numero di lingue con tradizione dei bemolli).
- Dipendenze: `Locale.noteNames` (`i18n/types.ts`), `noteName()`, test lingua.

(T-5 è trattata in MUS-30; T-6 non produce un item.)

---

## 5. ONBOARDING

### Cosa c'è
Tre passi: scelta voce (carte S/A/T/B, multipla), misura facoltativa della tessitura (tenere la nota più bassa e la più alta 800 ms entro ±50 cent), esperienza ("Riconosci gli intervalli a orecchio? Non ancora / Alcuni / La maggior parte") [V `Onboarding.tsx:126-203`, `en.ts:45-50`, `tuner.ts:154-157`]. `voicesForRange` seleziona le voci che coprono la misura [V `voices.ts:90-106`]. Esperienza → livello di ascolto e canto uguale: principiante 1, intermedio 2, avanzato 3 [V `levels.ts:111-124`].

### Lacune

**O-1. La tessitura misurata viene scartata.**
`onMeasured` converte la misura in voci (`voicesForRange`) e la perde [V `Onboarding.tsx:180-185`]; `Settings` memorizza solo `voices` [V `settings.ts`]. Il Sing userà i range nominali S/A/T/B [V `voices.ts:12-17`], non quello dell'utente. Un utente con una tessitura di un'ottava (voce non allenata) riceve note bersaglio fuori portata.

**O-2. Il livello di partenza deriva da un'autovalutazione.**
Una sola domanda ("Riconosci gli intervalli a orecchio?") imposta sia `level` sia `singLevel` allo stesso valore [V `levels.ts:117-124`]. Ascoltare e cantare sono abilità separate (anche Gradi le tiene su progressioni distinte), e l'autovalutazione di chi si dice "avanzato" porta al L3, mai al L4 [V commento `levels.ts:117-120`]. Nessuna prova di discriminazione né di intonazione (per esempio imitare 2-3 note) che dia un livello e una tolleranza di partenza ragionevoli.

**O-3. Tassonomia di voci limitata.**
Quattro voci SATB con tessiture da coro amatoriale (S C4-G5; A G3-D5; T C3-G4; B E2-D4 [V `voices.ts:12-17`]). Mancano mezzosoprano/baritono, controtenori, voci in muta o di bambini, utenti non corali. La scelta multipla attenua la mancanza. I range sono plausibili per dilettanti, ma l'estremo alto di S (G5) e T (G4) è inferiore al range tipico professionale; **[?]** per amatori è scelta conservativa e adeguata.

**O-4. Validazione debole della misura.**
La nota "tenuta" richiede 800 ms entro ±50 cent [V `tuner.ts:154-157`]: criterio permissivo; il rilevatore YIN può sbagliare ottava agli estremi (falsetto, vocal fry) e `sortedRange` inverte senza avviso se le note sono in ordine opposto [V `voices.ts:48-50`]. Non c'è un controllo di ampiezza minima né di plausibilità (es. almeno una quinta). **[?]** Non ho misurato la frequenza degli errori in pratica.

### Proposte (Onboarding)

**MUS-23. Salvare e usare la tessitura misurata.**
- Problema: O-1.
- Proposta: memorizzare `{low, high}` misurati (e il margine comodo) accanto alle voci; il Sing li usa al posto del range nominale quando presenti; impostazione per ripetere la misura.
- Valore: note bersaglio alla portata dell'utente.
- Priorità: P1.
- Dipendenze: `settings.ts` (campo opzionale, `sanitizeSettings`), `rangeForVoices`/`pool.ts`/`poolKey`, MUS-14; Impostazioni.

**MUS-24. Prova di collocazione breve (ascolto e canto).**
- Problema: O-2.
- Proposta: sostituire o affiancare l'autovalutazione con 4-5 domande reali (intervalli di difficoltà crescente) e 2-3 note da intonare, che assegnino `level`, `singLevel` e tolleranza iniziale separati; facoltativa e saltabile (la regola "pochi tocchi" del progetto resta valida se è opzionale).
- Valore: livelli di partenza coerenti con l'abilità, niente frustrazione o noia iniziale.
- Priorità: P1.
- Dipendenze: riusa `generateQuestion` e `evaluateAttempt`; confine con le statistiche (non devono entrare nei dati dell'utente); microfono già gestito dall'onboarding.

**MUS-25. Tassonomia delle voci e range libero.**
- Problema: O-3.
- Proposta: affiancare alle quattro voci un range libero ("scegli estremi") e/o ulteriori tipi (mezzo, baritono); presentare il range per primo e dedurre la voce.
- Valore: inclusività; meno ipotesi sul genere/tipo di voce.
- Priorità: P2.
- Dipendenze: MUS-23; `VOICES`, `isVoice`, traduzioni in sei lingue.

**MUS-26. Validazione della misura.**
- Problema: O-4.
- Proposta: richiedere un'ampiezza minima (es. ≥ 7 semitoni), segnalare e ripetere se le note sono invertite o troppo vicine, e filtrare i salti d'ottava dubbi (confronto con un secondo campione).
- Valore: range affidabile.
- Priorità: P2.
- Dipendenze: `tuner.ts` (`updateHold`), `Onboarding.tsx`; test.

---

## 6. PIANO

### Cosa c'è
Tastiera a 88 tasti (A0-C8) con note tenute, tastiera del computer (A = Do centrale) e nome dell'intervallo quando due tasti sono tenuti [V `logic/piano.ts:6-8`, `:43-46`, `:85-93`; `Piano.tsx:193-194`, `:250`]. Chip di replay dell'ultimo esercizio, con i tasti della domanda evidenziati [V `Piano.tsx:62`, `:254-273`]. Sintesi: somma di parziali inarmonici con fondamentale esatta in ET [V `audio/piano.ts:99-105`], decadimenti per registro, rumore del martelletto [V `audio/piano.ts:19-33`, `:107-116`, `:162-170`].

### Lacune

**P-1. Orientamento sulla tastiera.**
Solo il Do centrale è etichettato [V `logic/piano.ts:14-15`]; gli altri Do e le note non hanno etichetta visibile (le etichette accessibili contengono il nome, `Piano.tsx:299`). L'app usa ovunque la numerazione scientifica (C4 = 60) [V `CLAUDE.md`, `singing.ts:414-422`]: un tasto qualsiasi non indica la sua ottava.

**P-2. Nessun sostegno (pedale/sustain) né note a durata fissa.**
`startHeldNote` suona finché il tasto è premuto e rilascia al sollevamento [V `engine.ts:493`]. Per ascoltare un intervallo melodico (due note in successione) la seconda nota arriva quando la prima è già spenta; per quello armonico serve premere due tasti in simultanea. **[?]** Un sostegno commutabile sarebbe un'opzione utile ai principianti; non è nell'obiettivo dichiarato ("strumento gratuito").

**P-3. Nome dell'intervallo: composti e ortografia.**
`intervalBetween` restituisce l'intervallo semplice più "+ N ott." (es. 13 semitoni = m2 + 1 ott.; il nome musicale è "nona minore") [V `logic/piano.ts:85-93`, `Piano.tsx:250`]. Con 6 semitoni l'etichetta è "Tritono". Non distingue 2ª aumentata da 3ª minore, né 4ª aumentata da 5ª diminuita (impossibile senza ortografia). Per l'obiettivo "ascolto" è accettabile; **[?]** per studenti di teoria potrebbe generare confusione.

**P-4. Timbro.**
Il piano sintetico segue un modello elaborato (inarmonicità, decadimenti), ma non applica l'allungamento d'ottava (stretch tuning) del pianoforte reale, le fondamentali sono ET esatte [V `audio/piano.ts:103-105`]. È la scelta corretta per un riferimento d'intonazione. Il timbro è lo stesso scelto per l'esercizio (sine/triangle/piano). **[?]** Non ho ascoltato il suono: non posso giudicarne la fedeltà.

### Proposte (Piano)

**MUS-27. Etichette di ottava su tutti i Do.**
- Problema: P-1.
- Proposta: mostrare "C3, C4, C5…" (numerazione dell'app, nella lingua scelta) su ogni Do; gli altri tasti restano senza etichetta (per il principio "semplicità").
- Valore: orientamento immediato e coerenza con i nomi nel resto dell'app.
- Priorità: P2.
- Dipendenze: `logic/piano.ts` (`WhiteKey`), `Piano.tsx`, i18n delle note.

**MUS-28. Sostegno commutabile.**
- Problema: P-2.
- Proposta: interruttore "Sostieni" (le note restano per qualche secondo), per confrontare intervalli melodici.
- Valore: l'esplorazione degli intervalli sulla tastiera diventa praticabile con un dito.
- Priorità: P2 (**[?]** va deciso se rientra in "strumento libero").
- Dipendenze: `engine.ts` (durata e budget dei parziali), `Piano.tsx`.

**MUS-29. Nomi degli intervalli composti.**
- Problema: P-3.
- Proposta: nomi musicali (nona, decima…) per i composti in luogo di "+ N ott.", con le traduzioni.
- Valore: terminologia corretta.
- Priorità: P2.
- Dipendenze: `logic/piano.ts` (`intervalBetween`), stringhe i18n in sei lingue, test.

---

## 7. TRASVERSALI

**MUS-30. Temperamento: ET come unica scelta (decisione da documentare).**
- Problema: T-5 e S-4. Tutta l'app è in ET [V `midi.ts:6-8`]. Per ascolto e canto di intervalli isolati ET è la convenzione; per la musica corale in armonia le terze pure differiscono di ~14-16 cent.
- Proposta: documentare la scelta (nota in Impostazioni o nella pagina presentazione) e valutare in seguito un riferimento "puro" opzionale per il bordone (MUS-19) e per gli intervalli armonici nel Listen (ascolto del battimento delle terze).
- Valore: trasparenza; apre la strada a un uso più musicale.
- Priorità: P2 (**[?]** richiesta reale non verificata).
- Dipendenze: MUS-19, MUS-21; `midi.ts`.

## 8. Esiti negativi e limiti dell'audit

- Non ho riscontrato incongruenze nei nomi degli intervalli per en/it/fr/de nei punti letti (`interval.*.name/short`), né nel calcolo di `intervalBetween` per la compresenza di P8 e unisono [V `logic/piano.ts:81-93`]. Ho controllato solo le righe citate delle quattro lingue, non tutte e sei.
- La ricerca di "confusion/mnemonic/song/just intonation/temperament" in `src/` ha trovato risultati solo nel dominio Gradi (`src/functional/`) e in test.
- Non ho eseguito l'app, i test, né misurato prestazioni del sintetizzatore, comportamento del microfono o durata reale delle sessioni; tutte le stime di probabilità sono ragionamenti a mente.
- Non ho letto `Stats.tsx` oltre l'intestazione né gli hook di canto: S-5 e MUS-16 vanno ricontrollati.
- Le proposte sulle sequenze dei livelli (MUS-02, MUS-13) e sulle canzoni (MUS-03) sono ipotesi da validare con tester reali e da far rivedere a un parlante per lingua.

## 9. Tabella riepilogativa

| ID | Sezione | Problema (sintesi) | Proposta (sintesi) | Priorità | Dipendenze |
|---|---|---|---|---|---|
| MUS-01 | Listen | Default `mixed` con armonico già al L1; direzione scollegata dal livello | Direzione legata al livello (asc → desc → armonico) o default ascendente | P0 | MUS-02, `mastery`, `poolKey` |
| MUS-02 | Listen | Salti 3/3/5/1 intervalli; m3 solo al L3; L4 = solo TT | Scaglioni da 2-3 intervalli, m3 presto, TT per ultimo | P1 | migrazione livelli, i18n, test |
| MUS-03 | Listen/Sing | Nessuna canzone-riferimento | Ancora di 1-2 parole per intervallo e direzione, localizzata, di pubblico dominio | P1 | Decisione PM (regola "no didascalie"), i18n |
| MUS-04 | Listen | Dopo la risposta solo testo, nessun confronto sonoro | Riascolto/confronto senza punteggio, giusto automatico dopo errore | P1 | `usePlayback`, `AnswerButtons`, i18n |
| MUS-05 | Listen | Risposta non salvata, nessuna memoria di confusioni | Matrice di confusione + riproposta ravvicinata + Stats | P1 | Migrazione dati, `adaptive`, MUS-04 |
| MUS-06 | Listen | Padronanza su giornate intere, minimo 2 giorni, soglia per direzione | Finestra ultime N risposte, senza giorni minimi | P1 | MUS-05 (dati per risposta), `levelUpFor` |
| MUS-07 | Listen | Level-down su 3 errori di fila (falsi allarmi) | 5 errori su 8, proporzionati ai pulsanti | P1 | `session.ts`, `useLevelSuggestion` |
| MUS-08 | Listen | Emivita 1 giorno e item × direzione diluiti | Rivalutare emivita/aggregazione con dati | P2 | dati d'uso, MUS-05 |
| MUS-09 | Listen | Sine inudibile in basso, armonici in basso ruvidi, un solo timbro | Regola D15 per intervalli, limite basso armonico, timbro misto | P2 | `question.ts`, `engine.ts`, settings |
| MUS-10 | Listen | Nessun percorso oltre il L4 | Intervalli composti (9ª, 10ª) e livello in contesto | P1 | MUS-02, confine D18, `INTERVALS` |
| MUS-11 | Listen | Semitoni su ogni pulsante spingono al conteggio | Mostrare solo ai primi livelli / disattivabile | P2 | `AnswerButtons`, i18n |
| MUS-12 | Sing | Giudizio per classe di altezza: P8 = P1, direzione non verificata | Verificare direzione/ottava, feedback neutro sulla differenza | P0 | `attempt.ts`, `points.ts`, guida, MUS-13/14 |
| MUS-13 | Sing | Ordine dei livelli discutibile, P8 banale, sblocco discendente in memoria | Riordino M3/P5/P4 prima, sblocco persistente | P1 | MUS-12, migrazione, test pool |
| MUS-14 | Sing | Partenze e bersagli ai bordi del range | Margini dal range / range misurato | P1 | MUS-23, `question.ts` |
| MUS-15 | Sing | Tolleranza costante 25 cent | Tolleranza progressiva per livello | P2 | settings; vibrato **[?]** |
| MUS-16 | Sing | Nessuna tendenza (calante/crescente) per intervallo | Errore con segno salvato e mostrato in Stats | P2 | migrazione stats, Stats |
| MUS-17 | Sing | Commento di `scale.ts` ≠ dati (m7 misolidio, m2 senza scala) | Allineare e documentare | P2 | `scale.ts` |
| MUS-18 | Sing | Nessuna fase di eco fra Listen e Sing | Modalità "ascolta e canta" | P2 | MUS-12, nuova pratica |
| MUS-19 | Tuner | Nessun riferimento sonoro | Nota di riferimento e bordone | P1 | `startHeldNote`, test su dispositivi |
| MUS-20 | Tuner | Soglia = tolleranza del canto (25 cent) | Soglia propria (default ±10 cent) | P2 | settings, `Tuner.tsx` |
| MUS-21 | Tuner/trasv. | A4 fisso a 440 Hz | Diapason 415-466 Hz regolabile | P2 | `midi`, `singing`, `engine`, settings |
| MUS-22 | Tuner/Piano | Nomi solo con diesis (La♯ invece di Si♭) | Preferenza ♯/♭ | P2 | `Locale.noteNames`, i18n |
| MUS-23 | Onboarding | Tessitura misurata scartata | Salvare `{low, high}` e usarla nel Sing | P1 | settings, `rangeForVoices`, MUS-14 |
| MUS-24 | Onboarding | Livello da autovalutazione unica, uguale per ascolto e canto | Prova di collocazione opzionale (ascolto e canto separati) | P1 | `generateQuestion`, `evaluateAttempt` |
| MUS-25 | Onboarding | Solo SATB e tessiture nominali | Range libero, altri tipi di voce | P2 | MUS-23, i18n |
| MUS-26 | Onboarding | Misura con criterio debole, ottave errate possibili | Ampiezza minima e validazione | P2 | `tuner.ts`, test |
| MUS-27 | Piano | Solo il Do centrale è etichettato | Etichette su tutti i Do (C3, C4…) | P2 | `logic/piano.ts`, i18n |
| MUS-28 | Piano | Nessun sostegno | Interruttore sustain | P2 | `engine.ts`, decisione PM |
| MUS-29 | Piano | Composti nominati "+ N ott." | Nomi musicali (nona, decima…) | P2 | `logic/piano.ts`, i18n |
| MUS-30 | Trasversale | Solo ET, scelta non documentata | Documentare; riferimento "puro" opzionale più avanti | P2 | MUS-19, MUS-21 |
