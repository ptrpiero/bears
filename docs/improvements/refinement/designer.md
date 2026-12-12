# Refinement UX/UI: epica #165 (storie di competenza del designer)

Autore: UX/UI designer. Fonti: `stories.md`, `designer.md` (audit), `pm.md`, `CLAUDE.md` ("Layout and UI rules"), codice letto per intero in questa passata: `Exercise.tsx`, `AnswerButtons.tsx`, `SingExercise.tsx`, `RecordBar.tsx`, `SingResult.tsx`, `SingFeedback.tsx`, `Tuner.tsx`, `Piano.tsx`, `Onboarding.tsx`, `Start.tsx`, `IntervalSheet.tsx`, `Settings.tsx`, `Stats.tsx`, `statsParts.tsx`, `HomePager.tsx`, `Modal.tsx`, `OptionSheet.tsx`, `ConfirmDialog.tsx`, `SuggestionBanner.tsx`, `SessionBar.tsx`, `SingAids.tsx`, e di Gradi `FunctionalExercise.tsx` (JSDoc e layout), `FunctionalSingExercise.tsx` (layout), `DegreeRow.tsx`, `FunctionalStats.tsx`. Non modifico `src/` né `stories.md`.

Decisioni del PO rispettate (non riaperte): nessuna migrazione; niente scelta lingua al primo avvio; niente canzoni-riferimento; ordine dei passi dell'onboarding invariato; chiusura del canto dopo 2 s con anello neutro; 8 livelli allineati a Gradi; nessuna libreria nuova; niente didascalie didattiche; ruoli dei colori.

## 0. Metodo, misure e incertezze

**Misurato** (build di produzione `vite preview`, Chromium preinstallato, `locale en-US`, touch, script in scratchpad):

| Misura | Valore |
|---|---|
| Header in esercizio (landscape) | 64 px, contenuto che parte a y = 68 |
| Barra delle schede, portrait | 88 px; header portrait 64 px |
| Area utile esercizio in landscape | 844×390: 322 px; 667×375: 307 px; 568×320: 252 px |
| Esercizio ascolto livello 4 (12 risposte) in landscape oggi | documento 736 px su viewport 390/375, 861 su 320: scrolla |
| Altezza regione `aria-live` del feedback con errore | 90 px a 390 px di larghezza (en, de, fr, pt); 110–132 px a 320 px (con le frasi proposte inserite nel DOM) |
| Contenuto minimo (intrinseco) delle pagine della home | Intervalli ascolto 396, Intervalli canto 452, Gradi 396, Piano 420–475, **Accordatore 520** |

**Calcolato, non renderizzato**: tutte le altezze dei layout nuovi (budget in landscape, §S-02, §S-03) sono somme di parti misurate; vanno verificate dal test E2E, non fidarsi dei px come garanzia. I criteri di accettazione sono sempre bounding box dentro il viewport, non px esatti.

**Non verificato**: lettori di schermo reali (VoiceOver, TalkBack, NVDA), iPhone reale e WebKit, Firefox, tema scuro e palette diverse da `sky` (per i contrasti mi appoggio a `palettes.test.ts`, che verifica `muted` su `bg/surface/surface-2/accent-soft` ≥ 4.5:1 e i grafici ≥ 3:1 in tutte le palette), lunghezze reali di de/fr (stimate: de ≈ +25–35% sull'inglese, fr ≈ +20–30%, pt/es ≈ +15–25%, it ≈ +10–20%).

## 0.1 Convenzioni di questo documento

- Viewport: **P** 390×844, **S** 320×568, **L1** 844×390, **L2** 667×375, **L3** 568×320 (L3: best effort, come in Gradi; le eccezioni sono dichiarate).
- `short-landscape` = variante di `index.css` (`orientation: landscape` e `max-height: 32rem`).
- Token e ruoli come da CLAUDE.md: `accent` azione/selezione/riproduzione; `secondary` voce e progresso dell'utente, mai bottoni né debolezze; `success/danger` solo esito di una risposta o azioni distruttive; neutri per il resto. I tasti del Piano e la striscia restano bianchi/neri in ogni tema: il testo sopra usa colori fissi (`zinc-*`), non `muted`.
- Stringhe: inglese esatto; de/fr come classe di lunghezza (le sei traduzioni vanno nei dizionari con `translations.test.ts` verde). Ogni etichetta che è anche nome di un controllo contiene il testo visibile (WCAG 2.5.3).
- Il target minimo di ogni controllo resta 44 px (eccezione dichiarata solo per i tasti neri, S-56).
- Reduced motion: ovunque compaia un'animazione, con `prefers-reduced-motion` resta solo il cambio di colore (le classi `motion-safe:` / `motion-reduce:animate-none` esistenti).

## 0.2 Elenco riassuntivo delle decisioni

| Storia | Decisione | Nota in una riga |
|---|---|---|
| S-02 | modifica | griglia a due colonne con feedback a sinistra; 4 colonne fino a 12 risposte, **5 colonne** da 13 a 15 (non 4) |
| S-03 | modifica | barra di registrazione non sticky; striscia dei tasti nascosta sotto 22 rem di altezza o con offerta di livello |
| S-20 | modifica | riserva a due livelli: 96 px (≥ 360 px di larghezza) e 136 px (< 360 px) |
| S-21 | modifica | frasi con i due punti, senza articoli (non "una terza maggiore"): niente tabella di generi per 13 intervalli × 6 lingue |
| S-22 | tieni | come i tasti di Gradi (D8): stesso aspetto, stesso doppio tocco |
| S-23 | tieni | `1`–`9`/`0`, `R`, `N`; `aria-keyshortcuts`, nessun testo |
| S-24 | modifica | striscia dentro la scheda della domanda, al posto di titolo e badge dopo la risposta; due contorni che si riempiono mentre suonano |
| S-25 | modifica | icona di ripetizione + etichetta visibile `sing.retry` su due righe se serve; vale anche per il canto di Gradi |
| S-26, S-27 | tieni, **nessuna UI** | nessun segno visibile né annuncio della riproposta |
| S-28 | tieni | seconda riga nella scheda "Per intervallo", `muted`, da 2 confusioni |
| S-32 | tieni, solo canto | mini-misuratore in `secondary` + testo, da 5 tentativi |
| S-34 | tieni | chip direzione nascosto con livello numerato, anche nelle Impostazioni |
| S-36 | tieni | suggerimento = abbreviazioni (≤ 6) o conteggio, più l'asse del livello |
| S-37 | tieni | semitoni visibili solo con al massimo 8 risposte |
| S-40 | tieni | riga "You sang: {name}." sotto il titolo del risultato |
| S-43 | tieni | gruppo "Note names" dentro il fieldset Lingua, 2 opzioni |
| S-44 | modifica | nome accessibile del pulsante; stato "stale" senza opacità; scia a riposo al 40% con reduced motion |
| S-45 | tieni, modifica | un solo controllo: bordone (toggle) con perno del bersaglio; disabilitato senza nota rilevata |
| S-47 | tieni (P2, serve conferma PO) | cursore con − e + nel fieldset Sound |
| S-48 | tieni | regione `status` sr-only sempre montata; controllo "Choose by hand" |
| S-51 | tieni | prova unica, ascolto poi canto, da un pulsante nel passo Livello; nessun esito mostrato durante la prova |
| S-53 | modifica | niente nuove voci nelle schede; l'intervallo misurato diventa la scheda "My range"; estremi a mano in un foglio |
| S-54 | modifica | etichette in `zinc-600`, non `muted` (fallisce su bianco in tema scuro); bordo sul Do di riferimento |
| S-55 | tieni | due pulsanti freccia + tasti fisici `Z`/`X`; il Do di riferimento si sposta |
| S-56 | **scarta la misura, eccezione documentata** | neri 26×268 px: WCAG 2.5.8 soddisfatto; 44 px di larghezza impossibili con bianchi da 44 px |
| S-57 | tieni | regione `status` e regola "due pressioni entro 1 s" |
| S-58 | tieni | via il nome dalla `section`, via `aria-pressed` |
| S-60 | **scarta** | duplica S-57, la riga dei comandi è già piena a 320 px |
| S-72 | tieni | `aria-disabled`, bordo tratteggiato, annuncio sr-only |
| S-73 | modifica | filtro direzione a icone dentro la scheda; grafico `touch-pan-y` |
| S-74 | tieni | una sola regione persistente, messaggi visivi `aria-hidden` |
| S-78 | tieni | chiusura solo se pressione e rilascio sono fuori dal rettangolo del dialogo |
| S-79 | **riproducibile**, la storia diventa correzione | il documento scrolla sotto 684 px di altezza (causa: Accordatore, 520 px) |

---

# Parte A. Layout e feedback dell'esercizio di ascolto

### S-02 Esercizio di ascolto utilizzabile in landscape corto

**Decisione.** Tieni, **modifica** dei criteri: lo schema è quello di Gradi (due colonne `minmax(0,5fr) | minmax(20.75rem,7fr)`), con due differenze necessarie. (1) Il feedback va nella colonna **sinistra** (sotto la scheda della domanda), non a destra: a destra non c'è altezza per tre righe di risposte, il feedback e Avanti (verificato con i budget qui sotto). (2) Da 13 risposte in su le colonne sono **5**, non 4: 4 colonne × 4 righe non entrano a 375 px con il banner di suggerimento. Il numero massimo atteso è 15 (12 intervalli + M9, m10, M10 di S-35); se il musicologo ne fissa di più si passa a 6 colonne (richiesta in §Z).

**Specifica UI definitiva.**

Struttura (landscape corto; il portrait non cambia tranne il feedback di S-20). I figli diretti della `section` restano nell'ordine DOM attuale per non toccare ordine di tabulazione e di lettura: SessionBar, banner, scheda domanda, risposte, feedback, Avanti/Salta. In landscape la `section` diventa una griglia con posizionamento esplicito (come Gradi con l'offerta), righe `auto 1fr auto` senza banner e `auto auto 1fr auto` con banner:

| Elemento | Colonna | Riga |
|---|---|---|
| Banner (se c'è) | 1 / -1 | 1 |
| SessionBar | 1 | 1 (senza banner) o 2 |
| Scheda domanda | 1 | `1fr` |
| Feedback (regione `aria-live`) | 1 | ultima |
| Risposte | 2 | tutte le righe tranne l'ultima |
| Avanti / Salta | 2 | ultima |

- `gap-x-5`, `gap-y-2`, `py-2`. Nessun gradiente sticky in landscape (il blocco in basso è `static`).
- Scheda domanda: `py-2`. Il pulsante Riascolta è un cerchio `size-16` (64 px) con l'etichetta sotto (`text-sm`); con `short-landscape:max-[36rem]:sr-only` sul testo come in Gradi, sotto 36 rem di larghezza badge e titolo sono `sr-only`. **Con il banner** il titolo, il badge e l'etichetta del pulsante sono `sr-only` e il cerchio è `size-12` (48 px).
- Risposte: `role="group"`, griglia con `auto-rows-fr`, `gap-1.5`, ogni risposta `min-h-11` (44 px), `px-1`, le righe si dividono l'altezza libera. Colonne per numero di risposte (solo in `short-landscape`): fino a 12 → 4 colonne; da 13 a 15 → 5 colonne e la colonna destra diventa `minmax(22rem,7fr)` (5 colonne da 67 px: etichette in `text-sm`). Al massimo 3 righe in ogni caso (4×3 = 12, 5×3 = 15). Le celle vuote dell'ultima riga restano vuote (niente `col-span`).
- Etichetta della risposta: solo l'abbreviazione (`font-display text-lg`; `text-sm` a 5 colonne). La riga dei semitoni c'è solo con al massimo 8 risposte (regola di S-37) e, in landscape, solo se le righe sono almeno 2 su 4 colonne (cioè ≤ 8: altezza della riga ≥ 52 px).
- Feedback: scheda con `min-h-[5.5rem]` (88 px); sotto 21 rem di altezza (L3) la frase "You chose…" diventa `sr-only` (resta annunciata) e il `min-h` scende a 4.5 rem (72 px).
- Avanti / Salta: `min-h-13` (52 px), in basso a destra.
- Focus order = ordine DOM: Home, [banner: Accetta, Resta], Riascolta, risposte (ordine crescente), Salta/Avanti. Dopo la risposta il focus va su Avanti (invariato; S-04 lo porta su Riascolta a ogni nuovo round).

Budget calcolati (area − `py-2` 16 px). Colonna destra = risposte + 8 + Avanti 52; con banner −60 px:

| | L1 844×390 | L2 667×375 | L3 568×320 |
|---|---|---|---|
| Area utile | 322 | 307 | 252 |
| Destra, senza banner | 246 (servono 140 per 3 righe) | 231 | 176 |
| Destra, con banner | 186 | 171 | 116 |
| Sinistra: SessionBar 44 + feedback 88 + 16 di gap | 148 → scheda 158 (servono 104) | 143 | 132 (feedback 72) → 104 (servono 64) |

Eccezione dichiarata: a L3 **con** il banner la colonna destra (116) non basta per 3 righe da 44 px e la sinistra non basta per la scheda: il documento può scorrere e Avanti resta raggiungibile (come Gradi, che documenta lo stesso caso).

Reduced motion: nessun cambio (le animazioni `animate-rise`, `animate-pop`, `animate-shake` hanno già `motion-reduce:animate-none`).

**Criteri di accettazione (sostituiscono i quattro della storia).**
- Dato L1 e L2, con il livello 1 (3 risposte), il livello massimo (12 e 15 risposte), prima e dopo una risposta giusta e una sbagliata, con e senza banner, quando apro l'esercizio, allora `document.documentElement.scrollHeight <= innerHeight` e Riascolta, ogni risposta, il feedback e Salta/Avanti hanno il bounding box dentro il viewport.
- Dato lo stesso scenario, allora ogni risposta è alta almeno 44 px e larga almeno 44 px, e Salta/Avanti almeno 52 px di altezza.
- Dato un livello con 9–12 risposte, allora le colonne sono 4; con 13–15, 5 (si misura il numero di valori distinti di `x` dei bounding box); mai più di 3 righe.
- Dato L3 senza banner (livello 1 e 12 risposte), allora nessuno scroll e tutti i controlli dentro il viewport; con il banner è ammesso lo scroll del documento, Avanti raggiungibile.
- Dato P e S, allora il layout è quello di oggi (griglie e ordine invariati) salvo l'altezza riservata del feedback (S-20).
- Dato il DOM, allora l'ordine dei controlli focalizzabili con Tab è quello elencato sopra in tutti i viewport.
- E2E `@landscape` (L1, L2) + una prova a L3, `--repeat-each=3`; il test del livello a 15 risposte dipende da S-35 (prima di S-35 si prova con 12 e con un set personalizzato di 13–15 intervalli se `IntervalSheet` lo consente).

---

### S-03 Esercizio di canto senza scroll in landscape corto

**Decisione.** Tieni, specificata. Oggi `scrollHeight` 420 a L1 perché la barra di registrazione è `sticky` con `pt-4 pb-3` attorno a un pulsante da 80 px più la corsia `min-h-36`. Si segue lo schema di Gradi Sing (già con griglia a due colonne): la barra diventa parte della colonna destra.

**Specifica UI definitiva.**
- `section`: `short-landscape:grid grid-cols-2 gap-x-4 gap-y-2 py-2`; SessionBar in riga 1 su 2 colonne; con il banner il banner occupa la riga 2 su 2 colonne (`beside`: testo e pulsanti affiancati come in Gradi).
- Colonna sinistra: la scheda attuale (`py-3`, `gap-2`). Il pulsante "Hear the note" è `size-14` (56 px). Stelle e suggerimenti restano nella riga con bordo superiore (`pt-2`).
- Colonna destra, dall'alto: corsia guida o anello della voce (`flex-1`, `min-h-16` = 64 px; in landscape oltre ai 16 rem solo se c'è spazio), poi `RecordBar` **non sticky** (`short-landscape:static`, `pt-0`, `pb-0`, senza gradiente). Il pulsante di registrazione è `size-16` (64 px) con l'anello di tenuta `-inset-2` (box 80 px); "Skip" a destra, `min-h-12`.
- Messaggio del microfono / "I can't hear you": riga `text-xs`, nel flusso sopra il pulsante; la corsia assorbe la differenza di altezza (è l'unico elemento che si restringe).
- Risultato: `SingResult` occupa `flex-1` della colonna destra, `RecordBar` sotto con **Riprova** (S-25) e **Avanti** (`min-h-13`, 52 px). Dentro il risultato: titolo con Confronta affiancato (come oggi, `grid-cols-[1fr_auto]`), la riga "You sang…" (S-40, `text-sm`), `CentsGauge`, `KeyStrip` (`h-16`).
- `KeyStrip` nel risultato: nascosta quando l'altezza del viewport è sotto 22 rem (352 px: L3) **o** quando c'è il banner di suggerimento (il banner compare proprio dopo un round risolto, cioè con il risultato a vista). Regola CSS: `[@media(max-height:22rem)]:hidden`; con il banner la classe `hidden` condizionale in landscape.

Budget calcolati: colonna destra = area − 16 (`py-2`) − SessionBar 44 − gap 8: L1 254, L2 239, L3 184. In registrazione: pulsante + anello 80, messaggio 20, due gap 16 → corsia 138 / 123 / 68 (≥ 64 ✓). Risultato: Avanti 52 + gap 8 → card 194 / 179 / 124; la card con strip richiede ≈ 176 (titolo 32 + riga cantata 20 + gauge 12 + strip 64 + 3 gap 24 + padding 24); senza strip ≈ 104. Con il banner (−60): card 134 / 119 / 64 → senza strip ✓ a L1 e L2; a L3 con il banner c'è l'eccezione dichiarata (scroll ammesso, Avanti raggiungibile).

Reduced motion e focus: invariati; il focus va su Avanti alla risoluzione (esiste) e sul pulsante "Hear the note" a ogni round (S-04).

**Criteri di accettazione (aggiuntivi).**
- Dato L1 e L2, prima, durante e dopo una registrazione (hit, miss, "non ti sento") e con il banner, allora `scrollHeight <= innerHeight`.
- Dato il risultato, allora Riprova, Avanti, Confronta, "Hear the note" e le stelle hanno il bounding box dentro il viewport.
- Dato L1 e L2 senza banner, allora la strip dei tasti è visibile; dato L3 o il banner, allora non lo è e nessun altro elemento cambia ordine.
- Dato P e S, allora il layout non cambia (salvo S-25 e S-40).
- Dato L3 senza banner, allora nessuno scroll nelle tre fasi.

---

### S-20 Altezza del feedback stabile prima e dopo la risposta

**Decisione.** Tieni, modifica: serve una riserva a due livelli perché la larghezza cambia le righe. Misurato: 90 px dopo un errore a 360+ px di larghezza; 110–132 px a 320 px con le frasi di S-21 (fr nel caso peggiore).

**Specifica UI definitiva.**
- La riserva vale per tutta la scheda del feedback, non solo per la regione `aria-live`: il contenitore esterno (oggi il segnaposto `min-h-15` e la scheda `rounded-2xl p-3 pr-4`) ha `min-h-24` (96 px) e, sotto 360 px di larghezza, `min-h-34` (136 px). La scheda risposta e il segnaposto hanno **lo stesso** `min-h`; la scheda centra verticalmente il contenuto.
- In landscape corto: `min-h-[5.5rem]` (88 px), sotto 21 rem di altezza 72 px con "You chose" `sr-only` (vedi S-02).
- La riga "You chose…" resta `block text-sm text-muted` (non più `opacity-80`: `muted` è già verificato ≥ 4.5:1).
- Il pulsante Avanti non si sposta tra Salta e Avanti (stessa posizione, `min-h-16` in portrait).

**Criteri di accettazione (sostituiscono).**
- Dato l'esercizio di ascolto, quando misuro l'altezza del contenitore del feedback (la regione `aria-live` e, separatamente, il suo genitore con bordo) prima della risposta, dopo una risposta giusta e dopo una sbagliata (con "You chose" a capo), allora sono identiche (tolleranza 0 px) a P e a S, in en e de (fr in un test unico a S).
- Dato lo stesso scenario, allora `y` del pulsante Avanti/Salta è identico prima e dopo la risposta (tolleranza 0 px).
- Dato L1 e L2, allora l'altezza del feedback è identica prima e dopo.
- Test: E2E `@layout` (en, de; 320 e 390), componente per le classi `min-h`.

---

### S-21 Frasi del feedback come in Gradi

**Decisione.** Tieni, **modifica la forma delle frasi**. L'esempio della storia ("Era una terza maggiore, discendente.") richiede un articolo con genere e elisione per ciascuno dei 13 intervalli in sei lingue (it: una terza / un'ottava / un tritono; de: eine große Terz / ein Tritonus; fr: une tierce / un triton): nuove chiavi per intervallo e un rischio di errore alto. Adotto la forma con i due punti, senza articoli, che il dizionario già usa in parte (de, es, fr per `chosen`) e che è una frase completa che termina con il punto. Il nome del dizionario è già in maiuscola iniziale, corretta dopo i due punti.

**Specifica UI definitiva** (stringhe; de/fr come lunghezza):

| Chiave | en | it | de | fr | es | pt |
|---|---|---|---|---|---|---|
| `exercise.was` | `It was: {name}, {direction}.` | `Era: {name}, {direction}.` | `Das war: {name}, {direction}.` | `C’était : {name}, {direction}.` | `Era: {name}, {direction}.` | `Era: {name}, {direction}.` |
| `exercise.chosen` | `You chose: {name}.` | `Hai scelto: {name}.` | `Deine Wahl: {name}.` | `Tu as choisi : {name}.` | `Tu respuesta: {name}.` | `Você escolheu: {name}.` |

- `{direction}` resta il valore di `direction.*` (minuscolo: "ascending", "descending", "harmonic"); non ci sono parentesi.
- Nel DOM: la prima frase è nel `<p>` principale dopo il verdetto in grassetto; la seconda in un `<span class="block">` (come oggi), così la regione `aria-live` legge "Not quite. It was: Major third, descending. You chose: Octave." (due frasi con il punto).
- Lunghezze: en 36–50 caratteri per la prima frase con il nome più lungo ("Perfect fourth"); de ≈ 52, fr ≈ 52 (con spazio sottile prima dei due punti). A 320 px la prima frase va a capo su due righe al massimo; la seconda su una o due. L'altezza riservata di S-20 le contiene.
- Gli spazi sottili ` ` si mantengono dove il dizionario li ha già; nessun `nowrap` forzato.

**Criteri di accettazione (sostituiscono).**
- Dato un errore in ognuna delle sei lingue, quando la live region annuncia il feedback, allora il testo termina con il punto per entrambe le frasi, senza parentesi.
- Dato `translations.test.ts`, allora chiavi e segnaposto (`{name}`, `{direction}`) coincidono in tutte le lingue.
- Dato de e fr a 320 px, allora la scheda non supera l'altezza riservata di S-20 e il testo non esce dalla scheda (nessun `scrollWidth > clientWidth`).
- Dato un'interazione corretta, allora "Correct! It was: Major third, ascending." (una sola frase dopo il verdetto).

---

### S-22 Confronto sonoro dopo la risposta (ascolto)

**Decisione.** Tieni. Copio il comportamento dei tasti di Gradi (D8), compresa la regola del doppio tocco, per parità e per riuso del modello di stato.

**Specifica UI definitiva.**
- Prima della risposta nulla cambia. Dopo la risposta tutti i pulsanti restano abilitati (`disabled` non c'è più) e il gruppo si chiama `answers.compare`: en **"Listen to the intervals"** (it "Ascolta gli intervalli", de "Höre die Intervalle" ≈ 19, fr "Écoute les intervalles" ≈ 22, es "Escucha los intervalos", pt "Ouça os intervalos").
- Stati dopo la risposta (stesse classi e semantica di `DegreeRow`):
  - **corretto**: `border-success`, icona `CheckIcon` in alto a destra (`text-success`), animazione `animate-pop` (con `motion-reduce:animate-none`); suffisso sr-only esistente `answers.correctSuffix`.
  - **scelto e sbagliato**: `border-danger`, `CrossIcon`, `animate-shake`; suffisso `answers.wrongSuffix`.
  - **altri**: `border-line text-muted`, **nessuna opacità**; la riga dei semitoni (se c'è) usa `text-muted`, non `opacity-80`. Hover/active come i tasti idle (`hover:border-accent hover:bg-accent-soft active:scale-[0.97]`).
  - **in riproduzione** (`aria-current="true"` sul tasto acceso, non annunciato): `border-accent-strong bg-accent-soft text-accent-text`; sui due tasti con esito resta il bordo `success`/`danger` e si aggiunge `ring-2 ring-accent-strong ring-inset` (come `LIT_OUTCOME`). Il passaggio di colore ha transizione solo con `motion-safe`.
- Il tocco suona quell'intervallo con la nota di partenza e la direzione della domanda; non cambia statistiche né punteggi adattivi (nessun `onAnswer`). Il secondo click di un doppio tocco sul tasto con cui si è risposto (`event.detail > 1`) è ignorato, come in Gradi.
- Con autoPlay acceso e un errore suona l'intervallo giusto, e il suo tasto si accende; l'intervallo scelto solo a richiesta. Con autoPlay spento non suona nulla da solo.
- Riascolta (la scheda domanda) suona l'intervallo giusto come oggi e spegne un confronto in corso (una sola riproduzione alla volta; un tocco durante la riproduzione la sostituisce, come `usePlayback`).
- Il focus resta su Avanti. Un nuovo round, Home, Avanti e il background fermano la riproduzione.
- Richiesta all'engineering: se la nota di arrivo di un intervallo scelto esce dai limiti di `logic/question.ts`, la coppia si traspone di un'ottava dentro i limiti (preferendo spostare verso il centro del registro).

**Criteri di accettazione (aggiuntivi).**
- Dato il gruppo dopo la risposta, allora ogni pulsante non è `disabled`, il gruppo ha il nome `answers.compare` e `getComputedStyle(...).opacity === '1'` su ogni pulsante e ogni testo.
- Dato un tocco su un pulsante "altro", allora `engine.playInterval` è chiamato con `startMidi` della domanda, l'intervallo toccato e la direzione della domanda; `stats` e `adaptive` non cambiano; il pulsante ha `aria-current="true"` finché suona.
- Dato un tocco doppio (`detail: 2`) sul pulsante con cui ho risposto, allora suona una sola volta.
- Dato un errore con autoPlay acceso, allora suona il giusto e quello scelto no; il focus è su Avanti.
- Dato `palettes.test.ts`, allora il testo `muted` su `surface` è già verificato ≥ 4.5:1 per ogni palette (nessun test nuovo di contrasto).
- E2E con il motore reale: toccare un pulsante dopo la risposta non produce errori CSP né pagine in errore.

---

### S-23 Scorciatoie da tastiera nell'esercizio

**Decisione.** Tieni, con la mappa esatta qui sotto. Gestore sul `section` (non su `window`), attivo solo con il focus dentro l'esercizio (WCAG 2.1.4), come Gradi. Modulo neutro in `src/logic/` (confine D18). Nessun testo in UI: ogni controllo espone `aria-keyshortcuts` (attributo, non parola visibile).

**Specifica UI definitiva (mappa).** Si legge `event.key` e, in alternativa, `event.code` (una tastiera AZERTY dà simboli sulle cifre senza Maiusc; layout non latini perdono le lettere):

| Contesto | Tasto | Azione | `aria-keyshortcuts` su |
|---|---|---|---|
| Ascolto, prima della risposta | `1`…`9` (anche tastierino) | risponde con l'N-esima risposta nell'ordine mostrato (crescente) | la risposta ("1" … "9") |
| | `0` | decima risposta | la decima ("0") |
| | `R` | Riproduci / Riascolta | Riascolta ("R") |
| | `N` | Salta questa domanda | Salta ("N") |
| Ascolto, dopo la risposta | `1`…`9`, `0` | confronto: suona quell'intervallo (S-22), nessun punteggio | come sopra |
| | `R` | riascolta l'intervallo giusto | Riascolta ("R") |
| | `N` | Avanti | Avanti ("N") |
| Canto, prima | `R` | registra | Registra ("R") |
| Canto, in registrazione | `R` | ferma (come "Done") | ("R") |
| Canto, dopo il risultato | `R` | Riprova | Riprova ("R") |
| Canto | `N` | Avanti / Salta | ("N") |

Le risposte oltre la decima (livelli con 11–15 risposte) si raggiungono con Tab. Nessuna scorciatoia scatta con Ctrl, Meta o Alt, con un tasto tenuto premuto (`event.repeat`), con `defaultPrevented`, se il bersaglio è in `input, textarea, select, dialog, [contenteditable]`, né se `R` non può registrare (`canRecord` falso: richiesta permesso in corso, microfono non supportato). Barra spaziatrice e Invio restano quelli nativi dei pulsanti. Con il focus sul pulsante "Sing" nulla cambia: i tasti si sentono quando il focus è dentro la `section`.

Perché `N` anche in ascolto: la storia lo prevede solo nel canto; l'asimmetria costringerebbe a ricordare due mappe. Il rischio (saltare una domanda per errore) è identico a un tocco su "Salta", che non chiede conferma.

**Criteri di accettazione (aggiuntivi).**
- Dato il focus sul pulsante Riascolta, quando premo `2`, allora risponde la seconda risposta; con `0` risponde la decima se esiste; con `R` suona.
- Dato il focus fuori dall'esercizio (su `body`, header, scheda Settings aperta) o un dialogo aperto, allora nessuna scorciatoia scatta.
- Dato `Ctrl+R` o `Meta+1`, allora non scatta nulla e il browser agisce.
- Dato AZERTY simulato (`key: '&', code: 'Digit1'`), allora `1` risponde la prima risposta.
- Dato il canto, `R` avvia e ferma la registrazione e `N` avanza; con il permesso in corso `R` non fa nulla.
- Dato il DOM, allora gli `aria-keyshortcuts` sono presenti e nessun testo di istruzioni compare in UI.
- Test: componente (ogni esclusione, prima e dopo la risposta), unit del modulo neutro (mappa cifra → indice).

---

### S-24 Striscia di tasti che si accende durante la riproduzione

**Decisione.** Tieni, **modifica la posizione e i due stati**. Mettere la striscia nel feedback o sotto la scheda costringerebbe a riservare 64–96 px che prima della risposta resterebbero vuoti (peggio per S-20 e per i 320 px). Dopo la risposta la striscia prende il posto del blocco titolo + badge nella scheda della domanda (stessa area, stessa altezza: nessun salto), accanto al pulsante Riascolta che resta dov'è.

**Specifica UI definitiva.**
- Posizione: dentro la scheda domanda, a sinistra del pulsante Riascolta, al posto di badge e titolo; prima della risposta si vedono badge e titolo, dopo la striscia. Il titolo `<h2 id="exercise-title">` resta nel DOM `sr-only` dopo la risposta (la `section` è `aria-labelledby`). Larghezza = lo spazio del blocco titolo (≈ 222 px a P, 130 px a S), altezza `h-14` (56 px) = altezza del blocco titolo + badge.
- L'estensione è quella di `stripRange([start, end])` con i parametri di default (margine 2, almeno 8 tasti bianchi), gli stessi del risultato del canto: i tasti bianchi si dividono la larghezza (`flex-1`), anche a S (≈ 130 px, tasti da ≈ 13 px: è un disegno `aria-hidden`, non un bersaglio di tocco). Nessuna interruzione: la finestra copre sempre entrambe le note (al massimo 15 semitoni + margine).
- Landscape: la striscia è nascosta con `[@media(max-height:26rem)]:hidden` (416 px: L1, L2, L3); tra 416 e 512 px resta e prende lo spazio del titolo; sopra si usa la forma di portrait.
- Stati dei due tasti (partenza, arrivo), tutti i colori sono token: tasto bianco `bg-white` e nero `bg-zinc-900` come `KeyStrip`:
  - a riposo (dopo la risposta, nessuna nota che suona): entrambi i tasti hanno solo il **contorno** `ring-3 ring-inset ring-accent-key` (in 3:1 con bianco e nero secondo `palettes.test.ts`); nessun tasto è pieno;
  - mentre una nota suona: il suo tasto si **riempie** `bg-accent-key`; la partenza si accende quando parte la prima nota, l'arrivo quando parte la seconda (in sequenza per melodici, insieme per armonici); dopo la fine tornano al contorno;
  - nessun `success`, `danger` né `secondary` sulla striscia (la nota cantata non esiste in ascolto).
- Reduced motion: solo il riempimento a scatto (nessuna transizione); con movimento consentito `transition-colors duration-100`.
- Nome accessibile: la striscia è `aria-hidden="true"` (il feedback già dice l'intervallo; evitiamo un secondo annuncio). Gli accensioni sono scandite dai timer di `highlightPlan` come in Gradi (mai per frame), con la stessa scadenza di `usePlayback`: nessun tasto si accende prima che la nota arrivi all'altoparlante (richiesta all'engineering: stesso modello di `sounding` di Gradi).
- `KeyStrip` si sposta in un modulo neutro di `src/components/` (resta l'uso del canto con le tre note) e accetta un prop `lit: readonly number[]` per i tasti accesi.

**Criteri di accettazione (aggiuntivi).**
- Dato un esercizio prima della risposta, allora la striscia non esiste e badge e titolo sono visibili; dato dopo la risposta, allora la striscia c'è, il titolo è `sr-only` e l'altezza della scheda è invariata (tolleranza 0 px).
- Dato che nessuna nota suona, allora nessun tasto ha `bg-accent-key` pieno; quando suona la partenza ne ha uno solo, poi solo l'arrivo; per un intervallo armonico entrambi insieme.
- Dato `prefers-reduced-motion: reduce`, allora nessuna transizione e nessuna animazione sui tasti (solo il colore cambia).
- Dato L1, L2 o L3, allora la striscia non è visibile.
- Dato il DOM, allora nessuna classe `success`, `danger`, `secondary` nella striscia.
- Test: componente (accensioni con `playing`), unit del calcolo dell'intervallo di tasti.

---

### S-25 "Riprova" nel canto con icona e etichetta propria

**Decisione.** Tieni, **modifica**: un'etichetta visibile breve distinta dal nome accessibile non è ammessa (WCAG 2.5.3: il nome deve contenere il testo visibile). Quindi l'etichetta visibile è `sing.retry` intera, su due righe se serve. L'etichetta lunga di de ("Noch mal versuchen") e pt ("Tentar de novo") va a capo senza troncarsi. Il componente `RecordBar` è condiviso con Gradi Sing: la modifica vale anche lì (parità; non è un conflitto con D18 perché `RecordBar` è già neutro).

**Specifica UI definitiva.**
- Il pulsante occupa la sinistra della riga con Avanti: icona `ReplayIcon` (`text-2xl`, `text-accent-text`) a sinistra e testo a destra, `text-sm font-semibold leading-tight text-balance`, fino a due righe; `min-h-16` (landscape corto `min-h-13`), `min-w-16`, `px-3`, `max-w-[45%]`, bordo `border-line bg-surface`, hover `border-accent`. Niente `title` (non c'è tooltip al tocco; il nome è già visibile). Avanti prende il resto (`flex-1`).
- Stringhe: nessuna chiave nuova (`sing.retry`: en "Try again", it "Riprova", de "Noch mal versuchen" ≈ 18 caratteri su due righe, fr "Réessayer", es "Reintentar", pt "Tentar de novo").
- Focus order: Riprova, Avanti (il focus iniziale resta su Avanti, esistente).
- Reduced motion: nessuna animazione sul pulsante.

**Criteri di accettazione (sostituiscono).**
- Dato il risultato di un tentativo, allora il pulsante ha il testo visibile e il nome accessibile entrambi `sing.retry`, un'icona diversa dal microfono, almeno 44 px di altezza e 64 px di larghezza.
- Dato 320 px in en, de e pt, allora `scrollWidth <= clientWidth` del pulsante e il testo non è troncato (nessun `text-overflow`).
- Dato Gradi Sing, allora lo stesso pulsante compare e i test della storia di Gradi continuano a trovarlo per nome.
- Test: componente (nome, icona assente di `MicIcon`), E2E `@layout` a 320 px in en e de.


---

# Parte B. Memoria degli errori, livelli, canto

### S-26 Salvare la risposta data e la matrice delle confusioni

**Decisione.** Tieni; **nessuna UI**. Per il designer la storia è chiusa con un vincolo: la memoria agisce solo sulla frequenza degli item (già così) e non produce alcun segno visibile né annuncio.

**Specifica UI definitiva.** Nessun elemento nuovo. Un intervallo riproposto "a breve" non ha badge, icona, colore, messaggio né annuncio: per l'utente è una domanda come le altre. La memoria è mostrata solo in S-28 (statistiche).

**Criteri di accettazione (aggiuntivi).**
- Dato un round riproposto per confusione, allora il DOM e la live region sono identici a un round normale (stessi nodi, stesse classi).
- Dato il reset delle statistiche, allora anche la memoria sparisce e S-28 non mostra più la riga.

---

### S-27 Riproposta ravvicinata delle coppie confuse

**Decisione.** Tieni; **nessuna UI**, stessa regola di S-26.

**Specifica UI definitiva.** Nessuna.

**Criteri di accettazione (aggiuntivi).** Dato un errore, allora il round successivo non mostra alcun indicatore della riproposta (nessun nodo nuovo, nessun testo in `aria-live`).

---

### S-28 "Confuso con" nelle statistiche

**Decisione.** Tieni, specificata. La riga compare solo con almeno 2 scambi dello stesso intervallo con lo stesso altro intervallo (un errore isolato è rumore e farebbe sembrare una debolezza ciò che è un tocco sbagliato). Richiesta al musicologo: confermare la soglia di 2 (vedi §Z).

**Specifica UI definitiva.**
- Nella scheda "By interval" (`Stats.tsx`), ogni `li` ha oggi tre colonne `[4.5rem_1fr_2.75rem]`. La riga nuova è una seconda riga nel `li` (`col-start-2 col-span-2`), `text-xs text-muted`, che va a capo se serve; compare solo se la soglia è raggiunta.
- Testo: `stats.confused` en **"Mixed up with {name}"**, con `{name}` l'abbreviazione dell'altro intervallo (`intervalShort`, la stessa che l'utente vede nel proprio elenco). de ≈ "Verwechselt mit {name}" (22 car.), fr ≈ "Confondu avec {name}" (20). Nessun simbolo, nessuna icona.
- Colori: `text-muted` (≥ 4.5:1 su `surface`, verificato da `palettes.test.ts`); mai `danger`, `secondary` o `accent`.
- Accessibilità: il `li` ha già `aria-label` con il nome completo; con la riga l'etichetta diventa "{name}: {correct} of {n}. Mixed up with {other full name}." (il nome completo `intervalName`, due frasi con il punto); i figli restano `aria-hidden`.
- Il tipo di pratica: in Listen (risposta scelta). In Sing non esiste (nessuna "risposta scelta"): la riga della tendenza è S-32.
- Reduced motion, landscape: nessuna differenza (è testo statico in un foglio che scorre).

**Criteri di accettazione (aggiuntivi).**
- Dato un intervallo con almeno 2 scambi con M6, allora il suo `li` contiene "Mixed up with M6" in `muted`; con un solo scambio o nessuno, allora la riga non c'è.
- Dato lo stesso `li`, allora `aria-label` contiene il nome completo dell'altro intervallo e termina con il punto.
- Dato `getComputedStyle`, allora il colore del testo è quello di `--muted` e nessun elemento della riga ha classe `danger` o `secondary`.
- Dato de a 320 px, allora la riga va a capo senza uscire dalla scheda (`scrollWidth <= clientWidth`).

---

### S-32 Tendenza d'intonazione per intervallo nelle statistiche

**Decisione.** Tieni, **solo in Sing**. Il colore `secondary` è ammesso perché la misura è la voce dell'utente (come il punto della corsia e del tuner). Mai `success`/`danger`.

**Specifica UI definitiva.**
- Seconda riga del `li` (come S-28), solo nella pratica Sing e solo con almeno 5 tentativi per l'intervallo (soglia da confermare al musicologo, §Z). Contenuto da sinistra: un **mini-misuratore** `h-2 w-20` (`rounded-full bg-surface-2`): una tacca centrale `w-0.5 bg-accent-strong`, una banda `bg-secondary/25` larga ±deviazione standard, un punto `size-2.5 bg-secondary` nella posizione della media (scala ±30 cent, tagliata ai bordi, formula di `gaugePosition`); poi il testo `text-xs text-muted`.
- Testo (`stats.tend.*`, il valore è la media assoluta arrotondata, `format.ts`): flat **"Tends flat · {n} cents"**, sharp **"Tends sharp · {n} cents"**, centrata **"Close to the note"**. Etichette de/fr ≈ 24/22 caratteri. La soglia di "centrata" è ±5 cent (richiesta al musicologo, §Z).
- Il misuratore è `aria-hidden`; la riga è letta nell'`aria-label` del `li`: "{name}: {points} of {max} stars. Tends flat, 8 cents." (la stabilità non ha testo: è solo la larghezza della banda; il lettore sente la media).
- Reduced motion: nessuna animazione.

**Criteri di accettazione (aggiuntivi).**
- Dato un intervallo con almeno 5 tentativi e media −8 cent, allora la riga mostra "Tends flat · 8 cents" e il punto sta a sinistra della tacca; con media +8, a destra e "Tends sharp".
- Dato meno di 5 tentativi, o la pratica Listen, allora la riga non c'è.
- Dato il DOM, allora nessuna classe `success`/`danger` nella riga; il punto usa `bg-secondary`, la tacca `bg-accent-strong`.

---

### S-34 La direzione la decide il livello (ascolto)

**Decisione.** Tieni.

**Specifica UI definitiva.**
- Start (Listen): con un livello numerato il chip della direzione è **nascosto** (come oggi in Sing); con "Custom" resta. Regola: `showMode = level === 'custom'` per tutte e due le pratiche (oggi in Listen è sempre `true`).
- Impostazioni: il fieldset "Direction" segue la stessa regola (`showMode` in `Settings.tsx` è già funzione di pratica e livello: va allineato).
- Badge dell'esercizio (`Exercise.tsx`): oggi "Ascending · Level 1"; con un livello numerato diventa solo "Level 1"; con "Custom" resta "{direction} · Custom". L'icona di direzione `ModeIcon` si mostra solo con "Custom".
- La direzione del livello si legge nel suggerimento del foglio dei livelli (S-36) e non in un testo nuovo.
- Il livello 1 è solo ascendente per ogni utente nuovo: l'onboarding e `levelsForExperience` non scrivono più `mode`.

**Criteri di accettazione (aggiuntivi).**
- Dato un livello numerato, allora in Start non c'è il chip della direzione e nelle Impostazioni non c'è il fieldset "Direction"; dato "Custom", allora ci sono.
- Dato il badge, allora per un livello numerato non contiene il nome della direzione.
- Test: componente (Start, Settings, Exercise).

---

### S-36 Il selettore di livello mostra gli intervalli

**Decisione.** Tieni, **modifica**: per otto livelli, dove i livelli 5–8 hanno gli stessi 12 intervalli e cambiano un asse, il suggerimento deve dire anche l'asse, altrimenti 4 righe su 8 sono indistinguibili ("12 intervals"). Il formato è lo stesso del foglio dei livelli di Gradi (`levelDegreesHint` + una parola per il registro).

**Specifica UI definitiva.**
- Formato del suggerimento (un solo `hint`, `text-sm`, può andare a capo su due righe; mai troncato): `{intervalli}` oppure `{intervalli} · {asse}`.
- `{intervalli}`: le abbreviazioni (`intervalShort`) separate da spazi se sono al massimo 6; altrimenti il conteggio `start.intervalCount` ("8 intervals"). Con la tabella ipotizzata da S-33: L1 "M3 P5 Octave" (3), L2 "m3 M3 P4 P5 Octave"... l'elenco reale è quello di S-33 (≤ 6 → abbreviazioni; L3 con 8 e L4+ con 12 → conteggio).
- `{asse}`: presente solo se il livello cambia la direzione o altro rispetto al precedente; usa parole già esistenti: `mode.descending` "Descending", `mode.mixed` "Mixed", `mode.harmonic` "Harmonic". Per il livello con intervalli composti: nuova chiave `level.axis.compound` en **"Beyond the octave"** (it "Oltre l’ottava", de "Über der Oktave" ≈ 15, fr "Au-delà de l’octave" ≈ 19, es "Más allá de la octava", pt "Além da oitava"); richiesta al musicologo di confermarne i nomi (§Z). In questo caso il conteggio comprende i composti ("15 intervals · Beyond the octave"). Esempi: L5 "12 intervals · Descending", L6 "12 intervals · Mixed", L7 "12 intervals · Harmonic".
- Lettori di schermo: `hintSpoken` (già supportato da `OptionSheet`): i nomi completi degli intervalli separati da virgole, oppure il conteggio, più l'asse; il testo visibile con le abbreviazioni è `aria-hidden` come in Gradi.
- "Custom": il suggerimento è il conteggio, o l'elenco se ≤ 6, e nessun asse (vale la direzione scelta).
- Sing (S-39): stesso formato sui livelli di canto; l'asse è quello del livello (ascendente/discendente/entrambe).
- 8 livelli + "Custom" = 9 righe di 56 px (44 px in landscape corto) nel foglio: `OptionSheet` scorre già alla riga selezionata (esiste). Nessuna modifica al foglio.
- Reduced motion: nessuna differenza.

**Criteri di accettazione (sostituiscono).**
- Dato il foglio dei livelli (Listen), allora ogni opzione mostra le abbreviazioni se gli intervalli sono al massimo 6 e il conteggio altrimenti, più l'asse dove il livello lo cambia; la riga di L5 contiene "Descending".
- Dato lo screen reader, allora la riga ha un nome che elenca i nomi completi o il conteggio, senza ripetere le abbreviazioni.
- Dato 320 px in tutte le lingue (`languages.spec`), allora nessuna riga ha `scrollWidth > clientWidth` e nessun suggerimento è troncato.
- Dato "Custom", allora il suggerimento riporta il conteggio (o l'elenco se ≤ 6) e nessun asse.
- Test: componente; E2E `@layout` (`languages.spec`).

---

### S-37 Etichetta dei semitoni solo ai primi livelli

**Decisione.** Tieni con una regola unica, non per livello: la riga dei semitoni si mostra **solo se le risposte sono al massimo 8**. Coincide con i livelli 1–3 della tabella di S-33 (3, 5, 8 intervalli) e con ogni set "Custom" piccolo; da 9 risposte il pulsante mostra solo l'abbreviazione (già la soglia a cui `AnswerButtons` riduce l'altezza a `min-h-13`). Il beneficio resta da verificare con i tester, ma la regola è senza costo (si toglie una riga) e semplifica il layout di S-02.

**Specifica UI definitiva.**
- `AnswerButtons`: `ids.length <= 8` → seconda riga `text-xs text-muted` con `semitoneLabel`; altrimenti niente riga. Il nome accessibile è il testo del pulsante: con la riga "M3 4 semitones, Major third", senza "M3, Major third" (l'abbreviazione visibile resta contenuta nel nome, WCAG 2.5.3).
- Con la riga assente il pulsante è alto `min-h-13` (52 px) in portrait, `min-h-11` in landscape (S-02).
- La soglia 8 è una costante in `logic/levels.ts` (richiesta all'engineering) accanto alle soglie delle colonne.

**Criteri di accettazione (sostituiscono).**
- Dato un livello con 8 intervalli o meno (e un "Custom" con 8 o meno), allora ogni pulsante mostra "N semitones"; dato un livello con 9 o più, allora nessun pulsante lo mostra e l'altezza di ogni pulsante è ≥ 44 px.
- Test: componente.

---

### S-40 Su un errore si nomina l'intervallo cantato

**Decisione.** Tieni, con la frase di Gradi adattata ai nomi senza articolo. Compare solo sul non centrato.

**Specifica UI definitiva.**
- Posizione: nel `SingResult`, riga sotto il titolo (`text-base font-medium text-ink`, centrata; in landscape corto `text-sm`, su due colonne `col-span-2`). Nessuna icona, nessun colore di esito.
- Stringhe (nessun articolo, il nome del dizionario ha già la maiuscola iniziale):

| Chiave | en | it | de | fr | es | pt |
|---|---|---|---|---|---|---|
| `sing.sung` | `You sang: {name}.` | `Hai cantato: {name}.` | `Gesungen: {name}.` | `Tu as chanté : {name}.` | `Cantaste: {name}.` | `Você cantou: {name}.` |
| `sing.sungDirection` | `You sang: {name}, {direction}.` | `Hai cantato: {name}, {direction}.` | `Gesungen: {name}, {direction}.` | `Tu as chanté : {name}, {direction}.` | `Cantaste: {name}, {direction}.` | `Você cantou: {name}, {direction}.` |

  de/fr/pt ≈ 30–45 caratteri con il nome più lungo; vanno a capo su due righe a 320 px senza problemi (la scheda è alta ≥ 104 px, S-03).
- `sing.sungDirection` si usa solo quando la verifica di direzione di S-38 è attiva e la direzione cantata differisce da quella chiesta (es. "You sang: Minor third, descending."); altrimenti `sing.sung`. Richiesta al musicologo/engineering: la funzione pura restituisce `{ intervalId, direction } | null` (§Z).
- Se non è riconducibile a un intervallo del dizionario (`null`), nessuna riga (e nessun nodo vuoto).
- Accessibilità: la riga sta dentro la scheda del risultato; la regione `aria-live` persistente (S-74) legge "{titolo} {riga}", ad esempio "Almost! You sang: Minor third." La riga è testo normale (nome accessibile non serve).
- Reduced motion: nessuna animazione.

**Criteri di accettazione (sostituiscono).**
- Dato un risultato non centrato con intervallo riconoscibile, allora compare la riga con la frase sopra, il testo termina con il punto e non ha classi `danger`/`success`.
- Dato un centro, allora la riga non c'è.
- Dato un intervallo non riconoscibile, allora nessuna riga.
- Dato `translations.test.ts`, allora i segnaposto coincidono nelle sei lingue.
- Dato L1/L2, allora la scheda resta entro il budget di S-03.

---

### S-43 Preferenza ♯ / ♭ per i nomi delle note

**Decisione.** Tieni.

**Specifica UI definitiva.**
- Impostazioni, **dentro il fieldset Lingua** (la grafia dei nomi dipende dalla lingua; l'ordine del pannello fissato da CLAUDE.md non cambia), sotto il selettore della lingua, con il titoletto `p.pt-1 text-sm font-medium` come "Timbre" e "Hints": `settings.noteNames` en **"Note names"** (it "Nomi delle note", de "Notennamen", fr "Noms des notes", es "Nombres de las notas", pt "Nomes das notas").
- Controllo: `Segmented` a due opzioni (radio), valori `sharps` | `flats`, etichette `settings.sharps` en **"♯ Sharps"**, `settings.flats` en **"♭ Flats"** (it "♯ Diesis"/"♭ Bemolli", de "♯ Kreuz"/"♭ Be" [da confermare con chi cura le lingue: le due parole sono i termini corretti per i segni, brevi], fr "♯ Dièses"/"♭ Bémols", es "♯ Sostenidos"/"♭ Bemoles", pt "♯ Sustenidos"/"♭ Bemóis"). Il testo visibile contiene la parola, quindi il nome accessibile coincide (WCAG 2.5.3); il glifo non è l'unica informazione. Lunghezza: la più lunga ("♯ Sostenidos", "♯ Sustenidos", 12 car.) sta in metà della larghezza del pannello a 320 px (≈ 135 px).
- Default: `sharps` (invariato per chi non tocca).
- Effetto: Accordatore, Piano, canto, onboarding mostrano e leggono (S-07) i nomi con i bemolli; D♭/E♭/G♭/A♭/B♭ al posto di C♯/D♯/F♯/G♯/A♯. Il nome parlato segue la preferenza ("B flat 3").
- Reduced motion, landscape: nessuna differenza.

**Criteri di accettazione (aggiuntivi).**
- Dato Impostazioni, allora il fieldset Lingua contiene il gruppo "Note names" con due radio nominati "♯ Sharps" e "♭ Flats"; dato "♭", allora il tasto Piano 70 ha nome "B♭ 4" visibile e "B flat 4" parlato, e l'Accordatore mostra "B♭".
- Dato 320 px in tutte le lingue, allora le due opzioni non sono troncate.
- Test: componente; `translations.test.ts`.


---

# Parte C. Accordatore e onboarding

### S-44 Nome, stato e scia a riposo dell'Accordatore

**Decisione.** Tieni, con una correzione al criterio sul contrasto: il testo dello stato "stale" non va solo "portato a 4.5:1", va tolta l'opacità che lo porta a circa 2:1 (`group-data-[status=stale]:opacity-60` su `text-muted`, che da solo è già 5:1 su `bg` in sky). Il testo è `aria-hidden` (il lettore sente la regione `aria-live`), ma resta un testo visibile ed è a norma solo con il contrasto pieno.

**Specifica UI definitiva.**
- **Nome del pulsante di avvio**: testo visibile invariato (`tuner.start`: "Turn on", it "Avvia", de "Einschalten", fr "Activer", es "Activar", pt "Ligar"); `aria-label` nuovo `tuner.startLabel` che **contiene** il testo visibile (WCAG 2.5.3): en **"Turn on the microphone"**, it "Avvia il microfono", de "Mikrofon einschalten" (il testo visibile "Einschalten" è contenuto senza distinzione di maiuscole), fr "Activer le microphone", es "Activar el micrófono", pt "Ligar o microfone". Il pulsante di arresto resta "Stop" (`tuner.stop`).
- **Stato "stale"** (la voce è finita, l'ultima nota resta): nome della nota `text-muted`, **opacità 1** (si toglie `opacity-60`); la nota si distingue dallo stato attivo per il colore (`text-muted` invece di `ink`) e per l'assenza della pillola dello stato e dei cent. Lo stato "idle" ("–") resta a `opacity-30`: è un segnaposto non informativo, esente.
- **Scia di esempio a riposo** (`GHOST_PATH` e punto): con movimento consentito resta l'animazione attuale; con `prefers-reduced-motion: reduce` la scia statica e il punto hanno `opacity-40` (`motion-reduce:opacity-40`) e il punto non ha l'ombra: non devono sembrare un dato. Quando il microfono è acceso la scia di esempio sparisce (già così).
- Focus e annunci: invariati rispetto a S-05; la regione `aria-live` resta quella attuale.

**Criteri di accettazione (sostituiscono/aggiungono).**
- Dato il pulsante di avvio, allora il suo nome accessibile contiene il testo visibile e dice "microphone" in tutte le lingue (`getByRole('button', { name })` con la chiave `tuner.startLabel`).
- Dato lo stato "stale", allora `getComputedStyle(nome).opacity === '1'` e il colore è `--muted` (≥ 4.5:1 su `bg` secondo `palettes.test.ts`).
- Dato `reducedMotion: 'reduce'`, allora la scia a riposo ha opacità 0.4 e nessuna animazione in corso (`getAnimations().length === 0`).
- Test: componente; E2E con `reducedMotion: 'reduce'`.

---

### S-45 Nota di riferimento e bordone nell'Accordatore

**Decisione.** Tieni, **modifica**: un solo controllo, il **bordone** (toggle), non "tocco sulla nota vicina o sul readout" più "un'opzione". Una nota di 1–2 s è inutile mentre si canta contro la corsia; un tocco sull'area di lettura, che è `aria-hidden`, non è raggiungibile da tastiera né da lettore. Il toggle ha un nome, uno stato e un focus. Dipende da S-17 (interruzioni) e S-05 (focus).

**Specifica UI definitiva.**
- Controllo: il pulsante del pattern di `AidButton` (`SingAids.tsx`: cerchio da 44 px con icona sopra l'etichetta `text-xs`), icona `DroneIcon`, accanto al pulsante Stop nella riga dei comandi (`flex min-h-14 items-center gap-3`). Nome accessibile `tuner.reference` en **"Reference note"**; etichetta visibile breve `tuner.referenceShort` en **"Reference"** (contenuta nel nome: it "Nota di riferimento"/"Riferimento", de "Referenzton"/"Referenz", fr "Note de référence"/"Référence", es "Nota de referencia"/"Referencia", pt "Nota de referência"/"Referência"; de ≈ 8, fr ≈ 9 caratteri in `text-xs`, larghezza 52 px del `AidButton` da portare a `w-16`).
- Compare solo con il microfono acceso (stessa riga di Stop); a microfono spento non c'è. Il pulsante è `aria-disabled="true"` (resta nell'ordine di tabulazione, senza `disabled`) finché non è stata rilevata almeno una nota; il suo stato `aria-pressed` è il bordone attivo.
- Azione: il primo tocco **suona il bordone sulla nota vicina all'ultima rilevata** (la nota mostrata) in un timbro morbido sostenuto e **la blocca come bersaglio**: la corsia resta centrata su quella nota (banda in-intonazione, linea centrale) e il punto della voce si sposta rispetto a essa, bloccato ai bordi se la voce è a più di un semitono; il readout mostra il nome del bersaglio con una piccola `FlagIcon` (`accent-text`) accanto, e la pillola e i cent sono relativi al bersaglio. Un secondo tocco ferma il bordone e libera la corsia. Stop, uscita dalla pagina e il background fermano il bordone come ogni riproduzione.
- Colori: il pulsante attivo usa `accent` (azione e riproduzione: `border-accent-strong bg-accent-soft text-accent-text`); il punto della voce resta `secondary`; nessun `success`/`danger` (lo strumento è libero: non si assegna nessun esito; la pillola "In tune" usa già solo `accent`).
- Il bordone non va nell'annuncio `aria-live` (è un'azione dell'utente); alla pressione e al rilascio non si annuncia altro che lo stato del pulsante ("Reference note, pressed").
- Reduced motion: nessuna animazione sul pulsante, solo il cambio di colore.
- Landscape corto: la riga dei comandi è nella colonna sinistra sotto la nota (`short-landscape:row-start-2`): Stop e il pulsante entrano affiancati (≈ 150 + 64 + 12 = 226 px in una colonna di 13 rem = 208 px: **non** entrano). In landscape corto la colonna sinistra passa a `14.5rem` (232 px) oppure Stop riduce a icona + testo `px-4`: si sceglie `14.5rem`; la corsia a destra si restringe di 24 px.
- **Richiesta all'engineering** (§Z): il microfono può captare il bordone dall'altoparlante e il Tuner lo scambierebbe per la voce. Atteso: provare con cuffie e con altoparlante di telefono e documentare il risultato (storia); se capta, il tuner ignora i frame il cui intonazione è entro 25 cent da quella del bordone mentre questo suona (la voce unisona resterebbe in parte invisibile, ma è il compromesso accettabile) e il bordone parte a volume ridotto.

**Criteri di accettazione (aggiuntivi).**
- Dato il microfono acceso e almeno una nota rilevata, quando attivo "Reference note", allora suona (`engine`) la nota vicina e il pulsante ha `aria-pressed="true"`; dato nessuna nota rilevata, allora il pulsante ha `aria-disabled="true"`, resta focalizzabile e non suona.
- Dato il bordone attivo, allora il readout mostra il nome del bersaglio con la bandierina e la corsia non segue più la nota vicina; al secondo tocco sparisce.
- Dato Stop, il cambio di pagina o il background, allora il bordone si ferma e il focus resta coerente con S-05 (Stop → "Turn on the microphone").
- Dato 320 px e L1/L2, allora Stop e il pulsante sono dentro il viewport senza sovrapposizioni.
- Dato il DOM, allora nessuna classe `success`/`danger`/`secondary` sul pulsante.
- Test: componente (nome, stato, focus); E2E con il motore reale; prova manuale con cuffie e altoparlante (esito scritto nella storia).

---

### S-47 Diapason regolabile

**Decisione.** Tieni (P2) come specificata qui; è comunque **opzionale** e resta subordinata alla conferma del PO prevista dalla storia (se il PO non conferma, nessuna UI cambia). Costo di interfaccia basso: una riga nel fieldset Suono.

**Specifica UI definitiva.**
- Impostazioni → fieldset **Sound**, dopo "Timbre" e prima di "Test sound". Titoletto/etichetta `settings.pitch` en **"Reference pitch"** (it "Diapason", de "Stimmton", fr "Diapason", es "Diapasón", pt "Afinação"), valore `output` `settings.pitchValue` en **"A4 = {hz} Hz"** (formato numerico via `format.ts`).
- Controllo: riga `[−] [cursore] [+]`: due pulsanti `size-11` (44 px), `rounded-full border-line`, glifi "−" e "+", e un `input type="range"` 415–466, passo 1, `h-11`, `accent-strong`, `aria-valuetext` "A4 = {hz} Hz"; i due pulsanti cambiano di 1 Hz, tengono premuto con ripetizione (`pointerdown` con timer: prima 400 ms, poi 80 ms; un solo evento con tastiera). Nomi: `settings.pitchLower` "Lower the reference pitch", `settings.pitchRaise` "Raise the reference pitch" (de ≈ 28, fr ≈ 36 caratteri: solo `aria-label`). Ai limiti il pulsante è `aria-disabled`, mai rimosso.
- Default 440; nessun pulsante "Ripristina" (i due estremi sono lontani, il valore è sempre visibile; evitato per non aggiungere controlli).
- Cambiare il diapason cambia l'effetto subito (Test sound suona alla frequenza nuova). Nessun testo didattico.

**Criteri di accettazione (aggiuntivi).**
- Dato Impostazioni, allora c'è "Reference pitch" con l'`output` "A4 = 440 Hz" e i tre controlli, ognuno ≥ 44 px; − porta a 439, + a 441; a 415 e 466 il pulsante è `aria-disabled`.
- Dato 320 px in de e fr, allora la riga non fa scorrere il pannello in orizzontale.
- Test: componente (Settings), unit (`midi`).

---

### S-48 Onboarding: nota catturata annunciata e nessuno stallo

**Decisione.** Tieni, con il controllo di uscita che porta al passo Voce e si chiama "Choose a voice" (la chiave `onboarding.back` è un'icona senza testo, non va riusata).

**Specifica UI definitiva.**
- **Annuncio.** Nel passo Estensione (`RangeCheck`) un `<p role="status" class="sr-only">` **sempre montato dal primo render** (non inserito alla cattura). Alla cattura il testo diventa `onboarding.captured.low` en **"Lowest note: {note}."** o `onboarding.captured.high` **"Highest note: {note}."** con `{note}` il nome parlato (S-07: "C sharp 3"). Alla ripetizione ("Try again") il testo torna vuoto. Lunghezze de ≈ "Tiefster Ton: {note}." (≈ 22), fr ≈ "Note la plus grave : {note}." (≈ 28).
- **Stallo.** Con `micStatus` negato, non supportato o in errore (qualsiasi `notice?.tone === 'error'`) compare, sotto il messaggio, un pulsante **"Choose a voice"** (`onboarding.chooseVoice`: it "Scegli una voce", de "Stimme wählen", fr "Choisir une voix", es "Elegir una voz", pt "Escolher uma voz"), stesso aspetto di Riprova (`min-h-12 rounded-2xl border border-line bg-surface px-5 font-semibold`), nella riga dei comandi già riservata (`min-h-14`). Porta al passo Voce (`goTo('voice')`), **conserva le voci già toccate** (sono già nello stato) e non azzera la misura se ce n'era una. Salta resta in alto a destra.
- Il messaggio di errore resta `role="alert"`; il focus non si sposta da solo (il pulsante è raggiungibile subito dopo il messaggio nell'ordine DOM).
- Con permesso in attesa (`requesting`, tono `info`) il pulsante **non** compare (l'utente sta rispondendo al prompt del browser).
- Reduced motion, landscape: nessuna differenza (la riga dei comandi esiste già a 667×375).

**Criteri di accettazione (sostituiscono).**
- Dato il passo Estensione al primo render, allora esiste una regione `status` vuota; quando viene catturata la nota più bassa, allora il suo testo è "Lowest note: C sharp 3." (nome parlato, senza ♯).
- Dato il permesso negato, allora il messaggio ha `role="alert"` e compare un pulsante "Choose a voice" che porta al passo Voce; dato `requesting`, allora non compare.
- Dato "Skip" con voci toccate, allora vengono conservate (come oggi).
- Test: componente (testo della regione, stato `denied`), `translations.test.ts`.

---

### S-51 Prova di collocazione facoltativa (ascolto e canto separati)

**Decisione.** Tieni, specificata come **una prova unica in due parti** (ascolto, poi canto) raggiunta dal passo Livello. Un solo punto d'ingresso evita un secondo bivio e rispetta l'ordine dei passi deciso dal PO (voce → livello): la prova è un percorso laterale del passo Livello, non un passo nuovo. Non mostra mai un esito corretto/sbagliato durante la prova (nessun `success`/`danger`, nessun punteggio: l'utente non sta ancora "sbagliando" nulla), e non scrive statistiche. L'algoritmo di assegnazione dei livelli è dell'engineering/musicologo (§Z); qui il flusso e le schermate.

**Specifica UI definitiva.**

*Ingresso.* Nel passo Livello, sotto le tre carte di autovalutazione (che restano e finiscono subito l'onboarding come oggi) un pulsante testuale con icona (`NoteIcon`, `text-accent-text`, `min-h-11`) **"Take a short test"** (`placement.start`: it "Fai una breve prova", de "Kurzen Test machen" ≈ 18, fr "Faire un court test" ≈ 19, es "Hacer una prueba corta", pt "Fazer um teste rápido"). In landscape corto sta sotto le tre carte in riga (altezza aggiuntiva 44 px + 12 px: a 667×375 il passo resta senza scroll: titolo 32 + 3 carte 56 + test 44 + gap = ≈ 160 px su un'area di 255 px).

*Cornice.* Il passo è un'estensione di 'level': in alto la barra attuale (Indietro, i due punti di avanzamento sul secondo punto, Salta). **Indietro** porta al passo Livello scartando i risultati; **Salta** conserva il significato di oggi (esce dall'onboarding conservando voci e valori di default). Il titolo (`h2`) prende il focus a ogni cambio di parte, come negli altri passi.

*Parte 1, ascolto (4–5 domande).* Titolo `exercise.question` "Which interval did you hear?". Sotto: indicatore `role="img"` con `aria-label` `placement.ear.progress` en **"Question {n} of {total}"** (it "Domanda {n} di {total}", de "Frage {n} von {total}", fr "Question {n} sur {total}"), disegnato come 4–5 puntini (stile dei puntini di avanzamento, `bg-accent` per i fatti, `bg-line` per i mancanti). Cerchio Riascolta `size-20` (landscape `size-16`) come in `Exercise.tsx`, poi `AnswerButtons` con le sole risposte del livello della domanda (3, 5, 8, 12: la griglia cresce, e dà un'idea di difficoltà), senza stato di esito. Dopo il tocco: il pulsante scelto prende `border-accent-strong bg-accent-soft text-accent-text` (selezione = `accent`), gli altri sono disabilitati, **dopo 700 ms** si passa alla domanda successiva (nessun "Avanti"); il focus va al cerchio Riascolta della nuova domanda; una regione `status` sr-only annuncia il nuovo "Question 3 of 5". Con reduced motion identico (il ritardo non è animazione). Con `autoPlay` spento la domanda aspetta il tocco su Riproduci, come l'esercizio.
  Landscape corto: due colonne (titolo, puntini e cerchio a sinistra; risposte a destra, ≤ 12 → 4 colonne, 3 righe da 44 px).

*Parte 2, canto (2–3 note).* Si salta da sola se il microfono non è supportato o il permesso è negato (la schermata di errore di S-48 non serve: il risultato mostra solo l'ascolto). Titolo: il nome dell'intervallo con l'icona di direzione (come `SingExercise`); sotto i puntini `placement.voice.progress` **"Note {n} of {total}"** (it "Nota {n} di {total}", de "Ton {n} von {total}", fr "Note {n} sur {total}"). Pulsante "Hear the note" (`size-16`), pulsante di registrazione `RecordBar` (`size-20`, landscape `size-16`) con l'anello di tenuta neutro. Nessuna stella, nessun suggerimento, nessun Confronta, nessuna scheda risultato: a tentativo chiuso compare per 700 ms una `CheckIcon` in `accent-text` con `placement.noted` en **"Noted"** (it "Registrata", de "Notiert", fr "Notée", es "Anotada", pt "Anotada") e si passa alla nota successiva. Se non si sente nulla: `sing.noVoice` e due pulsanti, "Try again" (`sing.retry`) e **"Skip singing"** (`placement.skipVoice`: it "Salta il canto", de "Gesang überspringen" ≈ 19, fr "Passer le chant" ≈ 15) che porta al risultato con il solo ascolto. Il microfono parte dentro un gesto (primo tocco su Registra) e si ferma lasciando la parte (regola esistente di `goTo`).

*Risultato.* Titolo `placement.result` en **"Where to start"** (it "Da dove partire", de "Dein Startpunkt", fr "Par où commencer", es "Por dónde empezar", pt "Por onde começar"). Una scheda (`rounded-3xl border-line bg-surface p-4`) con una o due righe: icona `SpeakerIcon` + "Listening" (`practice.choose`) + `levelLabel` e le abbreviazioni degli intervalli del livello (come nel foglio di S-36); icona `MicIcon` + "Singing" (`practice.sing`) + livello. Nessun voto, percentuale, stella o parola di giudizio. Pulsanti: primario "Start here" (`placement.use`: it "Parti da qui", de "Hier starten", fr "Commencer ici", es "Empezar aquí", pt "Começar aqui"; `min-h-14`, stile del pulsante primario dell'onboarding) che chiude l'onboarding con `level`, `singLevel` e tolleranza assegnati; secondario testuale "I’ll choose myself" (`placement.pick`: it "Scelgo io", de "Ich wähle selbst", fr "Je choisis", es "Elijo yo", pt "Eu escolho") che torna al passo Livello senza applicare nulla. Se la parte canto è stata saltata la riga "Singing" non c'è e `singLevel` resta quello dell'autovalutazione di oggi.

*Dopo l'onboarding.* La tolleranza assegnata è un valore di Impostazioni (si vede lì); nessuna spiegazione. Il focus va su Start come oggi.

**Criteri di accettazione (sostituiscono/aggiungono).**
- Dato il passo Livello, allora oltre alle tre carte c'è "Take a short test"; toccare una carta continua a chiudere l'onboarding subito come oggi.
- Dato "Take a short test", allora compare la domanda 1 di N con N puntini, il focus è sul cerchio Riascolta; dopo ogni tocco passano 700 ms e compare la successiva; nessun elemento mostra `success`/`danger`; le statistiche e i punteggi adattivi non cambiano (verifica con `storage`).
- Dato un microfono non disponibile o negato, allora la parte canto non compare e il risultato mostra solo "Listening".
- Dato il risultato, allora "Start here" applica `level` e `singLevel` e finisce l'onboarding; "I'll choose myself" torna al passo Livello e non cambia nulla; "Back" in qualunque punto della prova scarta tutto.
- Dato L2 (667×375), allora ogni schermata della prova (domanda con 12 risposte, nota, risultato) è nel viewport senza scroll.
- Dato "Skip" durante la prova, allora esce dall'onboarding con le voci già toccate e i livelli di default (invariato).
- Test: unit (assegnazione, dell'engineering), componente (flusso, focus, `status`), E2E `onboarding` (con `voice` fixture per la parte canto).

---

### S-53 Range libero e altri tipi di voce

**Decisione.** **Modifica.** Non aggiungo voci (mezzo, baritono) alle carte: la griglia a 4 carte (2×2, 4 in riga in landscape) è già il massimo che sta in 667×375 e ogni carta in più peggiora il primo passo ("Simplicity first"). L'esigenza dell'utente non corale si risolve con l'**estensione misurata** di S-49, resa visibile come carta propria, più un modo di fissarne gli estremi a mano. Il blocco "nuovo tipo di voce" della storia passa a backlog (nessuna modifica a `VOICES` in questa epica).

**Specifica UI definitiva.**
- **Carta "My range".** Nel passo Voce, quando esiste un'estensione misurata, compare una quinta carta a tutta larghezza (`col-span-2`; in landscape `col-span-4`), `role="checkbox"` come le altre, con `MicIcon` (`text-secondary-text`, lo stesso segno delle carte misurate) e il titolo `voice.mine` en **"My range"** (it "La mia estensione", de "Mein Umfang", fr "Mon étendue", es "Mi rango", pt "Minha extensão") e l'etichetta `RangeLabel` "C3–G5". È **esclusiva** rispetto alle quattro voci: selezionarla le deseleziona; toccare una voce deseleziona "My range". Dopo la misura è selezionata (la misura la fa scegliere, come oggi seleziona le voci adatte). Il canto usa l'intervallo misurato solo se la carta è selezionata, altrimenti il nominale delle voci (S-49).
- **Estremi a mano.** Nel passo Estensione, sotto la riga dei comandi, un pulsante testuale **"Set by hand"** (`onboarding.setRange`: it "Imposta a mano", de "Von Hand einstellen", fr "Régler à la main", es "Ajustar a mano", pt "Ajustar à mão"; `min-h-11`) apre un `Modal` `sheet` titolo "My range" con due righe: "Lowest note" e "Highest note" (`onboarding.low`/`onboarding.high` esistono), ognuna `[−] C3 [+]` con pulsanti da 44 px, il nome della nota (`font-display text-2xl tabular-nums`, `aria-live="polite"`) al centro; passo di 1 semitono, limiti `FIRST_KEY`…`LAST_KEY`; la distanza minima tra estremi è 7 semitoni (S-52): il pulsante che violerebbe il minimo è `aria-disabled`. Chiude "Done" (`common.done`, primario `min-h-12`) che salva l'estensione e porta al passo Voce con "My range" selezionata. Il foglio è raggiungibile anche dal passo Estensione prima di cantare, quindi "il range per primo" della storia è soddisfatto.
- **Impostazioni.** Nel fieldset Singing (solo in Sing) una riga "My range" con l'intervallo salvato (`RangeLabel`) e il pulsante **"Measure again"** (`settings.measure`: it "Misura di nuovo", de "Neu messen", fr "Mesurer à nouveau", es "Medir de nuevo", pt "Medir de novo"; `min-h-11`) che chiude le Impostazioni e apre l'onboarding **direttamente sul passo Estensione**, e al termine rientra nell'app (non ripassa da Voce e Livello). Se l'estensione non esiste, la riga non c'è.
- Reduced motion e landscape: nessuna differenza; in landscape a 667×375 la carta occupa una quinta riga di 56 px nel passo Voce (titolo 32 + carte 56 + carta 56 + comandi 48: ≈ 200 px su 255).

**Criteri di accettazione (sostituiscono).**
- Dato un'estensione misurata, allora il passo Voce ha una quinta carta "My range" selezionata e le quattro voci deselezionate; toccare "Soprano" deseleziona "My range".
- Dato il passo Estensione, quando tocco "Set by hand", allora compare il foglio con due selettori ognuno ≥ 44 px; il minimo di 7 semitoni è rispettato; "Done" salva e torna al passo Voce.
- Dato Impostazioni in Sing con estensione salvata, allora c'è "Measure again" che porta direttamente al passo Estensione e, completata la misura, rientra nell'app.
- Dato L2, allora il passo Voce con la quinta carta è nel viewport senza scroll.
- La modifica di `VOICES`/`isVoice` della storia non è in questa epica.
- Test: componente (esclusività, foglio, Impostazioni).


---

# Parte D. Piano

Misure di partenza (390 px, build di produzione): tasto bianco 44 px di passo (2.75 rem, 43 px di bottone con 1 px di separatore), tasto nero 26.4 px (0.6 × il bianco) × 268 px (3/5 dell'altezza), tastiera di 143 rem che scorre in orizzontale; a 390 px si vedono ≈ 8 tasti bianchi; un'ottava occupa 308 px, quindi in ogni posizione di scorrimento è visibile almeno un Do **intero** solo se il viewport della tastiera è ≥ 352 px (vero a 390 px: 358; falso a 360 px: 328; a 320 px: 288).

### S-54 Etichette di ottava su ogni Do

**Decisione.** Tieni, **modifica del colore**: il criterio dice `muted`, ma i tasti restano bianchi in ogni tema e `muted` in tema scuro (`#9aa9b6`) su bianco vale circa 2.4:1, sotto 4.5:1. Il testo sul tasto usa quindi un colore fisso, come i tasti stessi (`palettes.test.ts` li tratta come pseudo-token). Il Do centrale non si distingue più con `accent`, ma con un bordo sul **Do di riferimento** (quello da cui partono i tasti del computer; all'apertura è il Do centrale e si sposta con S-55).

**Specifica UI definitiva.**
- Etichetta in ogni tasto Do: il nome della nota con l'ottava (`noteName`: "C3", "C4"… in en; "Do3"… in it/fr/es/pt; "C3" in de), `text-xs font-semibold leading-none text-zinc-600` (circa 7.6:1 su bianco), centrata in basso (`absolute inset-x-0 bottom-1.5 text-center`), `aria-hidden="true"` (il nome è già sul pulsante, S-07).
- Do di riferimento: etichetta `font-bold text-zinc-900` e bordo `ring-2 ring-inset ring-zinc-900` sul tasto (contrasto ≥ 3:1 con il bianco e con il separatore `line`; nessun uso di `accent`). Il tasto premuto resta tinto con `accent` come oggi; quando è attiva la replica di una domanda (`marked`), il tasto di partenza/arrivo usa il proprio stile e il bordo del Do di riferimento sparisce (come oggi il Do centrale perde il colore).
- Il focus (`focus-visible:outline-zinc-900 -outline-offset-4`) è 4 px dentro il bordo: i due non si sovrappongono.
- Nessuna etichetta sui tasti neri né sugli altri bianchi.
- Reduced motion, landscape: nessuna differenza; in landscape corto l'etichetta resta (i tasti sono alti ≥ 144 px).

**Criteri di accettazione (sostituiscono).**
- Dato la tastiera, allora ogni Do (da C1 a C8) ha un'etichetta nominale nella lingua scelta, `aria-hidden`, di colore `rgb(82, 82, 91)`; il Do di riferimento ha `ring` e `font-bold`.
- Dato 390×844, allora in ogni posizione di scorrimento (0, 25, 50, 75, 100%) almeno un'etichetta è interamente dentro il viewport della tastiera; a 360 px almeno una è almeno a metà visibile (eccezione dichiarata, corretta dai comandi di S-55).
- Dato il tema scuro, allora il contrasto etichetta/tasto resta quello del bianco (nessun `muted`).
- Dato "Custom" `marked`, allora il bordo del Do di riferimento non compare sul tasto della replica.
- Test: componente (etichette, `aria-hidden`), E2E (posizioni di scorrimento; contrasto sul computed style).

---

### S-55 Comandi per cambiare ottava

**Decisione.** Tieni nella forma più piccola: **due pulsanti freccia** più i tasti fisici `Z`/`X`. Scarto la mini-mappa di 88 tasti (audit, voce (b)): un secondo disegno della tastiera, con una zona visibile trascinabile, ruberebbe ≥ 40 px di altezza (S-79) e un altro bersaglio di tocco a 320 px, per un caso (saltare dal basso all'alto) coperto da due tocchi sul pulsante.

**Specifica UI definitiva.**
- Dove: nella riga della lettura (la riga `min-h-12` sopra la tastiera, oggi lettura a sinistra e chip di replica a destra), a destra del chip: due pulsanti `size-11` (44 px), `rounded-full border border-line bg-surface`, `ArrowLeftIcon` e `ArrowRightIcon` (`text-accent-text`), a distanza `gap-1`. Nomi `piano.octaveDown` en **"Octave down"** e `piano.octaveUp` **"Octave up"** (it "Ottava giù"/"Ottava su", de "Oktave tiefer"/"Oktave höher" ≈ 13, fr "Octave plus grave"/"Octave plus aiguë" ≈ 17, es "Octava abajo"/"Octava arriba", pt "Oitava abaixo"/"Oitava acima"), `aria-keyshortcuts="Z"` e `"X"`. Nessuna etichetta visibile (frecce e posizione sono evidenti: sono i comandi del Piano reale; nessuna frase).
- Stato: il "Do di riferimento" (`baseC`, MIDI 24…96, default 60) cambia di 12 semitoni per tocco; ai limiti il pulsante è `aria-disabled` (non rimosso, non nascosto) e non fa nulla.
- Effetto: (1) la finestra visibile scorre in modo che il nuovo Do di riferimento sia a un quarto della larghezza della tastiera (smooth; con reduced motion `behavior: 'instant'`); (2) i tasti del computer (`COMPUTER_KEYS`) partono dal nuovo Do; (3) il bordo del Do di riferimento (S-54) si sposta. Una regione `status` sr-only annuncia "Keys start at C5." (`piano.base`; de ≈ "Tasten beginnen bei C5.", fr ≈ "Les touches commencent à C5.").
- Scorciatoie: `Z` = ottava giù, `X` = ottava su, per **posizione fisica** (`event.code` `KeyZ`/`KeyX`, come S-10 per le lettere), solo con la pagina Piano attiva, mai con Ctrl/Meta/Alt, in un campo o in un dialogo (regole di `midiFor`). `Z` e `X` non sono tra le lettere dei tasti (`a w s e d f t g y h u j k`).
- Larghezza della riga a 320 px: lettura (`flex-1 min-w-0`, tronca l'intervallo), chip di replica (≤ 80 px), 2 × 44 + 4 = 92 px. Con il chip a 320 px restano ≈ 100 px alla lettura: sta "C♯4 – E4" ma non il nome lungo dell'intervallo, che tronca (`truncate`): accettato; senza chip tutto sta.
- Gesto sul bordo: il contenitore `overscroll-x-contain` (esiste) impedisce che uno swipe oltre il bordo della tastiera cambi pagina del pager; i pulsanti stanno fuori dalla tastiera, nessun problema di gesto.
- Landscape corto: la riga resta una sola (`min-h-12`): c'è larghezza.

**Criteri di accettazione (sostituiscono/aggiungono).**
- Dato la pagina Piano, allora ci sono "Octave down" e "Octave up" da ≥ 44 px, con `aria-keyshortcuts`; dato 390 px, dopo 2 tocchi su "Octave up" il Do 6 (C6) è interamente nel viewport della tastiera; ai limiti il pulsante è `aria-disabled`.
- Dato un tocco su "Octave up" e poi il tasto `A`, allora suona C5 (MIDI 72); dato `Z`, allora la base scende di un'ottava.
- Dato un trascinamento dal bordo della tastiera verso il bordo del pager (Chromium con touch; WebKit in CI), allora la pagina del pager non cambia.
- Dato `reducedMotion`, allora lo scorrimento è istantaneo.
- Dato il DOM, allora nessun paragrafo di istruzioni e la regione `status` annuncia la base.
- Test: E2E `piano` (`@layout`; un caso `@engines` senza microfono), componente.

---

### S-56 Tasti neri a misura di tocco

**Decisione.** **Scarto la misura 32×44 px e documento l'eccezione** (la storia ammette entrambe le uscite). Il vincolo è geometrico: con bianchi da 44 px di passo, un nero largo W copre W/2 per lato dei bianchi vicini; a W = 32 px il bianco tra due neri (Re, Sol, La) ha solo 12 px liberi in alto e il suo bersaglio si riduce sotto i 24 px; a W = 26.4 px (0.6) ne ha 17.6. Allargare i bianchi (3 rem) scambia un bersaglio con un altro e dimezza i tasti visibili. Un nero da 26.4 × 268 px: soddisfa WCAG 2.5.8 (almeno 24×24 CSS px, livello AA) e l'eccezione "essenziale" (la forma è quella di una tastiera reale); l'altezza (268 px) supera ampiamente i 44.

**Specifica UI definitiva.**
- Nessun cambio di misura: nero `0.6 × passo bianco` (≈ 26 px) × `3/5` dell'altezza della tastiera. Il componente riceve un commento di intestazione (e CLAUDE.md una riga nelle regole di UI) che dichiara l'eccezione ai 44 px e la ragione: "tasti neri 26×≥ 120 px (WCAG 2.5.8 ≥ 24 px): la tastiera è un disegno di uno strumento reale; i bianchi sono 44 px".
- Aiuto al tocco senza cambiare il disegno: il bottone del nero ha `z-10` (ha già) e nessun margine; niente area invisibile estesa (sovrapporrebbe i bianchi).

**Criteri di accettazione (sostituiscono).**
- Dato `@layout` a 320, 390 e 1280 px, allora ogni tasto nero ha bounding box ≥ 24 px di larghezza e ≥ 44 px di altezza; ogni tasto bianco ≥ 43 px di larghezza e ≥ 44 px di altezza (44 px di passo con un separatore da 1 px).
- Dato il componente, allora l'intestazione contiene la dichiarazione dell'eccezione e CLAUDE.md la cita.

---

### S-57 Lettura live e intervallo con un dito

**Decisione.** Tieni con la regola della sequenza qui definita. Nessuna riproduzione automatica dell'intervallo (la storia non la chiede; il suono delle due note c'è già stato).

**Specifica UI definitiva.**
- La lettura (la riga sopra la tastiera) diventa `role="status"` (`aria-live="polite"`, `aria-atomic="true"`), con **una sola frase** nel contenuto accessibile: il testo visibile ("C4 – E4 · Major third") è `aria-hidden` e una versione `sr-only` con i nomi parlati (S-07) dice `piano.reading` en **"{low} and {high}: {interval}."** (de ≈ "{low} und {high}: {interval}.", fr "{low} et {high} : {interval}.") oppure, per una nota sola, solo il nome parlato ("C sharp 4"). Nessun annuncio quando la lettura si svuota.
- **Regola della sequenza.** Si tiene l'ultima nota premuta con il suo istante. Quando si preme un tasto diverso entro 1000 ms dalla pressione precedente (da pressione a pressione, non dal rilascio) e le note tenute sono meno di due, la lettura mostra le due note in ordine di altezza e l'intervallo tra loro. Con due note tenute insieme (multi-touch) la regola resta quella di oggi. Una terza nota sostituisce la coppia con la nuova nota sola.
- **Rilascio.** La lettura resta 1500 ms dopo il rilascio dell'ultima nota (o dopo la fine della replica di una domanda: durata della replica + 1500 ms) e poi si svuota (testo vuoto, nessun annuncio); una nuova pressione la sostituisce subito. L'altezza della riga è riservata (`min-h-12`), nessun salto.
- La nota "mostrata" non resta più a tempo indeterminato dopo il rilascio (oggi `shown` si tiene finché si preme un altro tasto).
- Colori: nomi `font-display text-xl font-bold`, intervallo `text-sm font-semibold text-accent-text` (invariati).
- Reduced motion, landscape: nessuna differenza.

**Criteri di accettazione (sostituiscono).**
- Dato due tasti C4 ed E4 premuti in sequenza entro 1000 ms (il primo già rilasciato), allora la lettura visibile mostra "C4 – E4 · Major third" e la regione `status` contiene la frase "C 4 and E 4: Major third." senza ♯/♭ né glifi; con 1200 ms di distanza mostra solo la nota nuova.
- Dato il rilascio, allora dopo 1500 ms la lettura è vuota senza annuncio; la regione non cambia testo più di una volta per pressione.
- Dato il DOM, allora un solo elemento `status` nella pagina Piano.
- Richiesta all'engineering: la regola è una funzione pura in `logic/piano.ts` che riceve l'istante (`now`) come argomento, con le costanti `SEQUENCE_MS = 1000` e `READOUT_HOLD_MS = 1500`. Test: unit sulla funzione con tempi espliciti (sequenza entro/oltre 1000 ms, svuotamento dopo 1500 ms); componente solo per il cablaggio (due pressioni consecutive danno la coppia e un solo `status`); niente `setTimeout` finto.

---

### S-58 Nome accessibile e semantica dei tasti del Piano

**Decisione.** Tieni. Tolgo il nome dalla `section` (il suo ruolo diventa generico; il tabpanel del pager già si chiama "Piano") e lascio solo il gruppo dei tasti con il nome `piano.keyboard`. `aria-pressed` si toglie: i tasti sono azioni momentanee, non interruttori; lo stato visivo "premuto" è effimero. **Non verificato con VoiceOver/NVDA**: va fatta la prova manuale prima di chiudere (nella storia c'è già).

**Specifica UI definitiva.**
- `<section>` senza `aria-label`. `<div role="group" aria-label="Piano keyboard">` resta.
- Il pulsante tasto: nome = nome parlato (S-07), **nessun** `aria-pressed`.
- Nessuna altra modifica visiva.

**Criteri di accettazione (aggiuntivi).**
- Dato la pagina Piano, allora `getByRole('group', { name: 'Piano keyboard' })` restituisce un solo elemento e `getByRole('region', { name: 'Piano keyboard' })` nessuno.
- Dato un tasto, allora `aria-pressed` è assente.
- Dato `Piano.test.tsx`, allora i test su tasti e focus passano.

---

### S-60 Interruttore di sostegno

**Decisione.** **Scarto** (backlog, fuori da questa epica). Motivi: (1) duplica lo scopo di S-57 (vedere l'intervallo tra due note suonate in sequenza con un dito); (2) la riga dei comandi del Piano a 320 px è già piena con lettura, chip e i due pulsanti di S-55; (3) ogni controllo in più su uno strumento libero va contro "Simplicity first"; (4) il costo è tutto nel motore (durata, budget dei parziali), non nell'interfaccia. Se il PO la vuole comunque: sta nelle Impostazioni, fieldset Sound, come `Segmented` "Piano sustain: Off / On" (default Off), **mai** nella pagina Piano.

**Specifica UI definitiva.** Nessuna in questa epica.

**Criteri di accettazione (sostituiscono).** La storia si chiude come "non realizzata"; S-57 copre la lettura dell'intervallo in sequenza.

---

# Parte E. Fogli, statistiche, annunci, modali, home

### S-72 Foglio degli intervalli personalizzati: stato bloccato leggibile

**Decisione.** Tieni.

**Specifica UI definitiva.**
- Nell'`IntervalSheet`, con esattamente `MIN_CUSTOM_INTERVALS` (2) intervalli selezionati, le due caselle selezionate usano `aria-disabled="true"` al posto di `disabled`: restano nell'ordine di tabulazione e il lettore dice "non disponibile". Un tocco o uno Spazio su di esse non cambia nulla (`toggleCustomInterval` già restituisce l'elenco invariato; l'`onChange` non scrive).
- Aspetto: bordo **tratteggiato** `border-dashed border-accent-strong` (≥ 3:1 su `surface`, `palettes.test.ts`) invece del solido, sfondo `bg-accent-soft`, `CheckIcon` come oggi, `cursor-not-allowed`. Nessuna icona nuova, nessuna opacità (il testo resta `accent-text` su `accent-soft`, ≥ 4.5:1).
- Titolo: `intervals.title` ("Included intervals (2)") invariato.
- Annuncio: un `p role="status" class="sr-only"` sempre montato nel foglio; quando si tenta di togliere un intervallo al minimo il testo diventa `intervals.min` en **"At least {n} intervals."** (it "Almeno {n} intervalli.", de "Mindestens {n} Intervalle.", fr "Au moins {n} intervalles.", es "Al menos {n} intervalos.", pt "Pelo menos {n} intervalos.") e si svuota alla successiva modifica. Nessun testo visibile.
- Focus: il focus visibile (`has-[:focus-visible]:outline-3 outline-accent-strong`) resta.

**Criteri di accettazione (sostituiscono).**
- Dato 2 intervalli selezionati, allora le due caselle selezionate hanno `aria-disabled="true"`, non `disabled`, sono raggiungibili con Tab, hanno il bordo tratteggiato e un tocco non cambia lo stato né il titolo.
- Dato un tentativo di togliere un intervallo al minimo, allora la regione `status` dice "At least 2 intervals."
- Dato il tema scuro e le altre palette, allora il contrasto del bordo vs `surface` è ≥ 3:1 (verificato dalla coppia `accent-strong`/`surface` di `palettes.test.ts`).
- Test: componente.

---

### S-73 Statistiche per direzione e grafico scorrevole al tocco

**Decisione.** Tieni, con la forma decisa: un **filtro per direzione a icone** dentro la scheda "By interval". Alternative scartate: due barre sottili per riga (raddoppia l'altezza della lista e la densità a 320 px), un'altra scheda per direzione (ripete la lista fino a tre volte). Il filtro riusa `Segmented` e l'icona `ModeIcon` già esistenti, appare solo se i dati hanno più di una direzione e non aggiunge testo.

**Specifica UI definitiva.**
- Dentro la `Card` "By interval", prima della lista: `Segmented` (radiogroup, nome `start.direction` "Direction") con le opzioni: **"All"** (`stats.direction.all`: it "Tutte", de "Alle", fr "Toutes", es "Todas", pt "Todas"; testo visibile) e una per ogni direzione che ha tentativi nella pratica scelta: `ModeIcon` (ascending, descending, harmonic; icona sola, `aria-label` = `mode.*`). `min-h-11`, 2–4 segmenti. Compare solo con almeno 2 direzioni con dati; con una sola, o con dati di un'unica direzione (compresa `UNKNOWN_DIRECTION` dei dati vecchi), non c'è.
- La scelta riguarda solo la lista; i tre riquadri in alto e il grafico dei 30 giorni restano sul totale. Default "All"; si azzera alla chiusura del foglio (stato locale come la pratica scelta). Con una direzione scelta la lista mostra solo gli intervalli con tentativi in quella direzione; stessa riga, stessi colori (`accent-strong` per la barra).
- **Grafico** (`GrowthChart`): `touch-none` diventa `touch-pan-y`: un trascinamento orizzontale sposta il valore mostrato (eventi di puntatore), uno verticale scorre il foglio. Il `pointercancel` esistente azzera il valore mostrato. La stessa classe vale per il grafico di Gradi (componente condiviso).
- Reduced motion: nessuna differenza. Landscape corto: il foglio scorre già (modale `panel`).

**Criteri di accettazione (sostituiscono).**
- Dato dati in due direzioni per un intervallo, allora compare il filtro con "All" e le due icone; scegliere "Descending" mostra solo gli intervalli con tentativi discendenti e le loro percentuali di quella direzione (unit sui totali per direzione).
- Dato dati in una sola direzione, allora il filtro non c'è.
- Dato il grafico, allora ha `touch-action: pan-y` e un trascinamento che parte lì in verticale (touch) fa scorrere il foglio (`scrollTop` cambia), in orizzontale sposta il valore mostrato.
- Dato 320 px, allora i quattro segmenti entrano senza scorrimento orizzontale (45–80 px ciascuno).
- Test: unit (`stats`), componente, E2E (trascinamento verticale partendo dal grafico).

---

### S-74 Annunci di stato del canto in una live region persistente

**Decisione.** Tieni; una sola regione, non due, e i messaggi visivi diventano `aria-hidden` per non essere letti due volte. **Non verificato con VoiceOver/TalkBack** (storia: prova manuale).

**Specifica UI definitiva.**
- In `SingExercise` e `FunctionalSingExercise` la regione `aria-live="polite"` `sr-only` già presente (sempre montata dal primo render) diventa l'unica portatrice dello stato. Priorità del testo: (1) messaggio del microfono (`micMessage`: richiesta, negato, non supportato, errore) se presente; (2) "I can't hear you" (`sing.quiet`) quando `noVoice`; (3) "Listening" (`sing.listening`) in registrazione; (4) a tentativo chiuso, titolo del risultato seguito dalla riga "You sang…" se c'è (S-40); (5) vuoto.
- `RecordBar`: il `<p role="status">` visibile resta come testo, ma `aria-hidden="true"` (niente doppio annuncio); l'errore del microfono è anche `role="alert"` **solo** per `denied`/`unsupported` (come il Tuner) e la regione persistente non lo ripete: per questo il testo (1) della regione si limita a `requesting` e `error`.
- `GuideLane`: l'opacità `opacity-70` a riposo si sposta dal contenitore con `role="img"` e nome (che resta pieno) a un figlio che contiene il disegno (`absolute inset-0`).
- Reduced motion: nessuna differenza.

**Criteri di accettazione (sostituiscono).**
- Dato il canto, allora esiste dal primo render un elemento `aria-live="polite"` e il suo testo cambia con "Requesting microphone access…", "I can't hear you", "Listening" e il titolo del risultato nell'ordine di priorità.
- Dato il messaggio visivo del microfono, allora ha `aria-hidden="true"` e il suo testo coincide con quello della regione (tranne gli errori `alert`).
- Dato `GuideLane`, allora il nodo con `role="img"` ha opacità 1 e il disegno interno 0.7 a riposo.
- Test: componente; prova manuale con VoiceOver/TalkBack prima di chiudere.

---

### S-78 Una modale non si chiude toccando il suo padding

**Decisione.** Tieni; il difetto è reale solo per i dialoghi che hanno padding proprio sul `<dialog>` (`ConfirmDialog`: `p-5`; da verificare `Privacy`). `OptionSheet`, `IntervalSheet` e i pannelli hanno `p-0`: il padding sta nei figli e il click cade su un figlio, non sul dialogo. La regola va comunque nel componente base `Modal`, non nei singoli dialoghi.

**Specifica UI definitiva (comportamento).**
- Il click chiude solo se il **punto di pressione** e il **punto di rilascio** sono entrambi fuori dal rettangolo del dialogo (`getBoundingClientRect()` con le coordinate del puntatore). Si registra l'esito del `pointerdown` e lo si legge nel `click`: un trascinamento che parte dentro (selezione di testo) e finisce sullo sfondo non chiude.
- Un click senza coordinate (`clientX === 0 && clientY === 0 && detail === 0`, sintetico da tastiera o assistive) non chiude.
- Il padding di sicurezza di iPhone (`pb-[env(safe-area-inset-bottom)]` del `sheet`) sta **dentro** il rettangolo del dialogo: toccarlo non chiude. Escape e il pulsante di chiusura restano come oggi.
- Il focus e l'evento `close` annidato (Privacy dentro Settings) restano invariati.

**Criteri di accettazione (sostituiscono).**
- Dato un `ConfirmDialog`, quando faccio un click sul suo padding (coordinate dentro il rettangolo, bersaglio il dialogo), allora non si chiude; un click sul fondo (coordinate fuori) lo chiude.
- Dato un `OptionSheet`/`IntervalSheet`, un click fuori dal rettangolo lo chiude, uno dentro (anche tra i pulsanti) no.
- Dato `pointerdown` dentro e rilascio fuori, allora non si chiude.
- Dato il click con `detail: 0` e coordinate 0, allora non si chiude.
- Test: componente (regressione di #119), con coordinate simulate; happy-dom non ha layout: il rettangolo si imposta nel test (`getBoundingClientRect` stubbato) o il caso si sposta in E2E.

---

### S-79 Verificare lo scroll verticale della home

**Decisione.** **Riproducibile: la storia diventa correzione.** Prova (build di produzione, Chromium, Playwright, touch emulato, wheel e API di scroll):

| Viewport | Altezza del documento / viewport | Scroll verticale del documento |
|---|---|---|
| 390×844 | 844 / 844 | no |
| 1280×800 | 800 / 800 | no |
| 844×390, 667×375 | 390 / 390, 375 / 375 | no (le pagine scorrono dentro il pannello) |
| **390×664** | **684 / 664** | **sì, 20 px** |
| **375×667** (iPhone SE) | **684 / 667** | **sì, 17 px** (altezza del documento misurata; lo scroll è la differenza) |
| **320×568** | **684 / 568** | **sì, 116 px** |

Causa: il contenuto intrinseco più alto tra le quattro pagine è l'**Accordatore** (520 px: pulsante o lettura 144, corsia `h-56` 224, comandi `min-h-14` 56, `gap-6` ×2, `py-6` ×2); con header 64 px e barra delle schede 88 px il documento minimo è **684 px**; sotto quella altezza il documento scorre (iPhone in Safari con le barre visibili ha spesso 664–700 px). Seguono Piano (420–475) e Intervalli in Sing (452). La riga della storia ("la tastiera e le pagine scorrono solo in orizzontale") non si è mai violata: il pager scorre in orizzontale; è il documento che scorre in verticale. Va chiusa #10 con la correzione qui sotto (non "non riproducibile").

**Specifica UI definitiva (correzione).**
- Nuova variante `short-portrait` in `index.css`: `@custom-variant short-portrait (@media (orientation: portrait) and (max-height: 43rem));` (688 px: appena sopra la soglia di 684).
- Con `short-portrait`: **Accordatore** `py-3 gap-4`, il blocco in alto (cerchio o lettura) alto `8.5rem` (136 px: lettura 96 + 8 + pillola 32) in entrambi gli stati, corsia `h-[clamp(8rem,26dvh,14rem)]` (148 px a 568, 186 a 664), comandi `min-h-12`: totale a 568 ≈ 24 + 136 + 16 + 148 + 16 + 48 = 388 px (budget 568 − 152 = 416). **Piano**: tastiera `h-[clamp(11rem,45dvh,28rem)]`, `py-3` (a 568: 256 + 48 + 12 + 24 = 340). **Intervalli (Sing)** e **Gradi (Sing)**: `gap-4`, `py-3` (≈ 396 a 568). La Start di Listen (396) già entra.
- Rete di sicurezza: se una pagina eccede comunque (lingue lunghe, font scalato), scorre **dentro** il pannello (`overflow-y-auto overscroll-y-contain`, `max-h-[calc(100dvh-9.5rem)]` = header 4 rem + barra 5.5 rem) e mai il documento, come già fa il landscape corto con `7.625rem`. L'intestazione e la barra restano ferme.
- Nessuna nuova altezza fissa in px sopra i 43 rem di altezza: il layout normale non cambia.

**Criteri di accettazione (sostituiscono).**
- Dato 320×568, 360×640, 375×667, 390×664 e 390×844 (portrait) e 844×390, 667×375 (landscape), su ognuna delle quattro pagine (Intervalli in Listen e Sing, Gradi in Listen e Sing, Piano, Accordatore), allora `document.documentElement.scrollHeight <= innerHeight` e una rotellina verticale sulla pagina non sposta `scrollY`.
- Dato 320×568, allora il pulsante Start (Intervalli, Gradi) e quello dell'Accordatore sono interamente nel viewport.
- Dato un'eccedenza forzata, allora lo scorrimento avviene nel pannello e non nel documento.
- Test: E2E `@layout` con le tre altezze critiche (568, 640, 664); regressione di #10.
- **Non verificato**: il comportamento su iPhone reale con `dvh` (la barra degli indirizzi cambia l'altezza durante lo scorrimento): da provare a mano.


---

# §Z. Richieste esplicite agli altri ruoli, conflitti, chiavi i18n

## Z.1 Richieste al musicologo (con la scelta attesa)

| # | Storia | Richiesta | Scelta attesa dal designer |
|---|---|---|---|
| M1 | S-02, S-35 | Numero massimo di risposte dopo S-35 | 15 (12 + M9, m10, M10). Oltre 15: 6 colonne in landscape (3 righe) |
| M2 | S-28 | Soglia di "Mixed up with": numero di scambi della stessa coppia | 2 scambi |
| M3 | S-32 | Minimo di tentativi per mostrare la tendenza; soglia di "centrata"; misura di stabilità | 5 tentativi; ±5 cent; deviazione standard mostrata come banda ±SD |
| M4 | S-36 | Nome dell'asse del livello con intervalli composti nelle sei lingue (`level.axis.compound`) | "Beyond the octave" e traduzioni brevi (≤ 22 caratteri) |
| M5 | S-40, S-38 | Funzione pura che dà `{ intervalId, direction } \| null` per l'intervallo cantato, con la direzione solo dal livello di soglia | restituisce `null` se non riconducibile; la direzione compare nella frase solo se differisce da quella chiesta |
| M6 | S-21 | Conferma che la forma con i due punti, senza articoli, è accettabile nelle sei lingue ("Era: Terza maggiore, discendente.") | sì; in alternativa chiavi di articolo per intervallo (13 × 6) che il designer sconsiglia |
| M7 | S-43 | Termini brevi per ♯/♭ nelle sei lingue; per de "Kreuz"/"Be" | come in S-43 |
| M8 | S-51 | Algoritmo di assegnazione dei livelli e delle note (4–5 domande d'ascolto crescenti, 2–3 note) | un'unica passata, una domanda per livello 1–4 (+ una per L5–L8 se serve), senza ritorno; esito = livello più alto superato |

## Z.2 Richieste all'engineering (con la scelta attesa)

| # | Storia | Richiesta | Scelta attesa |
|---|---|---|---|
| E1 | S-22 | Compare fuori dai limiti di `logic/question.ts` | trasporre la coppia di un'ottava dentro i limiti |
| E2 | S-24 | Accensione dei tasti con lo stesso modello `highlightPlan`/`sounding` di Gradi | timer per cambio di piano, mai per frame; `KeyStrip` spostato in modulo neutro con prop `lit` |
| E3 | S-37, S-02 | Soglie di layout (8 risposte per i semitoni, 12 per le 4 colonne) come costanti in `logic/levels.ts` | sì |
| E4 | S-45 | Prova dell'ascolto del bordone da parte del microfono (cuffie, altoparlante di telefono); filtro per frequenza | filtro ±25 cent mentre suona e volume ridotto; esito documentato |
| E5 | S-47 | Diapason passato come parametro, mai stato globale | sì (già nella storia) |
| E6 | S-51, S-53 | Flusso di onboarding dal passo Estensione direttamente all'app ("Measure again" dalle Impostazioni) | stato `startStep: 'range'` e ritorno all'app al termine |
| E7 | S-55 | Le lettere dei tasti del computer per posizione fisica (S-10, `event.code`) prima di S-55 | sì (`Z`/`X` per `KeyZ`/`KeyX`) |
| E8 | S-57 | Regola della sequenza come funzione pura con `now` esplicito, costanti `SEQUENCE_MS`, `READOUT_HOLD_MS` | sì |
| E9 | S-78 | Hook di pressione nel `Modal` (esito del `pointerdown` letto nel `click`) | sì |
| E10 | S-79 | Variante `short-portrait` in `index.css` e `max-h-[calc(100dvh-9.5rem)]` come rete di sicurezza del pager | sì |

## Z.3 Conflitti con `stories.md` e decisioni da registrare

1. **S-02** "13 risposte → 4 colonne": sostituito da 4 colonne fino a 12 e **5** da 13 a 15 (3 righe al massimo). Con 4 colonne e 4 righe il banner a 375 px lascia 171 px a una griglia che ne richiede 188.
2. **S-02** "feedback a destra": il feedback va a sinistra in landscape (stessa DOM order, posizionamento in griglia).
3. **S-21** "Era una terza maggiore, discendente.": sostituita dalla forma con i due punti ("It was: Major third, descending."): evita tabelle di articoli (M6).
4. **S-25** "etichetta visibile di una o due parole": diventa l'etichetta intera `sing.retry` su due righe se serve (WCAG 2.5.3); il cambio di `RecordBar` vale anche per il canto di Gradi.
5. **S-54** "in `muted`": sostituito da `zinc-600` fisso, perché i tasti sono bianchi in ogni tema.
6. **S-56**: scelta l'uscita "eccezione documentata" (nero ≥ 24×44, WCAG 2.5.8), non 32×44.
7. **S-60**: scartata (backlog). Se il PO la tiene, in Impostazioni e mai nella pagina Piano.
8. **S-53**: niente nuove voci (mezzo, baritono); il "range libero" è la carta "My range" + estremi a mano. Il secondo punto della storia esce dall'epica.
9. **S-45**: un solo controllo (bordone, toggle) al posto di "tocco sulla nota o sul readout" e "opzione".
10. **S-79** cambia natura: da "verificare" a "correggere" (riproducibile sotto 684 px di altezza); vanno aggiornati stima e fase (la correzione tocca Accordatore, Piano, Start in Sing).
11. **S-24**: i due tasti si riempiono "mentre suonano" e a riposo hanno entrambi il contorno; la storia diceva "contorno per la partenza, `accent-key` per l'arrivo": si perde la distinzione statica tra i due, ma si guadagna la coerenza con "solo mentre suonano".
12. **S-34**/**S-36**: il badge dell'esercizio non nomina più la direzione con un livello numerato; il suggerimento del foglio nomina l'asse (non c'è un'altra via per distinguere L5–L8).
13. **S-26/S-27**: nessuna UI (chiuse per il designer).

## Z.4 Nuove chiavi i18n (en esatto; il resto nei dizionari come indicato nelle storie)

`answers.compare` "Listen to the intervals"; `exercise.was` "It was: {name}, {direction}."; `exercise.chosen` "You chose: {name}."; `sing.sung` "You sang: {name}."; `sing.sungDirection` "You sang: {name}, {direction}."; `stats.confused` "Mixed up with {name}"; `stats.tend.flat` "Tends flat · {n} cents"; `stats.tend.sharp` "Tends sharp · {n} cents"; `stats.tend.centred` "Close to the note"; `stats.direction.all` "All"; `level.axis.compound` "Beyond the octave"; `settings.noteNames` "Note names"; `settings.sharps` "♯ Sharps"; `settings.flats` "♭ Flats"; `tuner.startLabel` "Turn on the microphone"; `tuner.reference` "Reference note"; `tuner.referenceShort` "Reference"; `settings.pitch` "Reference pitch"; `settings.pitchValue` "A4 = {hz} Hz"; `settings.pitchLower` "Lower the reference pitch"; `settings.pitchRaise` "Raise the reference pitch"; `onboarding.captured.low` "Lowest note: {note}."; `onboarding.captured.high` "Highest note: {note}."; `onboarding.chooseVoice` "Choose a voice"; `onboarding.setRange` "Set by hand"; `voice.mine` "My range"; `settings.measure` "Measure again"; `common.done` "Done"; `placement.start` "Take a short test"; `placement.ear.progress` "Question {n} of {total}"; `placement.voice.progress` "Note {n} of {total}"; `placement.noted` "Noted"; `placement.skipVoice` "Skip singing"; `placement.result` "Where to start"; `placement.use` "Start here"; `placement.pick` "I’ll choose myself"; `piano.octaveDown` "Octave down"; `piano.octaveUp` "Octave up"; `piano.base` "Keys start at {note}."; `piano.reading` "{low} and {high}: {interval}."; `intervals.min` "At least {n} intervals."

Ogni chiave nuova richiede le sei lingue e il test `translations.test.ts` (chiavi e segnaposto); le etichette visibili che sono anche il nome di un controllo contengono lo stesso testo (WCAG 2.5.3).

## Z.5 Incertezze finali

- Lettori di schermo (VoiceOver, TalkBack, NVDA): nessuna prova. Le regioni `status`/`alert` di S-48, S-57, S-72, S-74 e le assenze di `aria-pressed` di S-58 sono scelte di buona pratica non verificate sul campo.
- iPhone/WebKit/Firefox: non provati. In particolare il gesto sul bordo della tastiera (S-55), `dvh` con barre dinamiche (S-79), il bordone e il microfono (S-45).
- Tema scuro e altre palette: solo i test dei token (`palettes.test.ts`); nessuno screenshot. L'unica scelta che dipende da un contrasto non coperto è S-54 (risolta con colori fissi).
- Altezze dei layout di landscape (S-02, S-03): calcolate dalle parti misurate; l'E2E è l'arbitro. I casi L3 con il banner sono eccezioni dichiarate.
- Lunghezze di de/fr/pt/es: stimate, non misurate; ogni criterio "non troncato a 320 px" richiede la prova nelle sei lingue (`languages.spec`).
