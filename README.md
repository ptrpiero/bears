# Bears – Ear training for intervals, scale degrees and singing

**Train your ear and voice on intervals and scale degrees. No account, works offline.**

Web app (PWA) for practising intervals, relative pitch and singing. The interface is available in English, Italian, Spanish, Brazilian Portuguese, French and German (selectable in settings; *Auto*, the default, follows the browser languages, with English for any other) and is mobile-first.
Audio is generated with the native Web Audio API (no audio files, no audio libraries). There is no backend: the
settings, the statistics and the adaptive scores are stored in `localStorage`.

The piano timbre is synthesized (`src/shared/audio/piano.ts`): inharmonic partials (stretched like stiff strings, with the
fundamental kept exactly in tune, inharmonicity capped so it does not sound bell-like), a spectrum and decay that
depend on the register (richer and longer in the bass, soft roll-off above ~2.5 kHz so the treble is not shrill),
higher partials that die out faster so the tone darkens over time, a two-stage decay, slightly detuned unison strings
that beat gently, and a short filtered-noise hammer strike. With many simultaneous notes the number of partials per
note is reduced to keep the load low on mobile.

## First run

A short, skippable setup, the same for listening and singing. First your voice, which sets the notes of the singing
exercises: pick Soprano, Alto, Tenor or Bass (one or more), or let the app measure it: hold your lowest, then your highest
comfortable note (a ring fills while the note is held), and it selects every voice that fits. Pitch alone cannot tell a
low female voice from a high male one, so a range where Alto and Tenor overlap selects both. Then your level (not sure, beginner, intermediate, advanced), which sets the
starting level of both practices. The microphone is asked for only if you choose to measure. The setup can be run again
from Settings.

## Modes

- **Listen** / **Sing**: two cards at the top of the Intervals page switch between them. Each question plays as soon
  as it appears; with *Play the question: On tap* (Settings, sound) it waits for the play button instead, e.g. so a
  screen reader can finish speaking first.
- **Listen**: listen to the interval and choose the answer with the buttons.
- **Sing**: the app plays the starting note and shows the requested interval (e.g. "Major third" with an up arrow,
  "=" for unison). You sing **only the target note**, in any octave. Recording starts when you tap the microphone
  button (before that you can listen again and hum freely) and ends after a moment of silence, with a second tap, or as soon as the right note has been held for a moment.
  The microphone detects the pitch (YIN algorithm, in `src/shared/audio/pitch.ts`); the last stable note is compared with
  the target regardless of octave: it is right within the tolerance setting (default ±25 cents) and "almost" up to
  twice that.
  - **Levels** of their own, from close notes to leaps: 1 = unison and major second (ascending), 2 = + minor second
    and thirds (ascending, descending too after three good rounds in a row), 3 = + fourth, fifth and octave, 4 = all.
    The custom level can include the unison and keeps the direction choice. Picking *Custom* in the level picker (of
    either practice) opens a sheet with its intervals.
  - **Feedback**: *guided* (default) shows a lane with the target band and a dot that follows your voice, and also
    announces "go higher / go lower / in tune" to screen readers (at most once a second) and vibrates briefly when the
    voice enters the band; *unguided* (in Settings) shows only that the microphone hears you. The result shows a keyboard strip with start, target and
    sung note, the error in cents against the tolerance, and a button that plays your note and then the right one.
  - **Hints** (icons with a short label): passing scale, live guide for this question (when unguided), target note.
  - **Score**: 3 stars at the first attempt without hints, 2 within three attempts, 1 with hints, 0 after the third
    attempt or when skipped. Statistics keep these per interval.
  - Microphone audio never leaves the device; the microphone is turned off when you return to the start screen or
    when the page goes to the background.
  - The microphone requires HTTPS (or `localhost`) and user consent. Headphones prevent the reference note from
    feeding back into the microphone.
- **Degrees**: available alongside *Intervals* in *Training*, with the same Listen / Sing toggle. A short cadence
  sets the key, then a note plays and you name its scale degree (the tonic is always 1; levels go from the first
  degrees to the whole major scale, then minor and the chromatic degrees, with a wide register and melodies and
  chords too, or a custom set of degrees), or sing it. After every answer the note's path home is available, and the
  degree keys let you compare. It has its own statistics section (the *Intervals / Scale* switch in the statistics
  sheet) and shares the day streak. Details and decisions: `docs/functional/README.md`.
- **Voice** (S/A/T/B): restricts both notes of every singing question to the range of the voice (S C4–G5,
  A G3–D5, T C3–G4, B E2–D4). It is set by the first-run setup and by the voice chips of *Sing* on the Intervals page; with more than one voice selected the questions use their combined range. Listening does not depend on the
  voice: its questions start between C3 and C5 and never go below A2.

- **Piano**: rightmost page of the home screen, reachable with a horizontal swipe or from the tab bar at
  the bottom (*Tuner* / *Training* / *Piano*). The app opens on *Training* and remembers the last selected exercise type. Back from a tool or exercise returns to *Training*. A polyphonic 88-key on-screen keyboard (A0–C8) that scrolls horizontally, opened on
  middle C; notes last as long as the key is held, with a minimum duration for very short taps. It uses the volume and timbre from the settings.
  Above the keys it names the notes you play and, with two keys, the interval between them; after an exercise a
  chip replays its last question and highlights its keys.
  On desktop you can also play with the computer keyboard (A S D F G H J K, black keys W E T Y U). The pages are
  laid out side by side with native `scroll-snap` (`shell/components/HomePager.tsx`) and the tab bar is hidden during exercises.

- **Adaptive questions**: intervals you get wrong come back more often, tracked separately for each practice and
  direction (a descending minor third can be weak while the ascending one is not). The boost is bounded (at most 3×,
  no item above 40% of the questions, never the same one more than twice in a row) and old mistakes fade quickly
  (half of their weight is gone after a day), so every interval of the level keeps coming up.

- **Levels**: after a few mistakes the app gently offers the previous level; once every interval of the level is
  answered well (listening: 80% of the last 10 answers; singing: 2 stars on average over the last 6 rounds) on at
  least two different days, it offers the next one. Both can be ignored.

- **Statistics** (chart button in the header): for each practice, exercises, accuracy or score, the best day (most
  right answers or stars in a day), a 30-day chart and the score per interval. The flame in the header counts the
  consecutive days of practice and appears from the first day.

- **Themes** (palette button in the header): light, dark or *Auto* (the default, following the device), and four
  colour palettes: Sky (sky blue, default), Kiwi (acid green), Lemonade (lemon yellow) and Bubblegum (pink). Each palette recolours the whole interface (actions,
  progress, right and wrong answers) and has its own logo, with headphones in the palette's main colour.

- **Tuner**: leftmost page of the home screen. At rest a sample voice plays on the chart to show what it does. Tap to start the microphone; it shows the nearest note, the error in
  cents and a chart with the note as a line in the middle, the in-tune band around it (as wide as the singing
  tolerance) and the neighbouring notes at the edges, where your voice draws a trail over the last 4 seconds, so you
  see both the error and how steady you are. When you stop singing the last note stays, dimmed. Nothing is
  graded. The microphone stops when you leave the page or the app goes to the background. It is meant for the voice
  (70–1200 Hz): low instruments such as the bass guitar are out of range.

## Search engines

The interactive app lives at `/`. Vite transforms the small HTML entry files for `/en/`, `/it/`, `/es/`,
`/pt/`, `/fr/` and `/de/` using `src/landing/render.ts` in both development and production. Run
`npm run build` to emit complete HTML under `dist/<id>/index.html`. The presentation pages work without
JavaScript. Their entry module loads the shared styling, fonts and analytics. See the
[desktop](docs/landing/en-1440.webp) and [mobile](docs/landing/pt-390.webp) examples.

- Edit copy and FAQs in `src/landing/locales/<id>.ts` using the fields in `content.ts`. Check the musical
  terminology against the app dictionary. Regenerate preview images with `node scripts/generate-og-image.mjs`.
- For a new language, register its app dictionary and metadata, add a landing translation, register it
  in `pages` and `og` in the renderer, copy an HTML entry to `<id>/index.html`, add a social image target
  and extend the expected locale list in the SEO tests. Routes use app IDs. For Brazilian Portuguese
  the ID is `pt`, the HTML and hreflang tag is `pt-BR` and the Open Graph locale is `pt_BR`.
- App links use `/?lang=<id>` to guide Auto for that visit. The app removes the hint from the URL,
  honours explicit preferences and leaves saved settings unchanged. A direct visit follows the usual
  browser or saved language. The service worker keeps the presentation pages and crawler files separate
  from the offline app.
- `scripts/seo.ts` defines the production origin, generates the sitemap and robots file, and supplies
  reciprocal alternates to the template. The six equivalent pages use English as the fallback
  (`x-default`) for unmatched languages. The app has its own canonical URL outside that group.
  Each landing page describes a `WebPage` whose main entity is the same free `WebApplication`.
- Run `npx playwright test e2e/seo.spec.ts e2e/languages.spec.ts e2e/pwa.spec.ts` with Chromium
  installed. After deployment, check the redirects and submit the sitemap in Search Console.

## Font

Headings and buttons use the system rounded face on Apple devices and, elsewhere, **Nunito** (latin subset, bold),
self-hosted from the `@fontsource/nunito` package and precached for offline use: no external font service, so the
CSP keeps `font-src 'self'`. Nunito is © The Nunito Project Authors, licensed under the
[SIL Open Font License 1.1](https://openfontlicense.org) (the licence text ships in
`node_modules/@fontsource/nunito/LICENSE`).

## Privacy

No account, no cookies, no cross-site tracking. Settings, statistics and progress stay in the browser's `localStorage`: the
statistics reset clears statistics and progress, deleting the site's data in the browser clears everything. The
microphone audio is analysed on the device and never saved or sent. The hosting provider (Vercel) processes IP
addresses and access logs, as any web server does. Vercel Web Analytics counts visits and Vercel Speed Insights measures loading
performance (Core Web Vitals), for analytics only, anonymously and without cookies (page, referrer, country, browser, OS, device type,
loading times; nothing that identifies a visitor is kept beyond 24 hours). The source code is public on GitHub (`ptrpiero/bears`). The same
short notice, with a link to the repository, is in the app, at the bottom of Settings.

## Requirements

Node.js 20+ and npm.

## Commands

```bash
npm install        # install dependencies
npm run dev        # development server (http://localhost:5173)
npm run build      # type-check + production build in dist/
npm run preview    # serve the dist/ build locally
npm test           # unit + component tests (Vitest)
npm run test:e2e   # end-to-end tests (Playwright, production build)
npm run lint       # ESLint
```

To try the app on a phone on the same network: `npm run dev -- --host` and open the address shown.
Note: the service worker is registered only in the build (`npm run build && npm run preview`), not in `dev`. After a deploy, an
open app shows a small "New version available – Reload" notice (on the home screen, never during an exercise); the new
version is used from that tap, or from the next launch once every window of the app is closed.

## Audio and tuning

All pitches use twelve-tone equal temperament with A4 at 440 Hz. The Web Audio playback engine schedules synthesized notes from the timing and gain envelopes in `core/audio/envelope.ts`. `shared/audio/context.ts` handles the browser AudioContext and interruption lifecycle. Capture has its own context in `core/audio/useMicPitch.ts`, which reads the microphone and reports pitch frames.

## Tests

| Suite | Command | Where | What |
|---|---|---|---|
| Unit | `npm run test:unit` | `src/**/*.test.ts` | pure logic (Vitest, Node) |
| Component | `npm run test:component` | `src/**/*.test.tsx` | `App.tsx` flows and components in happy-dom (Testing Library), audio engine, microphone and question generation replaced by fakes (`src/test/`) |
| End-to-end | `npm run test:e2e` | `e2e/**/*.spec.ts` | the production build in Chromium (Playwright): real audio engine, real pitch detection fed by a fake microphone, layout on phone / phone landscape / desktop, CSP, service worker; smoke and listening tests also on WebKit and Firefox (`PW_WEBKIT=1 npx playwright test --project webkit`, `PW_FIREFOX=1 … --project firefox`, separate CI jobs) |

`npm test` runs unit and component tests. The end-to-end suite builds the app and serves it with `vite preview`, which
sends the same security headers as `vercel.json`; the first time, install the browser with
`npx playwright install chromium` (`PW_CHROMIUM_PATH` can point to another Chromium build of the same version).
`npm run test:e2e:ui` opens Playwright's UI mode. CI (`.github/workflows/ci.yml`) runs lint, build, unit, component
and end-to-end tests as separate jobs on every pull request and on pushes to `main`, `develop` and `preview`.

## Structure

```
src/
  app/         App.tsx's state hooks: persisted state, round reducer, playback, sing round, sing attempt, level suggestion,
               day streak, mic frames
  audio/       engine.ts (AudioContext, playNote, playInterval, playSequence, startHeldNote, stopAll), envelope.ts (ADSR,
               gain schedules, durations), context.ts (AudioContext constructor, audioSession), piano.ts (piano model),
               midi.ts, pitch.ts (YIN), useMicPitch.ts (microphone)
  i18n/        locales/ (one module per language: dictionary, name, tag, note names), translations.ts (registry,
               plurals), format.ts (note names, numbers), index.tsx (provider and useI18n hook), labels.ts
  logic/       piano.ts (88 keys), intervals.ts, levels.ts, modes.ts, question.ts (question generation), voices.ts (ranges),
               singing.ts (cents, note names), attempt.ts (note segmentation, evaluation), score.ts (stars), scale.ts,
               adaptive.ts (question weights), mastery.ts (level-up), pool.ts (question pool), session.ts (round results,
               level suggestions), stats.ts (statistics), tuner.ts, install.ts, palettes.ts (colour palettes and their logos),
               settings.ts (settings model, defaults, validation), mic.ts (microphone status messages)
  components/  Header, HomePager, Onboarding, Start, Piano, Tuner, Exercise, SingExercise (SingAids, SingResult, RecordBar,
               useVoiceMeters), SingFeedback, AnswerButtons,
               SessionBar, SuggestionBanner, Stats, Settings, Themes, Privacy, IntervalSheet, OptionSheet, ConfirmDialog, Modal,
               UpdateNotice, SaveNotice, icons
  core/storage/storage.ts   versioned settings, statistics and adaptive scores in localStorage (keys, versions, migrations)
  shell/theme.ts     light/dark theme (system + override) and palette applied to the page
  test/        component test setup and helpers (fake audio engine and microphone, seeded storage, queued questions)
e2e/         Playwright tests: fixtures.ts (seeded storage, seeded Math.random, fake microphone, CSP and error guards), pages/
public/logo-*.svg            the logo recoloured for each palette (public/favicon.svg is the sky blue one)
public/favicon-small*.svg    the favicon: a simplified logo (head and headphones) legible at 16–32 px, per palette
scripts/generate-icons.mjs   regenerates the PNG icons from public/favicon.svg (requires Playwright)
scripts/generate-og-image.mjs  regenerates the link preview images public/og-image*.png (requires Playwright)
src/landing/                 shared presentation template, typed translations and style entry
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
4. **Analytics** tab → **Enable** Web Analytics (the app loads its script from `/_vercel/insights/`; without it
   enabled the request fails silently).
5. **Speed Insights** tab → **Enable** (script from `/_vercel/speed-insights/`; same silent failure when disabled).
6. **Domains** tab → use `https://www.getbears.app` as the production origin. Preserve the path when
   redirecting the bare domain to www. Keep the configured origin in `scripts/seo.ts` in sync.
7. **Deploy**. Every push to the production branch triggers a new deployment; other branches generate previews.

The free plan (Hobby) is sufficient: it is a static site. Security headers (CSP, Permissions-Policy, etc.) are defined in `vercel.json` and applied automatically.

## License

[MIT](LICENSE) © 2026 Piero Petri. The license covers the source code; the Nunito font keeps its own license (see **Font**).
