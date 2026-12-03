# Intervalli – Ear training

App web (PWA) per allenare il riconoscimento degli intervalli musicali. Interfaccia in italiano e inglese (selezionabile dalle impostazioni; di default segue la lingua del browser), mobile-first.
Audio generato con la Web Audio API nativa (nessun file audio, nessuna libreria audio). Nessun backend: solo le
impostazioni sono salvate in `localStorage`.

## Modalità

- **Rispondi**: si ascolta l'intervallo e si sceglie la risposta con i pulsanti.
- **Canta**: l'app suona la nota di partenza e si canta l'intervallo richiesto. Il microfono rileva l'altezza
  (algoritmo YIN, in `src/audio/pitch.ts`) e un indicatore mostra lo scarto in cent dal bersaglio. La nota è
  considerata intonata se resta entro la tolleranza (default ±25 cent, regolabile) per circa 0,6 s.
  - L'audio del microfono non lascia il dispositivo; il microfono si spegne tornando alla schermata iniziale o
    mettendo la pagina in background.
  - Il confronto ignora le ottave: si può cantare nella propria ottava.
  - Il microfono richiede HTTPS (o `localhost`) e il consenso dell'utente. Le cuffie evitano che la nota di riferimento
    rientri nel microfono.
- **Voce** (S/A/T/B): limita entrambe le note del quesito all'estensione della voce (S C4–G5, A G3–D5, T C3–G4,
  B E2–D4). "Libera" mantiene l'estensione generica.

- **Piano**: seconda pagina della home, raggiungibile con uno swipe laterale o dalle schede in alto
  (*Allenamento* / *Piano*). Tastiera a schermo polifonica a 88 tasti (La0–Do8) che scorre in orizzontale, aperta sul
  Do centrale (unica etichetta); le note durano finché il tasto è premuto, con una durata minima per i tap brevissimi. Usa volume e timbro delle impostazioni.
  Su desktop si suona anche con la tastiera del computer (A S D F G H J K, neri W E T Y U). Le pagine sono
  affiancate con `scroll-snap` nativo (`components/HomePager.tsx`) e le schede sono nascoste durante gli esercizi.

## Requisiti

Node.js 20+ e npm.

## Comandi

```bash
npm install        # installa le dipendenze
npm run dev        # server di sviluppo (http://localhost:5173)
npm run build      # type-check + build di produzione in dist/
npm run preview    # serve la build di dist/ in locale
npm test           # test Vitest (frequenze, livelli, quesiti, storage, rilevamento altezza)
npm run lint       # ESLint
```

Per provare l'app sul telefono nella stessa rete: `npm run dev -- --host` e apri l'indirizzo mostrato.
Nota: il service worker si registra solo nella build (`npm run build && npm run preview`), non in `dev`.

## Struttura

```
src/
  audio/       engine.ts (AudioContext, playNote, playInterval, stopAll), envelope.ts (ADSR, armoniche), midi.ts,
               pitch.ts (YIN), useMicPitch.ts (microfono)
  i18n/        translations.ts (dizionari it/en), index.tsx (provider e hook useI18n), labels.ts
  logic/       piano.ts (88 tasti), intervals.ts, levels.ts, modes.ts, question.ts (generazione quesiti), voices.ts (estensioni),
               singing.ts (cent, tenuta, nomi delle note)
  components/  Start, HomePager, Piano, Exercise, SingExercise, SessionBar, AnswerButtons, Settings, icons
  storage.ts   impostazioni versionate in localStorage
  theme.ts     tema chiaro/scuro (sistema + override)
scripts/generate-icons.mjs   rigenera le icone PNG da public/favicon.svg (richiede Playwright)
```

## Deploy su Vercel

1. Pusha il repository su GitHub.
2. Su [vercel.com](https://vercel.com) → **Add New… → Project** → importa il repository da GitHub.
3. Impostazioni del progetto:
   - **Root Directory**: lasciare vuoto (radice del repository)
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: predefinito (`npm install`)
4. **Deploy**. Ogni push sul branch di produzione genera un nuovo deploy; gli altri branch generano anteprime.

Il piano gratuito (Hobby) è sufficiente: è un sito statico.
