# Epica: portare Intervalli, Accordatore, Onboarding e Piano allo standard di Gradi

Autore: PM (sintesi di tre audit paralleli). Fonti: `musicologist.md` (MUS-01..30), `designer.md` (UX-01..27), `engineering.md` (ENG-01..26). Metro di paragone: la sezione Gradi (`docs/functional/`).
Stato: **proposta**, nessuna issue creata. Le priorità sono quelle degli esperti, riviste dal PM dove indicato.

## 1. Sintesi

Gradi ha cinque proprietà che le altre sezioni non hanno in modo uniforme:

1. **Il feedback insegna**: dopo la risposta si può riascoltare e confrontare (D8, D10). In Intervalli (Listen) c'è solo testo (MUS-04, UX-04).
2. **Il sistema ricorda gli errori**: memoria delle confusioni, mastery sulle ultime risposte. In Intervalli la risposta data non è salvata (MUS-05) e la mastery usa giornate intere con minimo 2 giorni (MUS-06).
3. **Layout e accessibilità curati**: landscape corto, focus, altezza stabile del feedback, nomi parlati. Intervalli (ascolto) non entra in landscape corto (UX-01).
4. **Dati sicuri**: Gradi non sovrascrive dati di versione futura. L'app Intervalli sì (ENG-01).
5. **Test e confini di dominio rigidi**: Tuner con 2 test di componente (ENG-08), motore audio senza test unit (ENG-21).

Stato misurato dall'engineering: lint, 1027 test e build verdi, nessuna P0 tecnica. Le P0 sono due di prodotto/UX (vedi §3).

## 2. Obiettivi e non-obiettivi

Obiettivi: parità di qualità con Gradi su feedback didattico, memoria degli errori, layout/accessibilità, robustezza dei dati e dell'audio.
Non-obiettivi: nuove pratiche (es. "ascolta e canta", MUS-18), temperamenti non equabili (MUS-30), voci oltre SATB (MUS-25), accordatura storica. Restano nel backlog, fuori dall'epica.

## 3. Decisioni del product owner

Decise il PO e, per delega ("sul resto decidi tu"), dal PM. Non si riaprono senza nuovi dati.

| # | Decisione | Esito | Motivo |
|---|---|---|---|
| D-A | MUS-12: verifica di direzione e ottava nel canto | Si verifica da un livello in su (soglia fissata in refinement); ai livelli iniziali resta il giudizio per classe di altezza | Evita di penalizzare la tessitura invece dell'orecchio; da validare con tester |
| D-B | MUS-03: canzoni-riferimento | **No** (PO): dubbi sul copyright e sul peso per l'app. MUS-03 è scartato | Le canzoni non entrano né nei dati né nelle traduzioni |
| D-C | ENG-21: `AudioContext` finto nei test del motore | Sì, eccezione limitata a `audio/engine.ts`. La modifica alla tabella dei test di CLAUDE.md fa parte del lavoro di ENG-21, non è fatta ora | Senza il finto il motore ha solo E2E |
| D-D | ENG-04: duplicazioni con Gradi | Restano duplicate (il confine D18 è voluto). Rivalutare dopo la Fase 3 | Estrarre ora aumenta il rischio senza beneficio per l'utente |
| D-E | UX-21: ordine dei passi dell'onboarding | Invariato in questa epica; si rivede dopo la prova con tester | Non ci sono dati |
| D-F | MUS-02/MUS-13: riordino dei livelli | Sì, **senza migrazione**: l'app è ancora un prototipo (PO). I dati esistenti possono essere azzerati o ignorati | Evita codice di migrazione. La regola di CLAUDE.md «un cambio di versione non azzera i dati» va aggiornata quando si implementa F5/F6 |
| D-G | F15 (#166): anello di tenuta più corto del timer di chiusura | Il tentativo si chiude dopo `HIT_HOLD_MS` di nota stabile, centrata o no; l'anello neutro si riempie nello stesso tempo | Unica opzione coerente con l'anello neutro di CLAUDE.md; cambia il giudizio del canto, da validare con un tester |
| D-H | UX-19: scelta della lingua al primo avvio | **No** (PO): confligge con la lingua automatica dal browser (`system`, `resolveLanguage`). UX-19 è scartato | La lingua si cambia in Impostazioni |
| D-I | Refinement delle storie | S-47 e S-60 scartate; S-53 solo range libero; S-45 senza bordone; S-38 giudizio esatto dal livello 2; S-69 con obiettivo ≥ 20%; S-79 diventa correzione di #10 | Dettaglio in `stories.md` e in `refinement/*.md` |

Vincolo trasversale (PO): efficienza dell'app. Nessuna libreria nuova, nessun file audio, nessun peso significativo in più sul bundle (oggi 495 kB, 147,6 kB gzip); ogni fase misura la dimensione del bundle e ENG-24 (caricamento differito) sale in priorità se cresce.

## 4. Raggruppamento in filoni (dedup tra i tre audit)

Gli item sovrapposti sono unificati in un solo lavoro.

| Filone | Item uniti | Priorità | Sezione |
|---|---|---|---|
| F1 Dati al sicuro | ENG-01 | P1 | Intervalli |
| F2 Landscape corto e stabilità del layout | UX-01 (P0), UX-02, UX-06, UX-09 | P0/P1 | Intervalli |
| F3 Focus e scorciatoie | UX-03, UX-15, UX-05 | P1/P2 | Intervalli, Accordatore |
| F4 Confronto sonoro dopo la risposta | MUS-04, UX-04, UX-07, UX-10 | P1 | Intervalli |
| F5 Memoria degli errori e mastery | MUS-05, MUS-06, MUS-07, MUS-08, MUS-16 | P1 | Intervalli |
| F6 Livelli di Intervalli allineati a Gradi (#156, struttura e progressione) | MUS-01 (P0), MUS-02, MUS-10, MUS-11, MUS-13, UX-13 | P0/P1 | Intervalli |
| F7 Giudizio del canto | MUS-12, MUS-14, MUS-15, MUS-17, UX-08 | P0 (D-A)/P1 | Intervalli (canto) |
| F8 Nomi di nota parlati e ♯/♭ | UX-16, MUS-22, ENG-12, UX-18 | P1 | Accordatore, Piano, Canto |
| F9 Interruzioni audio e mic | ENG-07, ENG-22, ENG-14, ENG-10 | P1 | Accordatore, Onboarding, motore |
| F10 Accordatore: riferimento e soglie | MUS-19, UX-17, MUS-20, MUS-21, ENG-13, ENG-08, ENG-11 | P1/P2 | Accordatore |
| F11 Onboarding | UX-20, ENG-16, MUS-23, MUS-24, MUS-26, MUS-25, UX-21, UX-22, ENG-15 | P1/P2 | Onboarding |
| F12 Piano | UX-23, UX-24, UX-25, UX-26, UX-27, ENG-17, ENG-18, MUS-27, MUS-28, MUS-29, ENG-19, ENG-20 | P1/P2 | Piano |
| F13 Fondamenta tecniche | ENG-02, ENG-03, ENG-06, ENG-09, ENG-21 (D-C), ENG-23, ENG-05 | P1/P2 | Trasversale |
| F15 Anello di tenuta ≠ timer di chiusura (feedback utente, #166) | `HoldRing` pieno a 250 ms, tentativo chiuso a 2000 ms (`attempt.ts:101,181`); vale anche per Gradi Sing | P1 | Intervalli (canto), Gradi Sing |
| F14 Debito e processo | ENG-24, ENG-25, ENG-26, MUS-30, UX-11, UX-12, UX-14 | P2 | Trasversale |

Dipendenze principali:
- F5 precede F6 (i dati per risposta servono alla mastery e al riordino dei livelli).
- F4 precede F7 (il confronto serve anche a mostrare la differenza di intervallo cantato).
- F8 precede F10 e F12 (nomi delle note).
- F9 precede F13 (ENG-22 dipende da ENG-07 e ENG-21).
- F13/ENG-02 (hook `useIntervalTraining`) è la base per F4, F5, F6.

## 4.1 F6: livelli di Intervalli allineati a Gradi

Decisione del PO. Intervalli adotta la forma di Gradi: 8 livelli cumulativi; i primi 4 allargano l'insieme (3 → 5 → 8 → 12 intervalli), gli altri quattro lo mantengono e cambiano un asse alla volta (direzione, armonico, composti), come i livelli 4, 7 e 8 di Gradi. Con un livello numerato il livello decide la direzione, in ascolto come già in canto. Ascolto e canto restano progressioni separate, con le stesse regole di mastery (F5). Le tabelle proposte, la sequenza e le regole sono nell'issue #156 e sono ipotesi [E] da validare con musicologo e tester. Nessuna migrazione (D-F).

## 4.2 Issue esistenti assorbite

## Issue esistenti assorbite
- #146 bug landscape corto → F2 (#152)
- #118 «Salta» durante il permesso del microfono → F9 (#159)
- #120 `useFrameHandler` in layout effect → F13 (#163)
- #119 Modal chiusa dal padding → F14 (#164)
- #10 scroll verticale nella home (da verificare) → F14 (#164)
- #108 livelli dinamici: chiusa, assorbita da F5/F6 (#155, #156)

Fuori dall'epica: #8 (portrait: in conflitto con il manifest senza `orientation`, WCAG 1.3.4), #9 e #17 (statistiche, epica a parte).

## 4.3 Storie

77 storie attive (S-01…S-79; S-47 e S-60 scartate, issue #167–#245) e 20 sotto-storie (#246–#265), con specifiche definitive di musicologo, designer e engineering in `refinement/`. Indice in `stories.md`.

## 5. Fasi

**Fase 0, rischi e correzioni piccole (indipendenti, quick win)**
ENG-01, UX-01, ENG-17, ENG-18, ENG-14, ENG-08, UX-03, UX-15, UX-16/F8 (chiavi i18n), UX-09.
Uscita: nessun dato sovrascritto, landscape corto usabile, tastiera e focus a posto.

**Fase 1, fondamenta**
ENG-02 (hook di allenamento), ENG-21, ENG-07 + ENG-22 (politica di interruzione, da provare su iPhone reale).
Uscita: `App.tsx` alleggerito, motore con test unit, comportamento definito su sospensione/interruzione.

**Fase 2, Intervalli: feedback e memoria (Listen)**
F4, F5, F2 residuo (UX-02, UX-06), UX-05.
Uscita: confronto e riascolto dopo la risposta, memoria delle confusioni, mastery su finestra di risposte, level-down proporzionato.

**Fase 3, Intervalli: progressione e canto**
F6 (senza migrazione, D-F), F7 (D-A), UX-08, UX-10.
Uscita: livelli riordinati con scaglioni, direzione legata al livello, giudizio del canto rivisto.

**Fase 4, Onboarding e strumenti liberi**
F11, F10, F12, MUS-19/UX-17 (riferimento sonoro: dipende da ENG-22).
Uscita: lingua al primo avvio, tessitura salvata e usata nel canto, Accordatore con riferimento sonoro, Piano con etichette e controllo ottave.

**Fase 5, debito**
F14, ENG-23, ENG-24, ENG-26, ENG-04 (rivalutazione).

## 6. Criteri di successo

- Lint, test e build verdi a ogni fase. Ogni voce di UI porta il suo test di componente; ogni voce di layout o audio porta un E2E (regole di CLAUDE.md).
- Ogni voce ha il criterio di accettazione già scritto nei documenti degli esperti (UX e ENG). Quelli MUS vanno completati prima di aprire le issue.
- Parità con Gradi verificata su tre punti: riascolto/confronto dopo la risposta, landscape corto senza scroll sull'azione principale, nomi parlati senza ♯.
- App prototipo: nessuna migrazione richiesta; il caricamento di dati vecchi non deve far crashare l'app (i guard `is*` scartano ciò che non riconoscono).

## 7. Rischi e incertezze

| Rischio | Mitigazione |
|---|---|
| Riordino dei livelli (F6) azzera progressi o statistiche degli utenti esistenti | Accettato (prototipo, PO); la regola di CLAUDE.md sulle migrazioni va aggiornata con F5/F6 |
| Le sequenze di livelli sono ipotesi del musicologo ([E]) | Validare con tester prima di implementare |
| Verifica dell'ottava nel canto (D-A) scoraggia utenti non allenati | Introdurla per livello e misurare con tester |
| Comportamento audio su iPhone (sospensione, interruzione) non provato | Prova su dispositivo reale per ENG-07/22 prima della chiusura di Fase 1 |
| Stime di impatto e sforzo non tarate | Dimensionare in refinement, non in questo documento |
| Il designer non ha letto per intero alcuni componenti di Gradi, le 6 lingue sono stimate su en/de/it, il tema scuro e le altre palette non sono verificati | Ricontrollo in refinement di ogni voce UX prima dell'implementazione |
| Il musicologo non ha letto in profondità `Stats.tsx` e gli hook del canto (MUS-16) | Ricontrollo prima di F5/F7 |

## 8. Prossimi passi

1. Decisioni prese (§3).
2. Refinement per filone: completare i criteri di accettazione MUS, dimensionare, spezzare in issue.
3. Creare l'epica e le issue su GitHub (non fatto: da avviare su richiesta del PO).
