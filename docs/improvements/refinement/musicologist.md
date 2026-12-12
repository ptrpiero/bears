# Refinement del musicologo / pedagogo: epica #165

Ruolo: musicologo / pedagogo dell'ascolto. Riferimenti: `docs/improvements/stories.md`, `docs/improvements/musicologist.md` (audit), `docs/functional/*` (Gradi come metro). Ogni storia di mia competenza è chiusa con valori concreti; dove una scelta dipende da UX o da engineering è formulata come richiesta esplicita (sezione 0.3).

Convenzioni: **[V]** fatto verificato nel codice (file) · **[S]** valore ricavato da simulazione Monte Carlo che ho eseguito per questo documento (script nello scratchpad della sessione; ipotesi: item estratti in modo uniforme, accuratezza costante per intervallo, 10 s a risposta, pesi adattivi ignorati: l'adattività accorcia i tempi) · **[E]** giudizio professionale senza dato empirico: ha comunque un valore di partenza e un modo di tararlo. Non sono stati modificati `src/` né `stories.md`.

## 0. Decisioni trasversali

### 0.1 Tabella unica dei livelli (ascolto e canto)

Gli 8 livelli sono cumulativi: L1-L4 allargano l'insieme (asc), L5-L8 cambiano un asse alla volta. Il livello numerato decide intervalli, direzioni e (canto) giudizio, margine e tolleranza; "Personalizzato" resta libero.

| Liv. | Ascolto: intervalli (cumulativi) | n pulsanti | Ascolto: direzioni | Canto: intervalli (cumulativi) | n | Canto: direzioni | Canto: giudizio | Margine dai bordi | Tolleranza auto |
|---|---|---|---|---|---|---|---|---|---|
| 1 | M3 P5 P8 | 3 | asc | M2 m3 M3 | 3 | asc | classe | 3 st | 35 cent |
| 2 | + m3 P4 | 5 | asc | + P4 P5 P8 | 6 | asc | esatto | 3 st | 30 |
| 3 | + M2 M6 m6 | 8 | asc | + m2 m6 M6 | 9 | asc | esatto | 3 st | 30 |
| 4 | + m2 m7 M7 TT | 12 | asc | + m7 M7 TT | 12 | asc | esatto | 3 st | 25 |
| 5 | (12) | 12 | disc | (12) | 12 | disc | esatto | 2 st | 25 |
| 6 | (12) | 12 | asc + disc | (12) | 12 | asc + disc | esatto | 2 st | 25 |
| 7 | (12) | 12 | asc + disc + armonico | (12) | 12 | asc + disc | esatto | 1 st | 20 |
| 8 | + M9 m10 M10 P12 | 16 | asc + disc + armonico | (12) | 12 | asc + disc | esatto | 0 | 15 |

Personalizzato: ascolto = direzione scelta dall'utente (default nuovo `ascending`), intervalli scelti; canto = direzioni dell'utente, giudizio **esatto**, margine 0, tolleranza 25.

### 0.2 Costanti nuove e modificate (riepilogo per engineering)

| Costante | Valore | Storia |
|---|---|---|
| `LISTEN_MASTERY`: finestra `clamp(4·B, 30, 48)`, quota giuste 0,80, copertura 4 risposte/intervallo, ultime 6 ≥ 4 giuste, per direzione ≥ 6 risposte e ≥ 0,70 | vedi S-29 | S-29 |
| `SING_MASTERY`: finestra `clamp(3·B, 18, 36)` giri, media ≥ 2,0 stelle, copertura 3 giri, ultime 4 con media ≥ 1,5 | vedi S-29 | S-29 |
| Level-down ascolto: `B ≤ 5` ultime 8, al più 1 giusta; `B ≥ 6` ultime 10, al più 2 giuste | S-30 | S-30 |
| `HALF_LIFE_DAYS` (solo Intervalli) | 3 | S-61 |
| `CONFUSION_*`, `ALPHA`, `MAX_BOOST`, `MAX_SHARE`, `SHARE_WINDOW`, `CONFUSION_BETA` | quelli di Gradi (0,3; 3; 0,4; 10; 0,5; riproposta 2-3 e al più 5 round) | S-26/S-27 |
| `SING_JUDGE_FROM_LEVEL` | 2 | S-38 |
| `TUNER_IN_TUNE_CENTS` (ingresso / uscita) | 10 / 13, costante, non impostazione | S-46 |
| `AUDIBLE_MIN_MIDI` (sine → triangle) / `HARMONIC_LOWEST` / `LISTEN_HIGHEST` | 55 (G3) / 55 / 84 (C6) | S-75, S-35 |
| `RANGE_MIN_WIDTH` / `RANGE_MAX_WIDTH` / `RANGE_FLOOR` / `RANGE_CEIL` | 7 / 30 / 38 / 86 semitoni (MIDI) | S-52 |

### 0.3 Richieste esplicite a UX e a engineering

**Engineering**
1. Il log delle risposte (ascolto e canto) deve contenere per ogni voce: intervallo chiesto, intervallo risposto (ascolto), direzione, esito (giusta, o punti 0-3), `level` (numero o assente se Personalizzato) e giorno; capienza minima 200 voci per pratica (come `RECENT_CAP` di Gradi). La padronanza e il level-down leggono solo il tratto corrente (`currentStint`), come in Gradi. Nessuna migrazione (D-F).
2. `Settings`: `tolerance: 'auto' | number` (default `'auto'`; `number` nel campo 10-50 attuale), `accidentals: 'auto' | 'sharp' | 'flat'` (default `'auto'`), `mode` di default `'ascending'`. L'accordatore non ha impostazioni nuove.
3. `evaluateAttempt` guadagna un parametro `judge: 'class' | 'exact'` e la nota di partenza; il default resta `'class'` così Gradi non cambia (D18). La tolleranza efficace per Gradi e per il Personalizzato con `'auto'` è 25 (`TOLERANCE_DEFAULT`).
4. La padronanza del canto e il filtro del pool lavorano sugli intervalli **fattibili** nel range (S-50), non su quelli nominali del livello.
5. `poolKey` (canto) aggiunge `low-high`, il margine effettivo e gli intervalli fattibili; (ascolto) resta `choose|direzioni|intervalli`.

**UX / designer**
1. Controllo della tolleranza nelle Impostazioni: la prima scelta è "Auto" (testo breve), poi i valori 10-50 a passi di 5.
2. Controllo ♯/♭ nelle Impostazioni: tre scelte, "Auto", "♯", "♭".
3. Griglia delle risposte a 16 pulsanti (L8, Personalizzato con composti): 4x4 in verticale; vedi S-02 (landscape) e S-37 (senza etichetta semitoni sopra i 5 pulsanti le celle sono più basse).
4. Accordatore: gesto per suonare la nota di riferimento e stato "bersaglio fisso" (S-45).
5. Prova di collocazione (S-51): nessun feedback giusto/sbagliato durante la prova; schermata finale con il livello assegnato.
6. Selettore di livello: testi del suggerimento in S-33/S-36 qui sotto.

## 1. Sezioni per storia

### S-07 Nomi di nota letti senza i glifi ♯/♭

**Decisione.** Tengo la storia e fisso la forma parlata di tutte le lingue. Il nome parlato è la forma estesa a parole, il numero d'ottava resta scientifico (Do centrale = 4). Per il tedesco si usano i nomi tedeschi veri (Cis, Des, Es, As, B, H): il visibile resta con i glifi.

**Valori definitivi.** `spokenNoteName(midi, language, accidentals)` = `{nome parlato} {ottava}` (es. "C sharp 4", "Do diesis 4", "B 3" in tedesco per Si bemolle).

| Pc | en ♯ | en ♭ | it ♯ | it ♭ | es ♯ | es ♭ | pt ♯ | pt ♭ | fr ♯ | fr ♭ | de ♯ | de ♭ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | C sharp | D flat | Do diesis | Re bemolle | Do sostenido | Re bemol | Dó sustenido | Ré bemol | Do dièse | Ré bémol | Cis | Des |
| 3 | D sharp | E flat | Re diesis | Mi bemolle | Re sostenido | Mi bemol | Ré sustenido | Mi bemol | Ré dièse | Mi bémol | Dis | Es |
| 6 | F sharp | G flat | Fa diesis | Sol bemolle | Fa sostenido | Sol bemol | Fá sustenido | Sol bemol | Fa dièse | Sol bémol | Fis | Ges |
| 8 | G sharp | A flat | Sol diesis | La bemolle | Sol sostenido | La bemol | Sol sustenido | Lá bemol | Sol dièse | La bémol | Gis | As |
| 10 | A sharp | B flat | La diesis | Si bemolle | La sostenido | Si bemol | Lá sustenido | Si bemol | La dièse | Si bémol | Ais | B |

Le note naturali sono lette come il testo visibile (de: C D E F G A H; en: C D E F G A B; it/es/fr: Do Re Mi Fa Sol La Si, fr con "Ré"; pt con Dó Ré Mi Fá Sol Lá Si). Il nome parlato segue la preferenza S-43.

**Criteri di accettazione.**
- Dato `spokenNoteName(61, 'it', 'sharp')`, allora "Do diesis 4"; con `'flat'` "Re bemolle 4"; con `'auto'` "Do diesis 4" (il pc 1 è ♯ in auto).
- Dato `spokenNoteName(70, 'de', 'auto')`, allora "B 4"; `spokenNoteName(70, 'de', 'sharp')`, allora "Ais 4"; `spokenNoteName(71, 'de', *)`, allora "H 4".
- Dato qualunque midi in 21-108, lingua e preferenza, allora il risultato non contiene ♯, ♭, "#" né "b" come glifo e finisce con l'ottava.
- Dato Accordatore, Piano, striscia del canto, estensione dell'onboarding, allora annunci e `aria-label` usano il nome parlato e il testo visibile no.
- `translations.test.ts` verifica che i 5 pc alterati esistano nelle due varianti in ogni lingua.

### S-26 Salvare la risposta data e la matrice delle confusioni

**Decisione.** Tengo. Riuso la logica di `src/functional/logic/adaptive.ts` con chiave per direzione, perché il pulsante premuto non porta direzione ma la domanda sì.

**Valori definitivi.**
- Cosa conta come errore da ricordare: ogni risposta sbagliata in ascolto (chiesto `x`, scelto `y`, direzione `d`). Si salva nel log (S-29, richiesta 1) e nella memoria confusioni.
- Chiave della coppia: `choose:{d}:{a}:{b}` con `a` prima di `b` nell'ordine di `INTERVAL_IDS` (simmetrica). Valore `c ∈ [0, 1]`. Il canto non scrive confusioni.
- Aggiornamento: errore `x → y` ⇒ `c = (1 − 0,3)·c + 0,3` (ALPHA 0,3); una risposta giusta a `x` moltiplica per 0,7 ogni coppia che contiene `x` nella stessa direzione; sotto 0,02 la coppia si elimina (`CONFUSION_FLOOR`).
- Decadimento: `0,5^(giorni/3)` (emivita 3 giorni, S-61) per punteggi e confusioni.
- Peso di un item `(x, d)` = `min(MAX_BOOST = 3, (1 + 2·e) · (1 + 0,5 · max c))`, con `max c` la coppia più forte di `x` nella direzione `d`.
- Guard: chiavi con id non validi, `a` non prima di `b`, valori fuori [0, 1] o direzioni non valide si scartano una a una (`sanitizeAdaptive`); un campo non oggetto vale "assente".
- Il reset delle statistiche azzera log, punteggi e confusioni.

**Criteri di accettazione.**
- Dato un errore `P4 → TT` in ascendente, quando si registra, allora la coppia `choose:ascending:P4:TT` vale 0,3 e il punteggio di `P4` sale di 0,3·(1 − e).
- Dato lo stesso errore due volte di seguito, allora la coppia vale 0,51.
- Dato un errore `TT → P4` (ordine invertito), allora si aggiorna la stessa chiave.
- Dato un giorno intero senza esercizio, allora ogni coppia vale `c·0,5^(1/3)`, cioè 0,79·c.
- Dato un archivio con chiave `choose:up:M3:P5`, allora viene scartata senza errore.
- Dato il reset, allora log, punteggi e confusioni sono vuoti.

### S-27 Riproposta ravvicinata delle coppie confuse

**Decisione.** Tengo con i parametri di Gradi (`scheduleConfusion`, `dueDegrees`, `afterQuestion`), adattati a item `(intervallo, direzione)`.

**Valori definitivi.**
- Dopo un errore `x → y` nella direzione `d`: `y` (l'intervallo scelto) torna dopo 2 o 3 round (a sorte), poi `x` (il chiesto) entro il quinto round dall'errore (`CONFUSION_FIRST = {2, 3}`, `CONFUSION_LAST = 5`). L'elemento forzato è l'item `(y, d)`, poi `(x, d)`.
- Si forza solo se l'item è nel pool corrente e la direzione `d` è tra quelle del pool; altrimenti la voce si ignora e non blocca l'altra.
- Limiti: mai oltre `MAX_REPEATS = 2` volte di fila; mai oltre `max(1/n, 0,4)` delle ultime `SHARE_WINDOW = 10` domande, con `n` = numero di item del pool (intervalli per direzioni).
- Una voce si consuma quando la domanda la chiede (risposta o salto); una domanda fatta prima della scadenza non la consuma; voci scadute da più di 5 round si scartano.
- La coda è in memoria; si azzera al cambio di `poolKey` o di livello. L'insieme di intervalli non cambia mai: cambiano solo le frequenze.

**Criteri di accettazione.**
- Dato un errore al round r, quando si generano i round successivi con `seededRng`, allora `y` compare tra r+2 e r+3 e `x` entro r+5, salvo i limiti sopra.
- Dato lo stesso item chiesto due volte di fila, allora non si forza una terza.
- Dato un cambio di livello a metà, allora la coda è vuota.
- Dato un errore in L6 (asc + disc) con `d = discendente`, allora gli item forzati sono discendenti.

### S-29 Padronanza su finestra di risposte, senza minimo di giorni

**Decisione.** Modifico: la finestra per intervallo "6/8" di Gradi non regge con 12-16 intervalli. [S] Con 12 intervalli e accuratezza 88% il tempo mediano per l'offerta sarebbe 171-177 risposte (28-30 minuti), e con accuratezza 80% oltre 400 (mai nella pratica); Gradi ha 7 gradi al massimo. Adotto una regola a **finestra aggregata con soglie per intervallo**, che mantiene "ultime N risposte per intervallo" (N = 6) senza giorni minimi.

**Valori definitivi (ascolto).** Sia B il numero di intervalli del livello, D le direzioni del pool, `stint` il tratto corrente al livello.
- Finestra aggregata `W = clamp(4·B, 30, 48)`: L1 30, L2 30, L3 32, L4-L7 48.
- Il tratto ha almeno W risposte e la quota di giuste nelle ultime W è ≥ 0,80.
- Per ogni intervallo del livello: almeno 4 risposte nel tratto e almeno 4 giuste tra le sue ultime 6.
- Se D ≥ 2: per ogni direzione, nelle ultime W, almeno 6 risposte e quota di giuste ≥ 0,70.
- Nessun minimo di giorni. Solo il tratto corrente (le risposte registrate allo stesso livello, in coda al log); Personalizzato e L8 non offrono nulla. "Resta qui" nasconde l'offerta fino al ricaricamento; l'offerta compare solo a round concluso; il livello inferiore ha la precedenza.
- [S] Tempo mediano all'offerta (accuratezza 88% / 80%, 10 s a risposta): L1 30 / 32 risposte (5 min); L2 36 / 45 (6-8 min); L3 69 / 94 (11-16 min); L4 107 / 159 (18-27 min); L6 116 / 168; L7 107 / 174. Falsi allarmi con accuratezza 62-70%: L4-L7 ≤ 6% nelle prime 150 risposte; L1-L2 fino al 60-80% con 70% (finestra piccola: l'offerta è gentile e rifiutabile).

**Valori definitivi (canto).** B = intervalli fattibili del livello (S-50).
- Finestra `Ws = clamp(3·B, 18, 36)` giri: L1 18, L2 18, L3 27, L4-L8 36.
- Media dei punti ≥ 2,0 (2/3 di 3 stelle) nelle ultime Ws giri del tratto.
- Per ogni intervallo: almeno 3 giri nel tratto e media ≥ 1,5 negli ultimi 4.
- Se D ≥ 2: per ogni direzione, nelle ultime Ws, almeno 4 giri e media ≥ 1,5.
- Nessun minimo di giorni. Nessuna simulazione disponibile per il canto [E]: tararla con i tester (vedi sotto).

**Come tarare.** Dopo 4 settimane di tester, per ogni livello: tempo mediano dall'inizio del tratto all'offerta (obiettivo 5-8 min a L1-L2, 15-20 min a L4+ in ascolto) e quota di offerte rifiutate con "Resta qui" (obiettivo < 30%). Se più alta, alzare 0,80 a 0,85; se il tempo è doppio, scendere a 0,75.

**Criteri di accettazione.**
- Dato L4 con 12 intervalli, quando il tratto ha 48 risposte con 40 giuste (≥ 0,80) e ogni intervallo ha ≥ 4 risposte e ≥ 4 giuste tra le ultime 6, allora `levelUpFor` restituisce 5.
- Dato lo stesso tratto con un intervallo a 3 giuste su 6, allora restituisce `null`.
- Dato L6 con la direzione discendente a quota 0,60, allora restituisce `null`.
- Dato un tratto di 47 risposte a L4, allora restituisce `null` (meno di W).
- Dato un cambio di livello, allora le risposte del livello precedente non contano (tratto da zero).
- Dato un'ultima risposta a una data diversa, allora l'esito non cambia (nessun giorno minimo).
- Dato il canto a L2 con B = 6, Ws = 18, media 2,0 su 18 giri e ogni intervallo con ≥ 3 giri e media ≥ 1,5 negli ultimi 4, allora offre L3.

### S-30 Offerta del livello inferiore su finestra

**Decisione.** Modifico il "5 su 8": [S] con 5 su 8 sbagliate il falso allarme è 15% con accuratezza 70% e 46% con 60% in 40 risposte, troppo per un'offerta che dovrebbe comparire solo se "sbaglio davvero molto". Uso due bande in funzione dei pulsanti.

**Valori definitivi.**
- B ≤ 5 (L2): ultime **8** risposte del tratto, al più **1** giusta (7 errori su 8).
- B ≥ 6 (L3-L8): ultime **10** risposte del tratto, al più **2** giuste (8 errori su 10).
- Formula: `W = B ≤ 5 ? 8 : 10`, `maxRight = floor(0,2·W)` (la quota giusta è sotto il tetto del 20%, che è il caso a caso del livello con 5 pulsanti; sopra i 5 pulsanti il caso è più basso, quindi la quota resta e la finestra cresce).
- Serve un tratto di almeno W risposte; L1 e Personalizzato: mai. Il livello inferiore è il precedente. Ha la precedenza sull'offerta superiore. Testo gentile e rifiutabile (invariato).
- [S] In 40 risposte: accuratezza 85% → 0% (7/8) e 0% (8/10); 70% → 3% e 2%; 60% → 13% e 15%; 50% → 36% e 42%; 40% → 71% e 77%; 25% → 98% e 99%. L'offerta compare all'incirca a 20-24 risposte.
- Cambio di semantica: sparisce `ERROR_THRESHOLD` e `ErrorStreak`; si legge dal log.

**Come tarare.** Se meno del 5% delle sessioni con accuratezza < 45% ricevono l'offerta, alzare `maxRight` a 2 su 8 e 3 su 10.

**Criteri di accettazione.**
- Dato L3 (8 pulsanti), quando le ultime 10 risposte del tratto hanno 2 giuste, allora offre L2; con 3 giuste no.
- Dato L2 (5 pulsanti), quando le ultime 8 hanno 1 giusta, allora offre L1; con 2 giuste no.
- Dato 3 errori di fila su 12 pulsanti, allora nessuna offerta.
- Dato L1, allora mai.
- Dato un'offerta superiore pronta e una inferiore valida, allora compare solo l'inferiore.
- Dato un tratto di 9 risposte a L3, allora nessuna offerta.

### S-32 Tendenza d'intonazione per intervallo nelle statistiche

**Decisione.** Tengo, ridotta: mostro solo la media con segno, non la "stabilità" (la dispersione non è azionabile e raddoppia il testo).

**Valori definitivi.**
- Si salva l'errore con segno in cent, piegato sull'ottava (`errorCents` di `AttemptResult`, positivo = acuto), per ogni tentativo valutato con nota **e** `|errore| ≤ 100`; oltre i 100 cent è un'altra nota e non è tendenza. Anche con classe giusta e ottava sbagliata (S-38) l'errore piegato conta.
- Per intervallo (tutte le direzioni insieme): ultimi 20 valori; si mostra solo con almeno 8 valori e `|media| ≥ 10 cent`.
- Etichette: media ≤ −10: "Tendi a calare"; media ≥ +10: "Tendi a crescere"; il valore in cent con segno ("−14 cent", formattato da `formatSignedCents`). Altrimenti niente riga. Nessun `success`/`danger` (la tinta è neutra `muted`).
- Soglia 10 cent: è la zona "in intonazione" dell'accordatore (S-46); sotto è rumore del rilevatore (YIN ±3-5 cent) più il vibrato.
- Stringhe (6 lingue), chiavi `stats.trend.flat` e `stats.trend.sharp`: en "You tend to go flat" / "You tend to go sharp"; it "Tendi a calare" / "Tendi a crescere"; es "Tiendes a desafinar hacia abajo" / "Tiendes a desafinar hacia arriba"; pt "Você tende a ficar abaixo" / "Você tende a ficar acima"; fr "Tu as tendance à chanter bas" / "Tu as tendance à chanter haut"; de "Du singst eher zu tief" / "Du singst eher zu hoch".

**Criteri di accettazione.**
- Dato un intervallo con 8 tentativi a media −14, allora la scheda mostra "Tendi a calare" e "−14 cent".
- Dato 7 tentativi, o media +9, allora nessuna riga.
- Dato un tentativo a 150 cent, allora non entra nella media.
- Dato il reset, allora i valori spariscono.
- La riga non usa `success`, `danger` né `secondary`.

### S-33 Otto livelli cumulativi di ascolto

**Decisione.** Confermo l'ipotesi di #156 per L1-L4 e la correggo per L5-L8, perché lasciava 12 intervalli senza dire direzioni: i primi quattro allargano l'insieme (3, 5, 8, 12 pulsanti: incrementi 2, 3, 4), gli altri cambiano un asse alla volta. Motivo pedagogico: M3/P5/P8 sono gli intervalli dell'accordo di tonica, i più riconoscibili; m3 entra subito accanto a M3 (la coppia maggiore/minore è la distinzione fondativa) e P4 con P5 (complementari); i sesti e M2 al L3; i quattro "scomodi" (m2, m7, M7, TT) per ultimi, a coppie di complementari (m2/M7) e con il tritono quando P4 e P5 sono già solidi. L'asse diventa: discendente (L5), discendente e ascendente (L6), armonico (L7), composti (L8). L'armonico entra mischiato (L7) e non solo, perché è il caso più comune nella musica reale e il pool misto copre già le due presentazioni.

**Valori definitivi.** Tabella 0.1 per l'ascolto. Suggerimento del selettore (testi brevi, 6 lingue):
- L1: "M3 P5 P8"; L2: "+ m3 P4"; L3: "+ M2 M6 m6"; L4: "+ m2 m7 M7 TT" (abbreviazioni della lingua: `interval.X.short`).
- L5: `mode.descending`; L6: `level.hint.updown` = en "Up and down", it "Su e giù", es "Sube y baja", pt "Sobe e desce", fr "Haut et bas", de "Auf und ab"; L7: "+ " + `mode.harmonic` (en "+ Harmonic", it "+ Armonico", es "+ Armónico", pt "+ Harmônico", fr "+ Harmonique", de "+ Harmonisch"); L8: "+ M9 m10 M10 P12" (abbreviazioni della lingua).
- `LEVEL_NUMBERS = [1..8]`; un livello salvato fuori scala si porta al più alto esistente; `levelsForExperience`: "Non ancora" 1, "Alcuni" 2, "La maggior parte" 3 (L4 resta alla padronanza, come oggi).
- `levelUpFor(8)` restituisce `null`.

**Criteri di accettazione.**
- Dato ogni livello 1-8, allora `intervalsForLevel(n)` è esattamente la riga della tabella 0.1 (L1 3, L2 5, L3 8, L4-L7 12, L8 16) e ogni livello contiene il precedente.
- Dato un livello salvato 9, allora diventa 8; 0 o `'x'` → default.
- Dato L4 completato, allora l'offerta propone 5; dato L8, nessuna.
- Dato Start, allora il selettore mostra 8 livelli più "Personalizzato", con i suggerimenti sopra, senza troncature a 320 px in ogni lingua.
- Incertezza [E]: la sequenza non è validata con utenti. Taratura con i tester: se a L3 gli errori su M6 e m6 sono più della metà di quelli del livello, spostare m6 a L4 (L3 a 7 pulsanti, L4 a 12).

### S-34 La direzione la decide il livello (ascolto)

**Decisione.** Tengo. La tabella 0.1 fissa le direzioni. Il default di `settings.mode` diventa `'ascending'` (per il Personalizzato), così nessun nuovo utente incontra tre presentazioni insieme.

**Valori definitivi.** L1-L4: `['ascending']`; L5: `['descending']`; L6: `['ascending', 'descending']`; L7-L8: `['ascending', 'descending', 'harmonic']` (in `mixed`). Il chip direzione è nascosto per i livelli numerati e visibile in Personalizzato.

**Criteri di accettazione.**
- Dato un utente nuovo, allora livello 1, direzioni solo ascendenti, `mode` default `'ascending'`.
- Dato ogni livello numerato, allora `questionDirections` coincide con la tabella.
- Dato un cambio di livello, allora `poolKey` cambia e la padronanza segue il nuovo pool.
- Dato Personalizzato, allora vale la direzione scelta.

### S-35 Intervalli composti nel livello 8

**Decisione.** Modifico l'elenco: **M9, m10, M10, P12** (14, 15, 16, 19 semitoni). Tengo le decime (staple del repertorio corale: terze parallele basso-soprano), M9 (ritardi e accordi di nona), aggiungo P12 (quinta + ottava, la consonanza più aperta, terzo armonico) e scarto m9: è m2 + ottava, raro come salto o intervallo isolato, e si riconosce per l'asprezza della m2. Sono 4 pulsanti: L8 ha 16 (griglia 4x4). Solo ascolto: i composti sono fuori portata per la voce (come P1 è solo canto).

**Valori definitivi.**
- `IntervalId` nuovi: `M9` (14), `m10` (15), `M10` (16), `P12` (19). `COMPOUND_IDS = [M9, m10, M10, P12]`; `CHOOSE_INTERVAL_IDS` li include; il canto li esclude (`SING_INTERVAL_IDS`; guard del canto e `isValidKey` di `adaptive.ts` aggiornati).
- Registro (ascolto): `LISTEN_HIGHEST = 84` (C6, già il massimo di P8 da 72). Ascendente: partenza in `[48, min(72, 84 − n)]`; discendente: `[max(48, 45 + n), 72]`; armonico: nota bassa in `[55, min(72, 84 − n)]`. P12 ascendente parte quindi in 48-65.
- Nomi e abbreviazioni (answers):

| Id | en nome / breve | it | es | pt | fr | de |
|---|---|---|---|---|---|---|
| M9 | Major ninth / M9 | Nona maggiore / 9ª magg | Novena mayor / 9.ª M | Nona maior / 9ª M | Neuvième majeure / 9e maj | Große None / g9 |
| m10 | Minor tenth / m10 | Decima minore / 10ª min | Décima menor / 10.ª m | Décima menor / 10ª m | Dixième mineure / 10e min | Kleine Dezime / k10 |
| M10 | Major tenth / M10 | Decima maggiore / 10ª magg | Décima mayor / 10.ª M | Décima maior / 10ª M | Dixième majeure / 10e maj | Große Dezime / g10 |
| P12 | Perfect twelfth / P12 | Dodicesima giusta / 12ª giusta | Duodécima justa / 12.ª J | Décima segunda justa / 12ª J | Douzième juste / 12e juste | Reine Duodezime / r12 |

- In L8 la mastery non si offre (ultimo livello). Statistiche, punteggi adattivi e `sanitizeScores` coprono i nuovi id in ascolto.

**Criteri di accettazione.**
- Dato L8, allora le risposte sono 16, i composti compaiono in tutte e tre le presentazioni e ogni nota resta in `[45, 84]`.
- Dato P12 ascendente, allora la partenza non supera 65; M9 discendente non scende sotto 59.
- Dato un id composto in `singCustomIntervals`, allora viene scartato da `sanitizeSettings`.
- Dato qualunque lingua, allora esistono `interval.{M9,m10,M10,P12}.{name,short}` (`translations.test.ts`).

### S-36 Il selettore di livello mostra gli intervalli

**Decisione.** Tengo con i testi di S-33: nelle righe L1-L4 e L8 si mostrano gli intervalli **aggiunti** (sempre al massimo 4, entro il limite di 6), in L5-L7 la parola dell'asse; il conteggio non serve mai.

**Valori definitivi (canto).** L1 "M2 m3 M3"; L2 "+ P4 P5 P8"; L3 "+ m2 m6 M6"; L4 "+ m7 M7 TT"; L5 `mode.descending`; L6 `level.hint.updown`; L7 e L8 senza suggerimento (cambiano tessitura e precisione, non intervalli: nessuna nuova stringa didattica).

**Criteri di accettazione.**
- Dato il foglio dei livelli di ascolto, allora le righe mostrano i testi di S-33.
- Dato 320 px in tutte le lingue, allora nessuna etichetta è troncata (`languages.spec`).

### S-37 Etichetta dei semitoni solo ai primi livelli

**Decisione.** **Tengo**, con regola sul numero di pulsanti. Il conteggio dei semitoni è una stampella (si risponde contando) e tipicamente un principiante vi si appoggia; con 8 o più pulsanti non è più un aiuto ma rumore, e libera spazio per la griglia a 12-16 pulsanti.

**Valori definitivi.** Etichetta "N semitoni" visibile solo con al più 5 pulsanti: L1, L2 e Personalizzato con ≤ 5 intervalli; nascosta da L3 in su (8 pulsanti) e nel Personalizzato con ≥ 6. Il nome accessibile contiene i semitoni solo quando sono visibili.

**Criteri di accettazione.**
- Dato L1 o L2, allora i pulsanti mostrano i semitoni.
- Dato L3-L8, allora non li mostrano e il nome accessibile non li contiene.
- Dato Personalizzato con 5 intervalli, allora li mostra; con 6, no.
- Taratura [E]: se in test con 5 utenti di L3 almeno 3 chiedono dove sono, valutare di mostrarli fino a L3.

### S-38 Il canto verifica direzione e ottava dal livello di soglia

**Decisione.** **Soglia: livello 2.** Motivo: finché gli intervalli sono ≤ 4 semitoni (L1: M2, m3, M3) la nota della stessa classe più vicina è quella giusta, quindi il giudizio per classe equivale a quello esatto per la quasi totalità degli utenti; da P5 (7 semitoni, L2) la classe più vicina è il complemento sotto (la quinta ascendente si "supera" con la quarta discendente), e il giudizio per classe premia sistematicamente la direzione sbagliata. Il Personalizzato è sempre esatto. P1 esce dai livelli numerati (resta nel Personalizzato; la verifica del microfono la fa la misura dell'estensione).

**Modifico la tolleranza ±1 ottava.** Accettare come centro la nota di classe giusta a ±1 ottava riaprirebbe i due buchi che D-A chiude: la direzione sbagliata è per costruzione la stessa classe a −1 ottava (la quinta ascendente cantata come quarta discendente = bersaglio − 12) e P8 si supererebbe cantando la partenza (bersaglio − 12). Non c'è una regola di giudizio che accetti l'ottava senza accettare i due errori. Per la raggiungibilità: il bersaglio è sempre dentro il range effettivo (voci o misurato, con margine, S-49/S-50), quindi è raggiungibile per costruzione. Quindi la classe giusta a ±1 ottava è un esito **vicino** (`close`), non un centro, con messaggio neutro.

**Valori definitivi (algoritmo di `evaluateAttempt`, `judge: 'exact'`).**
- Nota cantata `s` (mediana dell'ultima nota stabile, come oggi), bersaglio esatto `T = start ± n` (segno dalla direzione), partenza `S0`, tolleranza `tol`.
- `diff = (s − T)·100`, `e = foldCents(diff)` (in (−600, 600]), `k = round((diff − e) / 1200)`.
- `k = 0`: `grade = gradeForError(e, tol)` (centro / vicino fino a `2·tol` / fuori, come oggi).
- `|k| = 1` e `|e| ≤ tol`: `grade = 'close'`, `placement = otherDirection` se `sign(s − S0)` e `sign(T − S0)` sono diversi da zero e opposti, altrimenti `octaveAbove` (k > 0) o `octaveBelow` (k < 0).
- ogni altro caso (`|e| > tol`, o `|k| ≥ 2`): `grade = 'miss'`, nessun messaggio di posizione.
- `AttemptResult.errorCents = e` (l'errore di intonazione piegato: serve il calibro e S-32), più `octaveOffset = k` e `placement`.
- Punti: invariati (`afterAttempt` con `hit = grade === 'hit'`; un `close` per ottava o direzione conta come tentativo non riuscito, come ogni `close`). `judge: 'class'` al L1 resta com'è oggi.
- P8: bersaglio `S0 ± 12`; cantare la partenza dà `k = ∓1`, quindi `close` con `octaveBelow` (ascendente) o `octaveAbove` (discendente). P1: bersaglio `S0`; cantare un'ottava sopra dà `close` con `octaveAbove`.
- Guida live: nei livelli con giudizio esatto la posizione usa la differenza non piegata (`guidePosition` con `fold = false`), limitata a ±`GUIDE_RANGE_CENTS`: la nota di un'altra ottava sta al bordo. Con giudizio per classe resta piegata. `HoldRing` e `noteProgress` restano neutri.
- Messaggi (chiavi `sing.octaveBelow`, `sing.octaveAbove`, `sing.otherDirection`; tono neutro, mai `danger`, in `role="status"` accanto al titolo):

| Chiave | en | it | es | pt | fr | de |
|---|---|---|---|---|---|---|
| octaveBelow | Right note, an octave lower. | Nota giusta, un'ottava sotto. | Nota correcta, una octava más grave. | Nota certa, uma oitava abaixo. | Bonne note, une octave plus bas. | Richtiger Ton, eine Oktave tiefer. |
| octaveAbove | Right note, an octave higher. | Nota giusta, un'ottava sopra. | Nota correcta, una octava más aguda. | Nota certa, uma oitava acima. | Bonne note, une octave plus haut. | Richtiger Ton, eine Oktave höher. |
| otherDirection | Right note, in the other direction. | Nota giusta, nella direzione opposta. | Nota correcta, en la otra dirección. | Nota certa, na direção oposta. | Bonne note, dans l'autre sens. | Richtiger Ton, in die andere Richtung. |

- Interazione con S-40 ("Hai cantato un intervallo"): quando `placement ≠ ok` si mostra solo il messaggio qui sopra (la riga di S-40 non compare, per non dare due righe sul risultato).
- Gradi: usa `judge: 'class'` e non cambia (D18).

**Incertezza e taratura.** [E] Non so come reagiscano utenti non allenati che cantano abitualmente in un'altra ottava. Indicatore: quota di giri chiusi a 0 stelle dopo un messaggio di ottava/direzione. Se supera il 10% al L2, aggiungere l'uscita seguente senza toccare il resto: dopo due tentativi consecutivi nello stesso giro con lo stesso `k = ±1` e `|e| ≤ tol`, il secondo conta come centro con 1 punto (`helped`).

**Criteri di accettazione.**
- Dato L1, quando si canta la classe giusta in qualsiasi ottava, allora il centro vale come oggi.
- Dato L2+, bersaglio P5 ascendente da C4 (G4), quando si canta G3 (−12), allora `grade = 'close'`, `placement = otherDirection`, `errorCents` ≈ 0, nessun centro e nessun `danger`.
- Dato P8 ascendente da C4, quando si canta C4, allora `close`, `octaveBelow`; quando si canta C5 ±10 cent, allora centro.
- Dato lo stesso bersaglio a G4 +40 cent con `tol = 30`, allora `close` per intonazione (grado come oggi); G4 +70, `miss`.
- Dato Personalizzato con P1, quando si canta un'ottava sopra, allora `close`, `octaveAbove`.
- Dato `|k| = 2`, allora `miss` senza messaggio di posizione.
- Dato Gradi Sing, allora i test esistenti non cambiano.
- Dato `guidePosition` a L2+, allora una nota a +1 ottava dà posizione 1 (bordo); a L1 dà quella piegata.

### S-39 Otto livelli di canto con la stessa struttura

**Decisione.** Tengo la struttura di #156 con tre correzioni: P8 passa dal L4 al L2 (è l'intervallo più facile da cantare esattamente e, con la verifica dell'ottava, è finalmente un intervallo vero; resta fuori solo dove il range non lo consente), P1 esce dai livelli numerati, L7-L8 sono livelli di tessitura e precisione. Gli incrementi sono 3, 3, 3, 3.

**Valori definitivi.** Tabella 0.1 (colonne canto). Dettagli:
- L1-L4 solo ascendenti; L5 discendenti; L6-L8 entrambe. Lo sblocco del discendente a runtime sparisce (`DESCENDING_UNLOCK_RUN`, `singDirections`, `descendingUnlocked`).
- L7 e L8 mantengono i 12 intervalli: cambia l'uso della voce (margine 1 e 0 semitoni dai bordi, S-50) e la precisione (tolleranza 20 e 15, S-41).
- Ascolto e canto restano progressioni separate (`level`, `singLevel`).
- `levelsForExperience`: `singLevel = min(level, 2)` (l'autovalutazione riguarda il riconoscimento, non il canto).
- Un livello salvato fuori scala si porta al più alto sotto di esso.
- Livello di canto 8: nessuna offerta superiore.

**Criteri di accettazione.**
- Dato ogni livello di canto, allora `intervalsForSingLevel` e le direzioni coincidono con la tabella 0.1.
- Dato L2-L8, allora il giudizio è `exact`; L1 `class`; nessun livello numerato contiene P1 né composti.
- Dato un range misurato troppo stretto per P8, allora P8 non è chiesto e la padronanza non lo richiede (S-29).
- Dato L5, allora tutte le domande sono discendenti.

### S-41 Tolleranza di canto progressiva

**Decisione.** Tengo. La tolleranza di default segue il livello di canto; la scelta manuale resta e vince.

**Valori definitivi.** `tolerance: 'auto' | number`. Con `'auto'`: L1 35, L2 30, L3 30, L4 25, L5 25, L6 25, L7 20, L8 15 cent; Personalizzato e Gradi 25. Con un numero (10-50) vale quel numero ovunque. Il calibro (`gaugePosition`, `GAUGE_TOLERANCES`) e il `close` (2·tol) usano la tolleranza efficace. `SPLIT_CENTS = 70` resta: la nota continua finché la voce sta entro 70 cent dalla mediana, quindi un vibrato fino a ±60 cent non spezza la nota e la mediana cade a meno di 8 cent dal centro; oltre ±80 cent si spezza (vibrato lirico estremo: fuori dall'obiettivo amatoriale, da documentare nell'header di `attempt.ts`).

**Criteri di accettazione.**
- Dato `'auto'` e `singLevel = 7`, allora la tolleranza efficace è 20; con `singLevel = 'custom'`, 25.
- Dato `tolerance = 40`, allora vale 40 a ogni livello.
- Dato un campione sinusoidale a 5,5 Hz, ±60 cent attorno a un bersaglio, 2 s, allora `segmentNotes` dà una sola nota con mediana entro 8 cent dal centro; con ±80 cent più di una.
- Dato Gradi Sing con `'auto'`, allora 25.
- Dato `sanitizeSettings` con `tolerance: 'auto'`, allora lo conserva; con 5 o 'x', torna al default `'auto'`.

### S-42 Scale di passaggio coerenti con i dati

**Decisione.** Tengo e fisso una sola regola: **scala maggiore sulla nota più bassa, con il grado di arrivo abbassato di un semitono per gli intervalli minori e alzato per il tritono**. Così gli intervalli minori e maggiori della stessa classe (M3/m3, M6/m6, M7/m7) hanno le stesse note di passaggio e cambia solo l'ultima: la coppia minima da imparare. Dato modificato: solo m6 (diventa `[0,2,4,5,7,8]`, prima minore naturale); m7 resta misolidio (il commento sbagliato si corregge). Per m2, e per M2 e P1 che hanno lo stesso problema, non esiste nota di passaggio: la scala sarebbe la nota di partenza e quella di arrivo, cioè già l'aiuto "Confronta"; l'aiuto "scala" non si offre.

**Valori definitivi.**

| Intervallo | Gradi (semitoni dalla nota bassa) |
|---|---|
| P1, m2, M2 | nessun aiuto (`passingScale` → `null`) |
| m3 | 0 2 3 |
| M3 | 0 2 4 |
| P4 | 0 2 4 5 |
| TT | 0 2 4 6 |
| P5 | 0 2 4 5 7 |
| m6 | 0 2 4 5 7 8 |
| M6 | 0 2 4 5 7 9 |
| m7 | 0 2 4 5 7 9 10 |
| M7 | 0 2 4 5 7 9 11 |
| P8 | 0 2 4 5 7 9 11 12 |

Per i discendenti la scala va dall'alto verso il basso (come oggi).

**Criteri di accettazione.**
- Dato ogni intervallo della tabella, allora `passingScale` restituisce i gradi indicati (ascendente) e il loro rovescio (discendente).
- Dato P1, m2 o M2, allora il pulsante "scala" non compare; "Nota bersaglio" resta.
- Dato il commento di `scale.ts`, allora descrive la regola e coincide con i dati.

### S-43 Preferenza ♯ / ♭ per i nomi delle note

**Decisione.** Tengo e aggiungo una terza scelta: `'auto' | 'sharp' | 'flat'`, **default `'auto'`** per ogni lingua. In `auto` i pc 3, 8 e 10 sono bemolli e i pc 1 e 6 diesis ("C♯, E♭, F♯, A♭, B♭"): sono i nomi più usati nel repertorio e nelle tonalità comuni; "La♯" e "Re♯" non sono quasi mai il nome di una nota nel solfeggio. `sharp` mantiene il comportamento attuale. Tutte le sei lingue.

**Valori definitivi.** Ogni `Locale` aggiunge `noteNamesFlat` (12 voci; i naturali coincidono con `noteNames`). Visibile con ♭:
- en: C D♭ D E♭ E F G♭ G A♭ A B♭ B.
- it, es, fr: Do Re♭ Re Mi♭ Mi Fa Sol♭ Sol La♭ La Si♭ Si (fr: Ré, Ré♭).
- pt: Dó Ré♭ Ré Mi♭ Mi Fá Sol♭ Sol Lá♭ Lá Si♭ Si.
- de: C D♭ D E♭ E F G♭ G A♭ A **B** H (il pc 10 bemolle è "B", il pc 11 resta "H"; il tedesco non scrive mai "B♭").
In `auto`: pc 1 e 6 dal `noteNames` (♯), pc 3, 8, 10 da `noteNamesFlat`. Il nome parlato segue la stessa scelta (S-07). Le note dei bersagli del canto e dell'accordatore, il Piano e l'estensione dell'onboarding usano `noteName(midi, language, accidentals)`.

**Criteri di accettazione.**
- Dato `accidentals = 'auto'`, lingua en, midi 70, allora "B♭4"; midi 61, "C♯4"; midi 66, "F♯4"; midi 63, "E♭4"; midi 68, "A♭4".
- Dato `'sharp'`, midi 70 → "A♯4"; `'flat'`, midi 61 → "D♭4".
- Dato de con `'flat'`, midi 70 → "B4" e midi 71 → "H4"; con `'sharp'`, midi 70 → "A♯4".
- Dato `sanitizeSettings` con valore sconosciuto, allora `'auto'`.
- Dato Impostazioni, allora c'è un controllo a tre scelte; il testo visibile cambia in Accordatore, Piano, onboarding e canto.

### S-45 Nota di riferimento e bordone nell'Accordatore

**Decisione.** Tengo la **nota di riferimento**; **scarto il bordone** continuo. Motivo: il microfono è aperto e il rilevatore (YIN) si aggancia alla nota emessa dall'altoparlante, soprattutto se vicina alla voce; mutare il microfono durante il bordone ne annulla lo scopo (cantare contro un riferimento), e non c'è modo affidabile in Web Audio di sapere se l'utente usa cuffie. Con una nota breve e il microfono ignorato mentre suona, il problema non esiste e l'esercizio (ascolta, poi canta) funziona.

**Valori definitivi.**
- Riferimento: timbro `triangle` (sostiene, porta sugli altoparlanti dei telefoni, non decade come il piano), volume dell'utente, durata 2,0 s (`TUNER_REFERENCE_S`), nota = nota più vicina della lettura corrente o, se la voce non c'è, l'ultima nota letta negli ultimi `TUNER_HOLD_MS`; senza nessuna nota, il controllo è disabilitato. Si suona con `startHeldNote`, rilasciata dopo 2,0 s; un nuovo tocco riavvia; Stop, uscita dalla pagina, sfondo e cambio di pagina la fermano (S-17).
- Durante la nota e per 300 ms dopo (`TUNER_REFERENCE_QUIET_MS`, come `QUIET_AFTER_START_MS`) i fotogrammi del microfono sono ignorati e la lettura mostra la nota bersaglio senza traccia.
- Bersaglio fisso: la nota suonata diventa il bersaglio; il calibro mostra l'errore **rispetto al bersaglio, piegato sull'ottava** (chi canta un'ottava sotto non ha un errore enorme), con la corsia limitata a ±`TUNER_RANGE_CENTS` e il numero reale. Il bersaglio torna alla nota più vicina quando una nota stabile (`HOLD_MS` = 800 ms) cade a 300 cent o più dal bersaglio (piegata), o allo Stop.
- Nessun punteggio, nessun `success`/`danger` (le tinte "in intonazione" restano quelle di oggi: invariate).
- Verifica manuale: iPhone e Android, altoparlante e cuffie; criterio: con il riferimento sonoro la lettura non si aggancia alla nota emessa e dopo 300 ms riparte dalla voce.

**Criteri di accettazione.**
- Dato un tocco sulla nota letta, allora suona `triangle` per 2,0 s (`engine.startHeldNote` chiamata con `triangle`) e la lettura mostra il bersaglio.
- Dato un fotogramma del `mic` finto con la stessa nota durante il riferimento, allora la lettura non si aggiorna; 300 ms dopo la fine, sì.
- Dato un bersaglio fisso C4 e una voce a C3 +12 cent, allora l'errore mostrato è +12 cent.
- Dato Stop, cambio pagina o sfondo, allora la nota si ferma (`stopAll`/release) e il bersaglio si azzera.
- Dato nessuna nota letta, allora il controllo è disabilitato.

### S-46 Soglia «in intonazione» propria dell'Accordatore

**Decisione.** Modifico: **costante, non impostazione**. Nessuno ha chiesto di cambiarla e "semplicità prima": un'impostazione in più per uno strumento libero non serve; il valore è giusto per una voce, indipendente dal canto.

**Valori definitivi.** `TUNER_IN_TUNE_CENTS = 10` per entrare nello stato "in intonazione" e uscita a `13` (isteresi di 3 cent contro lo sfarfallio). Il prop `tolerance` di `Tuner` sparisce. Il calibro e la zona in intonazione dell'accordatore usano questa costante; la tolleranza del canto non la influenza. Nessun campo in `Settings`.

**Criteri di accettazione.**
- Dato cambiare `settings.tolerance` da 10 a 50, allora lo stato dell'accordatore a +12 cent è `sharp` in entrambi i casi.
- Dato un'intonazione che sale da 0 a +11 cent, allora lo stato resta `in` fino a +13 e passa a `sharp` oltre; ritorna a `in` a +10.
- Dato `tuneStatus(10, 10)`, allora `in`; `tuneStatus(10.5, 10)` senza isteresi, `sharp`.

### S-47 Diapason regolabile

**Decisione.** **Scartata** (rinviata a dopo l'epica). Motivi: (1) tutti i riferimenti dell'app (partenze, Piano, bersagli) sono interni, quindi per l'ear training conta solo il rapporto fra le note, non il La assoluto; (2) il solo beneficio è l'accordatore contro uno strumento esterno: 442 Hz sono +7,9 cent, sotto la soglia di ±10 cent dell'accordatore, e 415 Hz è una nicchia (barocco) che l'utente può leggere come un semitono sotto; (3) il costo è trasversale (motore, Piano, canto, Accordatore, test) e rischia stato globale. Documentare il La = 440 Hz nel README e nell'header di `midi.ts` (S-76).

**Criteri di accettazione.** Nessuno. L'unico lavoro è S-76; riaprire solo su richiesta di utenti reali.

### S-50 Partenze e bersagli nella zona comoda del range

**Decisione.** Tengo. Il margine dipende dal livello (scalare con la difficoltà) e si restringe se il range è stretto.

**Valori definitivi.**
- Margine `m` dal livello (tabella 0.1): L1-L4 3 semitoni, L5-L6 2, L7 1, L8 0; Personalizzato 0 (comportamento di oggi).
- Range effettivo: quello misurato (S-49) se presente, altrimenti l'unione delle voci. Larghezza `w = high − low`.
- Margine effettivo `m_eff = max(0, min(m, floor((w − 7) / 2)))`: la zona utile resta di almeno 7 semitoni (una quinta). Zona utile `[low + m_eff, high − m_eff]`.
- Un intervallo è **fattibile** in una direzione se `n ≤ larghezza della zona utile`. Il pool è l'insieme degli intervalli del livello fattibili; il resto non si chiede (anche nel Personalizzato). Se il pool risultante è vuoto (Personalizzato con soli intervalli troppo larghi), si usa il range nominale delle voci senza margine.
- `poolKey` include `low-high`, `m_eff` e gli intervalli fattibili.
- Esempi: soprano nominale 60-79 (w 19), L1: zona 63-76 (13 semitoni); misurato 60-72 (w 12), L1: `m_eff` 2, zona 62-70 (8): P8, m7 e M7 non si chiedono.

**Criteri di accettazione.**
- Dato L1 e range 60-79, allora ogni partenza e ogni arrivo sta in 63-76.
- Dato L8, allora 60-79 senza margine.
- Dato range 60-72 a L4, allora `m_eff = 2` e gli intervalli > 8 semitoni non compaiono né contano per la padronanza.
- Dato Personalizzato, allora margine 0; con il solo P8 e `w = 9`, allora si usa il nominale.
- Dato un cambio di `m_eff`, allora `poolKey` cambia.

### S-51 Prova di collocazione facoltativa (ascolto e canto separati)

**Decisione.** Tengo. Il canto non assegna una tolleranza propria: con S-41 la tolleranza segue il livello.

**Valori definitivi — ascolto (5 domande, nessun feedback giusto/sbagliato, riascolto libero).** Tutte ascendenti, melodiche, nel registro normale, `generateQuestion` con `Rng` iniettato, nessuna scrittura in statistiche. I pulsanti sono quelli cumulativi del gradino:

| # | Intervallo estratto da | Pulsanti |
|---|---|---|
| 1 | {M3, P5, P8} | 3 (L1) |
| 2 | {m3, P4} | 5 (L2) |
| 3 | {M2, M6, m6} | 8 (L3) |
| 4 | {m2, m7, M7, TT} | 12 (L4) |
| 5 | {M2, M6, m6, m2, m7, M7, TT} esclusi i due già usati in 3 e 4 | 12 |

`c` = risposte giuste: `c ≤ 1` → `level 1`; `c = 2` → 2; `c = 3` → 3; `c ≥ 4` → 4 (mai oltre 4: i livelli successivi si conquistano con la padronanza). [S] Per chi tira a caso (aspettativa 0,8 giuste) `c ≥ 3` ha circa il 3-4% e `c ≥ 4` meno dello 0,3%.

**Valori definitivi — canto (3 note, un solo tentativo ciascuna, solo se il microfono è disponibile, dopo la misura dell'estensione).** Partenza nella zona del range con margine 3 (`generateQuestion` con range e pool di un intervallo, `mode: 'ascending'`):

| # | Intervallo | Giudizio | Tolleranza | Superata se |
|---|---|---|---|---|
| 1 | M3 | classe | 35 | centro |
| 2 | P5 | esatto | 30 | centro |
| 3 | m6 | esatto | 30 | centro |

`singLevel` = 1 + passate **consecutive** da #1, con tetto 3 e minimo 1; tradotto: nessuna o solo #1 → L1; #1 e #2 → L2; tutte → L3. Un tentativo senza nota vale non superato.

"Salta" (per ciascuna parte): resta l'autovalutazione (`levelsForExperience`, S-33/S-39). Nessuna scrittura in statistiche né adattività.

**Criteri di accettazione.**
- Dato 5 risposte giuste, allora `level = 4`; 3 giuste → 3; 2 → 2; 0 o 1 → 1.
- Dato canto con #1 e #2 superate e #3 no, allora `singLevel = 2`; #1 no ma #2 e #3 sì → 1.
- Dato microfono non disponibile o negato, allora la parte di canto è saltata e `singLevel` viene da `levelsForExperience`.
- Dato `generateQuestion` con `seededRng`, allora gli intervalli rientrano nei gruppi della tabella.
- Dato qualunque esito, allora le tre chiavi di storico e adattività restano invariate.

### S-52 Validazione della misura di tessitura

**Decisione.** Tengo con valori espliciti. Non tocco `HOLD_MS` (800 ms) né `HOLD_CENTS` (±50): la nota catturata è la mediana, e la validazione sull'insieme dei due estremi è più utile di una cattura più rigida.

**Valori definitivi.**
- Banda plausibile di un estremo: `RANGE_FLOOR = 38` (D2, il rilevatore parte da 70 Hz) fino a `RANGE_CEIL = 86` (D6, il rilevatore arriva a 1200 Hz). Fuori banda: campione scartato, ripetere.
- Ampiezza `w = high − low`: invertita (`w ≤ 0`) o `w < RANGE_MIN_WIDTH = 7` → l'app non salva, non inverte mai in silenzio, mostra un messaggio neutro e ripete **solo il secondo estremo**; `w > RANGE_MAX_WIDTH = 30` → controllo d'ottava: si chiede di tenere di nuovo la nota più alta; se il nuovo campione sta entro 150 cent dal primo, si accetta; se differisce di circa un'ottava (da 1050 a 1350 cent) si sceglie il campione che dà `w ≤ 30`; altrimenti si usa il nuovo.
- Messaggi (chiavi `onboarding.rangeInverted`, `rangeNarrow`, `rangeWide`; senza colpa):

| Chiave | en | it |
|---|---|---|
| rangeInverted | Your highest note is below your lowest. Try the high note again. | La nota più alta è sotto la più bassa. Riprova la nota alta. |
| rangeNarrow | That stretch is very short. Try a lower or higher note. | L'intervallo è molto corto. Prova una nota più bassa o più alta. |
| rangeWide | Hold the high note once more to confirm it. | Tieni ancora la nota alta per confermarla. |

  es: "Tu nota más aguda está por debajo de la más grave. Repite la aguda." / "El tramo es muy corto. Prueba una nota más grave o más aguda." / "Mantén la nota aguda otra vez para confirmarla."; pt: "Sua nota mais aguda está abaixo da mais grave. Repita a aguda." / "O trecho é muito curto. Tente uma nota mais grave ou mais aguda." / "Segure a nota aguda mais uma vez para confirmar."; fr: "Ta note la plus haute est sous la plus basse. Reprends la note haute." / "L'étendue est très courte. Essaie une note plus basse ou plus haute." / "Tiens encore la note haute pour la confirmer."; de: "Dein höchster Ton liegt unter dem tiefsten. Versuche den hohen Ton noch einmal." / "Der Bereich ist sehr kurz. Versuche einen tieferen oder höheren Ton." / "Halte den hohen Ton noch einmal, um ihn zu bestätigen."
- Con `7 ≤ w ≤ 11` la misura è valida; il margine S-50 si restringe da solo.

**Criteri di accettazione.**
- Dato bassa C4 e alta C4 +2 semitoni (w 2), allora nessun salvataggio, messaggio `rangeNarrow`, e il primo estremo resta.
- Dato alta sotto bassa, allora `rangeInverted` e nessuna inversione.
- Dato w 31, allora `rangeWide`; con un secondo campione a 12 semitoni sotto il primo, allora si salva la coppia con `w ≤ 30`.
- Dato un campione a MIDI 36, allora scartato (sotto `RANGE_FLOOR`).
- Dato w 7, allora si salva.

### S-53 Range libero e altri tipi di voce

**Decisione.** Tengo e aggiungo **due** tipi di voce: mezzosoprano e baritono. Sono i tipi più comuni tra donne e uomini, e oggi un baritono deve fingersi tenore o basso. Non aggiungo controtenore né voci bianche (nicchie coperte dal range libero).

**Valori definitivi.**
- `VOICES = ['S', 'M', 'A', 'T', 'Bar', 'B']` (dal più acuto al più grave). Range nominali (MIDI, Do centrale 60): S 60-79 (C4-G5), **M 57-77 (A3-F5)**, A 55-74 (G3-D5), T 48-67 (C3-G4), **Bar 45-65 (A2-F4)**, B 40-62 (E2-D4).
- Nomi: M — en "Mezzo-soprano", it "Mezzosoprano", es "Mezzosoprano", pt "Mezzo-soprano", fr "Mezzo-soprano", de "Mezzosopran"; Bar — en "Baritone", it "Baritono", es "Barítono", pt "Barítono", fr "Baryton", de "Bariton". Etichette brevi `voice.M` = "M", `voice.Bar` = "Br" in tutte le lingue.
- Range libero: due selettori di nota (nota più bassa e nota più alta, in nomi della lingua, S-43) con valori iniziali al centro dell'unione delle voci scelte ±6 e ±6 semitoni; stessa validazione di S-52; le voci si deducono con `voicesForRange` (che resta com'è, con `MAX_CONTAINING = 2`). Il range libero e la misura producono lo stesso `{ low, high }` (S-49).

**Criteri di accettazione.**
- Dato `VOICES`, allora ha 6 voci e `VOICE_RANGES` coincide con la tabella; `isVoice('Bar')` vero.
- Dato un range 45-62, allora `voicesForRange` contiene `Bar`.
- Dato il range libero 47-66 (w 19), allora si salva e `rangeForVoices` non si usa.
- `translations.test.ts` verifica `voice.M`, `voice.Bar` e i nomi in ogni lingua.

### S-59 Nomi musicali degli intervalli composti

**Decisione.** Tengo. Nomino dalle none alla doppia ottava (13-24 semitoni). Oltre 24 resta la forma attuale `{intervallo semplice} + {n} ott.` con n = ottave aggiunte (da 25 a 36 semitoni: n = 2). 18 semitoni è "undicesima aumentata" (in ET è anche quinta diminuita + ottava: si sceglie la prima per coerenza con il tritono "aumentato" e per brevità).

**Valori definitivi** (colonne: semitoni, en, it, es, pt, fr, de). I 4 id che esistono anche come `IntervalId` (14, 15, 16, 19) riusano le chiavi `interval.*.name`.

| st | en | it | es | pt | fr | de |
|---|---|---|---|---|---|---|
| 13 | Minor ninth | Nona minore | Novena menor | Nona menor | Neuvième mineure | Kleine None |
| 14 | Major ninth | Nona maggiore | Novena mayor | Nona maior | Neuvième majeure | Große None |
| 15 | Minor tenth | Decima minore | Décima menor | Décima menor | Dixième mineure | Kleine Dezime |
| 16 | Major tenth | Decima maggiore | Décima mayor | Décima maior | Dixième majeure | Große Dezime |
| 17 | Perfect eleventh | Undicesima giusta | Undécima justa | Décima primeira justa | Onzième juste | Reine Undezime |
| 18 | Augmented eleventh | Undicesima aumentata | Undécima aumentada | Décima primeira aumentada | Onzième augmentée | Übermäßige Undezime |
| 19 | Perfect twelfth | Dodicesima giusta | Duodécima justa | Décima segunda justa | Douzième juste | Reine Duodezime |
| 20 | Minor thirteenth | Tredicesima minore | Decimotercera menor | Décima terceira menor | Treizième mineure | Kleine Tredezime |
| 21 | Major thirteenth | Tredicesima maggiore | Decimotercera mayor | Décima terceira maior | Treizième majeure | Große Tredezime |
| 22 | Minor fourteenth | Quattordicesima minore | Decimocuarta menor | Décima quarta menor | Quatorzième mineure | Kleine Quartdezime |
| 23 | Major fourteenth | Quattordicesima maggiore | Decimocuarta mayor | Décima quarta maior | Quatorzième majeure | Große Quartdezime |
| 24 | Double octave | Doppia ottava | Doble octava | Dupla oitava | Double octave | Doppeloktave |

**Criteri di accettazione.**
- Dato `intervalBetween` con 14 semitoni, allora il nome è "Major ninth" (en); 12 → P8 e 24 → "Double octave"; 0 → `null`.
- Dato 26 semitoni, allora "Major second + 2 oct." (forma attuale `piano.plusOctaves`).
- `translations.test.ts` verifica le 12 chiavi `piano.compound.{13..24}` (le 4 condivise via `interval.*`) in ogni lingua.

### S-60 Interruttore di sostegno

**Decisione.** **Scartata.** Il Piano è uno strumento libero; lo scopo dichiarato ("due note in successione con un dito") è coperto da S-57 (la lettura mostra l'intervallo tra due note suonate entro un secondo) e il timbro piano già decade da solo. Il sostegno aggiungerebbe un controllo, un budget di parziali sul motore (rischio su telefoni economici) e test, per un beneficio pedagogico minimo. Riaprire solo su richiesta esplicita.

**Criteri di accettazione.** Nessuno.

### S-61 Rivalutare emivita e aggregazione dell'adattività

**Decisione.** Modifico: decido ora, senza aspettare i dati. `HALF_LIFE_DAYS` degli Intervalli passa da 1 a **3** per punteggi e confusioni; Gradi non cambia (dominio separato, D18; se S-77 estrae un modulo neutro le costanti restano due). Aggregazione per intervallo: **scartata**, perché i livelli numerati fissano la direzione (L1-L5 un solo item per intervallo; solo L6-L8 ne hanno 2-3) e il punteggio per item resta più informativo. Motivo per 3: con 1 giorno un errore sistematico scende a 0,8% dopo una settimana (`0,5^7`), mentre l'utente tipico si allena a giorni alterni; con 3 giorni scende a 20% dopo una settimana e a 4% dopo due.

**Come tarare (da scrivere nell'issue come decisione iniziale).** Dopo 4 settimane, indicatore: quota di round a item con `e > 0,6` al primo giorno di ripresa dopo ≥ 3 giorni di pausa; se è sotto il 10% allungare a 5 giorni, se è sopra il 40% riportare a 2.

**Criteri di accettazione.**
- Dato `decayScores` a 3 giorni, allora uno scarto dal prior si dimezza; a 1 giorno vale 0,79.
- Dato `HALF_LIFE_DAYS`, allora è documentato nell'header di `adaptive.ts` con il motivo.
- Dato Gradi, allora le sue costanti e i test non cambiano.

### S-75 Registro e timbro degli intervalli

**Decisione.** Tengo (a) e (b); **scarto il timbro "Misto"** (c): il timbro dell'utente è una scelta esplicita e ruotarlo di nascosto la tradirebbe; la difesa contro l'apprendimento "del suono" si ottiene già con il registro variabile (25 semitoni di partenze) e con la scelta fra tre timbri; riaprire dopo i dati dei tester.

**Valori definitivi.**
- Soglia sine: se la nota **più bassa** della domanda (partenza o arrivo; per l'armonico la più bassa) è sotto `AUDIBLE_MIN_MIDI = 55` (G3, 196 Hz), l'intera domanda (entrambe le note) suona in `triangle`, mai note di timbri diversi. `sine` sopra la soglia e `triangle`/`piano` non cambiano. Vale per ascolto, per la nota di partenza e l'aiuto "scala" del canto, e per l'aiuto "Nota bersaglio". Non vale per il Piano libero.
- Armonico: nota bassa non sotto `HARMONIC_LOWEST = 55` (G3) e nota alta non sopra `LISTEN_HIGHEST = 84`; quindi nei livelli 7-8 e nel Personalizzato armonico la nota bassa sta in 55-72 (e 55-(84 − n) per i composti).
- Funzione pura `audibleTimbre(timbre, lowestMidi)` accanto a `cadenceTimbre` in `audio/envelope.ts`.
- Taratura [E]: la soglia viene da D15 (basso sine G2-C♯4 quasi inudibile su telefono); ascoltare su due telefoni e, se il sine a G3-B3 è ancora debole, alzare la soglia a 60 (C4).

**Criteri di accettazione.**
- Dato `sine` e domanda con nota più bassa 52, allora entrambe le note suonano `triangle`; con 55, `sine`.
- Dato `triangle` o `piano`, allora il timbro non cambia.
- Dato un armonico a L7, allora la nota bassa è ≥ 55 e quella alta ≤ 84 per ogni estrazione (`seededRng`, 1000 domande).
- Dato Piano libero, allora il timbro scelto non viene sostituito.
