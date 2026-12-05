# Intervals – Ear training

Web app (PWA) for training musical interval recognition. The interface is available in Italian and English (selectable in settings; by default it follows the browser language) and is mobile-first.
Audio is generated with the native Web Audio API (no audio files, no audio libraries). There is no backend: only the
settings are stored in `localStorage`.

The piano timbre is synthesized (`src/audio/piano.ts`): inharmonic partials (stretched like stiff strings, with the
fundamental kept exactly in tune, inharmonicity capped so it does not sound bell-like), a spectrum and decay that
depend on the register (richer and longer in the bass, soft roll-off above ~2.5 kHz so the treble is not shrill),
higher partials that die out faster so the tone darkens over time, a two-stage decay, slightly detuned unison strings
that beat gently, and a short filtered-noise hammer strike. With many simultaneous notes the number of partials per
note is reduced to keep the load low on mobile.

## Modes

- **Answer**: listen to the interval and choose the answer with the buttons.
- **Sing**: the app plays the starting note and you sing the requested interval. The microphone detects the pitch
  (YIN algorithm, in `src/audio/pitch.ts`) and an indicator shows the deviation in cents from the target. The note is
  considered in tune if it stays within the tolerance (default ±25 cents, adjustable) for about 0.6 s.
  - Microphone audio never leaves the device; the microphone is turned off when you return to the start screen or
    when the page goes to the background.
  - The comparison ignores octaves: you can sing in your own octave.
  - The microphone requires HTTPS (or `localhost`) and user consent. Headphones prevent the reference note from
    feeding back into the microphone.
- **Voice** (S/A/T/B): restricts both notes of the question to the range of the voice (S C4–G5, A G3–D5, T C3–G4,
  B E2–D4). "Free" keeps the generic range.

- **Piano**: second page of the home screen, reachable with a horizontal swipe or from the tabs at the top
  (*Training* / *Piano*). A polyphonic 88-key on-screen keyboard (A0–C8) that scrolls horizontally, opened on
  middle C (the only label); notes last as long as the key is held, with a minimum duration for very short taps. It uses the volume and timbre from the settings.
  On desktop you can also play with the computer keyboard (A S D F G H J K, black keys W E T Y U). The pages are
  laid out side by side with native `scroll-snap` (`components/HomePager.tsx`) and the tabs are hidden during exercises.

## Requirements

Node.js 20+ and npm.

## Commands

```bash
npm install        # install dependencies
npm run dev        # development server (http://localhost:5173)
npm run build      # type-check + production build in dist/
npm run preview    # serve the dist/ build locally
npm test           # Vitest tests (frequencies, levels, questions, storage, pitch detection)
npm run lint       # ESLint
```

To try the app on a phone on the same network: `npm run dev -- --host` and open the address shown.
Note: the service worker is registered only in the build (`npm run build && npm run preview`), not in `dev`.

## Structure

```
src/
  audio/       engine.ts (AudioContext, playNote, playInterval, stopAll), envelope.ts (ADSR), piano.ts (piano model), midi.ts,
               pitch.ts (YIN), useMicPitch.ts (microphone)
  i18n/        translations.ts (it/en dictionaries), index.tsx (provider and useI18n hook), labels.ts
  logic/       piano.ts (88 keys), intervals.ts, levels.ts, modes.ts, question.ts (question generation), voices.ts (ranges),
               singing.ts (cents, hold, note names)
  components/  Start, HomePager, Piano, Exercise, SingExercise, SessionBar, AnswerButtons, Settings, icons
  storage.ts   versioned settings in localStorage
  theme.ts     light/dark theme (system + override)
scripts/generate-icons.mjs   regenerates the PNG icons from public/favicon.svg (requires Playwright)
```

## Deploy to Vercel

1. Push the repository to GitHub.
2. On [vercel.com](https://vercel.com) → **Add New… → Project** → import the repository from GitHub.
3. Project settings:
   - **Root Directory**: leave empty (repository root)
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: default (`npm install`)
4. **Deploy**. Every push to the production branch triggers a new deployment; other branches generate previews.

The free plan (Hobby) is sufficient: it is a static site. Security headers (CSP, Permissions-Policy, etc.) are defined in `vercel.json` and applied automatically.
