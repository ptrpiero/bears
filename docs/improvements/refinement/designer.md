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
- `AnswerButtons`: `ids.length <= 8` → seconda riga `text-xs text-muted` con `semitoneLabel`; altrimenti niente riga (il nome accessibile non cambia: i semitoni non sono nel nome del pulsante tra i due, restano visibili e quindi letti solo finché presenti; con più di 8 risposte il lettore legge abbreviazione e nome completo).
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

