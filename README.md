# Intervalli – Ear training

App web (PWA) per allenare il riconoscimento degli intervalli musicali. Interfaccia in italiano e inglese (selezionabile dalle impostazioni; di default segue la lingua del browser), mobile-first.
Audio generato con la Web Audio API nativa (nessun file audio, nessuna libreria audio). Nessun backend: solo le
impostazioni sono salvate in `localStorage`.

## Requisiti

Node.js 20+ e npm.

## Comandi

```bash
npm install        # installa le dipendenze
npm run dev        # server di sviluppo (http://localhost:5173)
npm run build      # type-check + build di produzione in dist/
npm run preview    # serve la build di dist/ in locale
npm test           # test Vitest (frequenze, livelli, quesiti, storage)
npm run lint       # ESLint
```

Per provare l'app sul telefono nella stessa rete: `npm run dev -- --host` e apri l'indirizzo mostrato.
Nota: il service worker si registra solo nella build (`npm run build && npm run preview`), non in `dev`.

## Struttura

```
src/
  audio/       engine.ts (AudioContext, playNote, playInterval, stopAll), envelope.ts (ADSR, armoniche), midi.ts
  i18n/        translations.ts (dizionari it/en), index.tsx (provider e hook useI18n), labels.ts
  logic/       intervals.ts, levels.ts, modes.ts, question.ts (generazione quesiti)
  components/  Start, Exercise, AnswerButtons, Settings, icons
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
