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

## 3. Decisioni che richiedono il product owner

| # | Decisione | Opzioni | Raccomandazione PM |
|---|---|---|---|
| D-A | MUS-12: il giudizio del canto piega l'ottava, quindi P8 si supera ricantando la nota e una M2 discendente passa per "m7 ascendente". Il musicologo l'ha messo P0, ma è una scelta di prodotto | (a) verificare direzione/ottava; (b) tenere il piegamento e dirlo nel feedback; (c) verificare solo da un livello in su | (c), dietro una soglia di livello. Gli utenti con voce non allenata rischiano di essere penalizzati dalla tessitura, non dall'orecchio. Da validare con tester |
| D-B | MUS-03: canzoni-riferimento contro la regola "niente didascalie" | (a) no; (b) ancoraggio di 1-2 parole, sul risultato dopo la risposta, mai nell'interfaccia di default; (c) eccezione in CLAUDE.md | (b), solo dopo l'esito e disattivabile. Esige revisione per lingua e controllo dei diritti (solo titoli, brani di pubblico dominio o riconoscibili) |
| D-C | ENG-21: test unit del motore con `AudioContext` finto contro «Fakes: none» | (a) mantenere la regola; (b) eccezione limitata al motore, nella tabella dei test di CLAUDE.md | (b), perché senza finto non c'è copertura del motore (E2E soltanto). Richiede di cambiare CLAUDE.md, quindi serve il tuo OK esplicito |
| D-D | ENG-04: duplicazioni con Gradi (Rng, costanti adattive, mastery) e confine D18 | (a) lasciare duplicato; (b) estrarre un modulo neutro | (a) per ora: il confine è voluto. Rivalutare dopo la Fase 2 |
| D-E | UX-21: ordine dei passi dell'onboarding e livello chiuso con un tocco | status quo; riordino | Rimandare alla validazione con tester |
| D-F | MUS-02/MUS-13: riordino dei livelli, che sposta utenti già avanzati | migrazione che mappa livello vecchio → nuovo senza retrocedere nessuno | Obbligatoria la migrazione: "un cambio di versione non resetta mai i dati" (CLAUDE.md) |

## 4. Raggruppamento in filoni (dedup tra i tre audit)

Gli item sovrapposti sono unificati in un solo lavoro.

| Filone | Item uniti | Priorità | Sezione |
|---|---|---|---|
| F1 Dati al sicuro | ENG-01 | P1 | Intervalli |
| F2 Landscape corto e stabilità del layout | UX-01 (P0), UX-02, UX-06, UX-09 | P0/P1 | Intervalli |
| F3 Focus e scorciatoie | UX-03, UX-15, UX-05 | P1/P2 | Intervalli, Accordatore |
| F4 Confronto sonoro dopo la risposta | MUS-04, UX-04, UX-07, UX-10 | P1 | Intervalli |
| F5 Memoria degli errori e mastery | MUS-05, MUS-06, MUS-07, MUS-08, MUS-16 | P1 | Intervalli |
| F6 Progressione e contenuto dei livelli | MUS-01 (P0), MUS-02, MUS-10, MUS-11, MUS-13, UX-13 | P0/P1 | Intervalli |
| F7 Giudizio del canto | MUS-12, MUS-14, MUS-15, MUS-17, UX-08 | P0 (D-A)/P1 | Intervalli (canto) |
| F8 Nomi di nota parlati e ♯/♭ | UX-16, MUS-22, ENG-12, UX-18 | P1 | Accordatore, Piano, Canto |
| F9 Interruzioni audio e mic | ENG-07, ENG-22, ENG-14, ENG-10 | P1 | Accordatore, Onboarding, motore |
| F10 Accordatore: riferimento e soglie | MUS-19, UX-17, MUS-20, MUS-21, ENG-13, ENG-08, ENG-11 | P1/P2 | Accordatore |
| F11 Onboarding | UX-19, UX-20, ENG-16, MUS-23, MUS-24, MUS-26, MUS-25, UX-21, UX-22, ENG-15 | P1/P2 | Onboarding |
| F12 Piano | UX-23, UX-24, UX-25, UX-26, UX-27, ENG-17, ENG-18, MUS-27, MUS-28, MUS-29, ENG-19, ENG-20 | P1/P2 | Piano |
| F13 Fondamenta tecniche | ENG-02, ENG-03, ENG-06, ENG-09, ENG-21 (D-C), ENG-23, ENG-05 | P1/P2 | Trasversale |
| F14 Debito e processo | ENG-24, ENG-25, ENG-26, MUS-30, UX-11, UX-12, UX-14 | P2 | Trasversale |

Dipendenze principali:
- F5 precede F6 (i dati per risposta servono alla mastery e al riordino dei livelli).
- F4 precede F7 (il confronto serve anche a mostrare la differenza di intervallo cantato).
- F8 precede F10 e F12 (nomi delle note).
- F9 precede F13 (ENG-22 dipende da ENG-07 e ENG-21).
- F13/ENG-02 (hook `useIntervalTraining`) è la base per F4, F5, F6.

## 5. Fasi

**Fase 0, rischi e correzioni piccole (indipendenti, quick win)**
ENG-01, UX-01, ENG-17, ENG-18, ENG-14, ENG-08, UX-03, UX-15, UX-16/F8 (chiavi i18n), UX-09.
Uscita: nessun dato sovrascritto, landscape corto usabile, tastiera e focus a posto.

**Fase 1, fondamenta**
ENG-02 (hook di allenamento), ENG-21 (se D-C approvata), ENG-07 + ENG-22 (politica di interruzione, da provare su iPhone reale).
Uscita: `App.tsx` alleggerito, motore con test unit, comportamento definito su sospensione/interruzione.

**Fase 2, Intervalli: feedback e memoria (Listen)**
F4, F5, F2 residuo (UX-02, UX-06), UX-05.
Uscita: confronto e riascolto dopo la risposta, memoria delle confusioni, mastery su finestra di risposte, level-down proporzionato.

**Fase 3, Intervalli: progressione e canto**
F6 (con migrazione, D-F), F7 (D-A), UX-08, UX-10.
Uscita: livelli riordinati con scaglioni, direzione legata al livello, giudizio del canto rivisto.

**Fase 4, Onboarding e strumenti liberi**
F11, F10, F12, MUS-19/UX-17 (riferimento sonoro: dipende da ENG-22).
Uscita: lingua al primo avvio, tessitura salvata e usata nel canto, Accordatore con riferimento sonoro, Piano con etichette e controllo ottave.

**Fase 5, debito**
F14, ENG-23, ENG-24, ENG-26, ENG-04 (se D-D lo riapre).

## 6. Criteri di successo

- Lint, test e build verdi a ogni fase. Ogni voce di UI porta il suo test di componente; ogni voce di layout o audio porta un E2E (regole di CLAUDE.md).
- Ogni voce ha il criterio di accettazione già scritto nei documenti degli esperti (UX e ENG). Quelli MUS vanno completati prima di aprire le issue.
- Parità con Gradi verificata su tre punti: riascolto/confronto dopo la risposta, landscape corto senza scroll sull'azione principale, nomi parlati senza ♯.
- Nessun utente esistente perde dati o livello (migrazioni testate con dati seed).

## 7. Rischi e incertezze

| Rischio | Mitigazione |
|---|---|
| Riordino dei livelli (F6) rompe progressi o statistiche | Migrazione versionata, nessuna retrocessione, test con dati seed |
| Le sequenze di livelli e le canzoni sono ipotesi del musicologo ([E]) | Validare con tester e revisori per lingua prima di implementare |
| Verifica dell'ottava nel canto (D-A) scoraggia utenti non allenati | Introdurla per livello e misurare con tester |
| Comportamento audio su iPhone (sospensione, interruzione) non provato | Prova su dispositivo reale per ENG-07/22 prima della chiusura di Fase 1 |
| Stime di impatto e sforzo non tarate | Dimensionare in refinement, non in questo documento |
| Il designer non ha letto per intero alcuni componenti di Gradi, le 6 lingue sono stimate su en/de/it, il tema scuro e le altre palette non sono verificati | Ricontrollo in refinement di ogni voce UX prima dell'implementazione |
| Il musicologo non ha letto in profondità `Stats.tsx` e gli hook del canto (MUS-16) | Ricontrollo prima di F5/F7 |

## 8. Prossimi passi

1. Il PO decide D-A, D-B, D-C (e conferma D-D, D-E, D-F).
2. Refinement per filone: completare i criteri di accettazione MUS, dimensionare, spezzare in issue.
3. Creare l'epica e le issue su GitHub (non fatto: richiede l'OK del PO).
