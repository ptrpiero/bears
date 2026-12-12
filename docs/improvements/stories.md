# Storie dell'epica #165 (Intervalli, Accordatore, Onboarding, Piano)

Indice delle storie dopo il refinement. Il testo di ogni storia, le decisioni del PM e le specifiche definitive di musicologo, designer e engineering stanno nella issue; il dettaglio per esperto è in `refinement/{musicologist,designer,engineering}.md`. Le specifiche definitive prevalgono sui criteri iniziali. 77 storie attive (S-47 e S-60 scartate) e 20 sotto-storie.

**Precedenza in caso di discordanza:** decisioni del PM; poi valori musicali e pedagogici dal musicologo; interfaccia dal designer; struttura del codice, dati e test da engineering. I valori «provvisori» e le richieste RM-*/RD-*/RPO-* di `refinement/engineering.md` sono già risolti dagli altri due documenti e dalle decisioni del PM.

## Decisioni di refinement del PM
- **Scartate:** S-47 (diapason regolabile) e S-60 (sostegno).
- **S-53:** solo range libero, carta «My range»; nessuna nuova voce.
- **S-45:** nota di riferimento a tocco, nessun bordone; microfono ignorato mentre suona e per 300 ms dopo.
- **S-38:** giudizio esatto dal livello 2 di canto; esito `close` con messaggi neutri.
- **S-33/S-39:** vale la tabella dei livelli del musicologo.
- **S-69:** obiettivo ≥ 20% gzip sul chunk d'ingresso (S-69a); 25% solo con S-69b (opzionale).
- **S-79:** diventa una correzione, #10 è riproducibile.
- **S-02:** 4 colonne fino a 12 risposte, 5 da 13 a 15, 6 con 16.
- **S-21:** forma senza articoli.
- **Ordine:** S-16.1 → S-12 → S-16.2 → S-17 → S-68 → S-22 → S-24; S-30 dopo S-26; S-59 dopo S-35; S-63 dopo S-67; S-39 dopo S-33 e S-38.

## Indice

| Storia | Issue | Filone | Priorità | Stima | Fase | Dipende da | Stato |
|---|---|---|---|---|---|---|---|
| S-01 Una versione più recente dei dati non viene sovrascritta | #167 | F1 | P1 | S | 0 | — | attiva |
| S-02 Esercizio di ascolto utilizzabile in landscape corto | #168 | F2 | P0 | M | 0 | — | attiva |
| S-03 Esercizio di canto senza scroll in landscape corto | #169 | F2 | P1 | M | 0 | — | attiva |
| S-04 Il focus segue ogni nuovo round (ascolto e canto) | #170 | F3 | P1 | S | 0 | — | attiva |
| S-05 Il focus segue Start e Stop nell'Accordatore | #171 | F3 | P1 | S | 0 | — | attiva |
| S-06 Il tentativo di canto si chiude dopo 2 s di nota stabile e l'anello lo mostra | #172 | F15 | P1 | M | 0 | — | attiva |
| S-07 Nomi di nota letti senza i glifi ♯/♭ | #173 | F8 | P1 | M | 0 | — | attiva |
| S-08 Onboarding: riavvio del microfono nel controllo dell'estensione | #174 | F9 | P1 | S | 0 | — | attiva |
| S-09 Test di componente dell'Accordatore | #175 | F10 | P1 | S | 0 | — | attiva |
| S-10 Tasti del computer per posizione fisica | #176 | F12 | P1 | S | 0 | — | attiva |
| S-11 Il replay del Piano si ferma lasciando la pagina | #177 | F12 | P1 | S | 0 | — | attiva |
| S-12 Microfono: contesto sospeso o interrotto dopo l'avvio | #178 | F9 | P1 | M | 1 | — | attiva |
| S-13 `isMicSupported()` valutato una sola volta, dall'hook | #179 | F9 | P2 | S | 1 | — | attiva |
| S-14 «Salta» durante la richiesta di permesso del microfono | #180 | F9 | P1 | S | 1 | — | attiva |
| S-15 Hook `useIntervalTraining` estratto da `App.tsx` | #181 | F13 | P1 | L | 1 | S-01 | divisa |
| S-16 `FakeAudioContext` e test unit del motore audio | #182 | F13 | P1 | M | 1 | — | divisa |
| S-17 Politica di interruzione della riproduzione | #183 | F9 | P1 | M | 1 | S-12, S-16 | attiva |
| S-18 Confini di import imposti da ESLint sul lato Intervalli | #184 | F13 | P2 | S | 1 | — | attiva |
| S-19 `useFrameHandler` aggiornato in un layout effect | #185 | F13 | P2 | S | 1 | — | attiva |
| S-20 Altezza del feedback stabile prima e dopo la risposta | #186 | F2 | P1 | S | 2 | S-02 | attiva |
| S-21 Frasi del feedback come in Gradi | #187 | F2 | P2 | S | 2 | S-20 | attiva |
| S-22 Confronto sonoro dopo la risposta (ascolto) | #188 | F4 | P1 | M | 2 | S-15 | attiva |
| S-23 Scorciatoie da tastiera nell'esercizio | #189 | F3 | P2 | M | 2 | S-04, S-22 | attiva |
| S-24 Striscia di tasti che si accende durante la riproduzione | #190 | F4 | P2 | M | 2 | S-22, S-02 | attiva |
| S-25 "Riprova" nel canto con icona e etichetta propria | #191 | F4 | P1 | S | 2 | S-03 | attiva |
| S-26 Salvare la risposta data e la matrice delle confusioni | #192 | F5 | P1 | M | 2 | S-15 | divisa |
| S-27 Riproposta ravvicinata delle coppie confuse | #193 | F5 | P1 | M | 2 | S-26 | attiva |
| S-28 "Confuso con" nelle statistiche | #194 | F5 | P2 | S | 2 | S-26 | attiva |
| S-29 Padronanza su finestra di risposte, senza minimo di giorni | #195 | F5 | P1 | M | 2 | S-26 | attiva |
| S-30 Offerta del livello inferiore su finestra | #196 | F5 | P1 | S | 2 | — | attiva |
| S-31 Test dei hook `app/*` e di `logic/points.ts` | #197 | F13 | P2 | M | 2 | S-15 | divisa |
| S-32 Tendenza d'intonazione per intervallo nelle statistiche | #198 | F5 | P2 | M | 3 | S-26 | attiva |
| S-33 Otto livelli cumulativi di ascolto | #199 | F6 | P0 | L | 3 | S-29, S-30 | divisa |
| S-34 La direzione la decide il livello (ascolto) | #200 | F6 | P0 | M | 3 | S-33 | attiva |
| S-35 Intervalli composti nel livello 8 | #201 | F6 | P1 | M | 3 | S-33 | attiva |
| S-36 Il selettore di livello mostra gli intervalli | #202 | F6 | P2 | S | 3 | S-33 | attiva |
| S-37 Etichetta dei semitoni solo ai primi livelli | #203 | F6 | P2 | S | 3 | S-33 | attiva |
| S-38 Il canto verifica direzione e ottava dal livello di soglia | #204 | F7 | P0 | L | 3 | S-06 | divisa |
| S-39 Otto livelli di canto con la stessa struttura | #205 | F6 | P1 | L | 3 | S-33, S-38 | attiva |
| S-40 Su un errore si nomina l'intervallo cantato | #206 | F7 | P1 | M | 3 | — | attiva |
| S-41 Tolleranza di canto progressiva | #207 | F7 | P2 | S | 3 | — | attiva |
| S-42 Scale di passaggio coerenti con i dati | #208 | F7 | P2 | S | 3 | — | attiva |
| S-43 Preferenza ♯ / ♭ per i nomi delle note | #209 | F8 | P2 | M | 4 | S-07 | attiva |
| S-44 Nome, stato e scia a riposo dell'Accordatore | #210 | F8 | P2 | S | 4 | S-07 | attiva |
| S-45 Nota di riferimento e bordone nell'Accordatore | #211 | F10 | P1 | M | 4 | S-17, S-05 | attiva |
| S-46 Soglia «in intonazione» propria dell'Accordatore | #212 | F10 | P2 | S | 4 | — | attiva |
| S-47 Diapason regolabile | #213 | F10 | P2 | M | 4 | — | scartata |
| S-48 Onboarding: nota catturata annunciata e nessuno stallo | #214 | F11 | P1 | S | 4 | S-07, S-08 | attiva |
| S-49 Salvare e usare la tessitura misurata | #215 | F11 | P1 | M | 4 | — | attiva |
| S-50 Partenze e bersagli nella zona comoda del range | #216 | F7 | P1 | M | 4 | S-49 | attiva |
| S-51 Prova di collocazione facoltativa (ascolto e canto separati) | #217 | F11 | P1 | L | 4 | S-33, S-39 | divisa |
| S-52 Validazione della misura di tessitura | #218 | F11 | P2 | S | 4 | S-49 | attiva |
| S-53 Range libero e altri tipi di voce | #219 | F11 | P2 | M | 4 | S-49 | attiva |
| S-54 Etichette di ottava su ogni Do | #220 | F12 | P1 | S | 4 | S-07 | attiva |
| S-55 Comandi per cambiare ottava | #221 | F12 | P1 | M | 4 | S-10, S-54 | attiva |
| S-56 Tasti neri a misura di tocco | #222 | F12 | P2 | S | 4 | S-54 | attiva |
| S-57 Lettura live e intervallo con un dito | #223 | F12 | P2 | M | 4 | S-07 | attiva |
| S-58 Nome accessibile e semantica dei tasti del Piano | #224 | F12 | P2 | S | 4 | — | attiva |
| S-59 Nomi musicali degli intervalli composti | #225 | F12 | P2 | S | 4 | — | attiva |
| S-60 Interruttore di sostegno | #226 | F12 | P2 | M | 4 | S-16 | scartata |
| S-61 Rivalutare emivita e aggregazione dell'adattività | #227 | F5 | P2 | S | 5 | S-26 | attiva |
| S-62 Segni e separatori tramite `format.ts` | #228 | F8 | P2 | S | 5 | — | attiva |
| S-63 Canvas dell'Accordatore senza ridisegni a vuoto | #229 | F10 | P2 | S | 5 | — | attiva |
| S-64 Flusso dell'onboarding in un riduttore puro | #230 | F11 | P2 | M | 5 | S-08 | attiva |
| S-65 Tasti del Piano senza ridisegno completo | #231 | F12 | P2 | S | 5 | — | attiva |
| S-66 Un solo descrittore di replay | #232 | F12 | P2 | M | 5 | S-11, S-15 | attiva |
| S-67 Separare `logic/tuner.ts` e `Tuner.tsx` per argomento | #233 | F13 | P2 | M | 5 | S-09 | attiva |
| S-68 Una sola via di riproduzione nel motore | #234 | F13 | P2 | M | 5 | S-16 | attiva |
| S-69 Caricamento differito delle pagine pesanti | #235 | F14 | P2 | M | 5 | — | divisa |
| S-70 Lacune di E2E e CI | #236 | F14 | P2 | M | 5 | — | divisa |
| S-71 Header di modulo e decisioni documentate | #237 | F14 | P2 | M | 5 | S-15, S-67, S-64 | attiva |
| S-72 Foglio degli intervalli personalizzati: stato bloccato leggibile | #238 | F14 | P2 | S | 5 | — | attiva |
| S-73 Statistiche per direzione e grafico scorrevole al tocco | #239 | F14 | P2 | M | 5 | — | attiva |
| S-74 Annunci di stato del canto in una live region persistente | #240 | F14 | P2 | S | 5 | — | attiva |
| S-75 Registro e timbro degli intervalli | #241 | F14 | P2 | M | 5 | — | attiva |
| S-76 Documentare il temperamento equabile | #242 | F14 | P2 | S | 5 | — | attiva |
| S-77 Rivalutare le duplicazioni con Gradi | #243 | F14 | P2 | M | 5 | — | attiva |
| S-78 Una modale non si chiude toccando il suo padding | #244 | F14 | P2 | S | 5 | — | attiva |
| S-79 Correggere lo scroll verticale della home sotto 684 px di altezza (#10) | #245 | F14 | P2 | S | 5 | — | attiva |

## Sotto-storie

- #246 S-15.1 Spostare il flusso di Intervalli in `useIntervalTraining` (nessun cambio di comportamento) (parte di S-15)
- #247 S-15.2 Test dell'hook `useIntervalTraining` (parte di S-15)
- #248 S-16.1 `FakeAudioContext` condiviso (parte di S-16)
- #249 S-16.2 Test unit del motore audio (`engine.test.ts`) (parte di S-16)
- #250 S-26.1 Registro `recent` delle risposte nelle statistiche (parte di S-26)
- #251 S-26.2 Memoria delle confusioni (`confused`) (parte di S-26)
- #252 S-31.1 Test di `points`, `usePlayback` e `useSingRound` (parte di S-31)
- #253 S-31.2 Test di `useLevelSuggestion` (parte di S-31)
- #254 S-33.1 Modello dei livelli: 8 livelli, direzioni, pool e padronanza (parte di S-33)
- #255 S-33.2 Interfaccia dei livelli (9 elementi), onboarding e test (parte di S-33)
- #256 S-38.1 Giudizio esatto di ottava e direzione (logica pura) (parte di S-38)
- #257 S-38.2 Giudizio esatto: integrazione, interfaccia e i18n (parte di S-38)
- #258 S-38.3 Giudizio esatto: E2E (parte di S-38)
- #259 S-51.1 Collocazione: `logic/placement.ts` puro (parte di S-51)
- #260 S-51.2 Collocazione: passo di ascolto (parte di S-51)
- #261 S-51.3 Collocazione: passo di canto (parte di S-51)
- #262 S-69a Caricamento differito delle pagine (`React.lazy`) (parte di S-69)
- #263 S-69b Lingue caricate su richiesta (opzionale, per arrivare al 25%) (parte di S-69)
- #264 S-70.1 CI: audit e controllo di dimensione del bundle (parte di S-70)
- #265 S-70.2 E2E: Piano `@engines`, Accordatore e Onboarding `@layout` (parte di S-70)
