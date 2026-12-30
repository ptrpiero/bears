# Bears – Ear training for intervals, scale degrees and singing

Bears is a mobile-first PWA for ear training: intervals and scale degrees, by listening and by singing, with a section
to warm up and train the voice. It needs no account and works offline. It is built with React 19, TypeScript, Vite and
Tailwind 4. There is no backend: settings, statistics and adaptive scores are stored in `localStorage`. All sound is
synthesized with the Web Audio API, with no audio files or audio libraries. The interface is in English, Italian,
Spanish, Brazilian Portuguese, French and German.

## Features

The full tour is in [docs/features.md](docs/features.md).

- **Intervals**: name an interval by ear, or sing its target note. [More](docs/features.md#training-intervals)
- **Degrees**: name or sing a scale degree after a cadence. [More](docs/features.md#training-degrees), [decisions](docs/functional/README.md)
- **Voice**: a guided warm-up of a few minutes and short exercises such as Hold a note, Scale, Arpeggios and Leaps. [More](docs/features.md#voice)
- **Piano**: an 88-key on-screen keyboard with a synthesized timbre. [More](docs/features.md#piano)
- **Tuner**: the nearest note, the error in cents and a trail of the voice. [More](docs/features.md#tuner)
- **Progress**: levels, adaptive questions, statistics and a day streak. [More](docs/features.md#statistics-streak-and-themes)
- **Setup**: a skippable first run that sets the voice range and the starting levels. [More](docs/features.md#first-run)

## Quick start

Requires Node.js 22 (the version CI uses) and npm.

```bash
npm install
npm run dev              # http://localhost:5173
npm run dev -- --host    # also reachable from a phone on the same network
```

The service worker is registered only in the production build: `npm run build && npm run preview`.

## Environment variables

Every variable is optional and read when the app is built.

| Variable | What it does |
|---|---|
| `VITE_VOICE_GLIDES` | `on` adds Lip trill and Siren to Voice's warm-up. Unset, or with any other value, both are hidden: the app does not recognise the lip trill well enough yet |

For one build, `VITE_VOICE_GLIDES=on npm run build`; on your computer, a line in `.env.local`, which Git ignores; on
Vercel, **Settings → Environment Variables**, then a new deploy. The component and E2E tests ignore a local `.env` file.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | type-check (`tsc -b`) and production build in `dist/` |
| `npm run preview` | serve `dist/` on port 4173 with the headers of `vercel.json` |
| `npm run lint` | ESLint, including the source layout rules |
| `npm test` | unit and component tests, one run |
| `npm run test:unit` | unit tests only |
| `npm run test:component` | component tests only |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright on the production build |
| `npm run test:e2e:ui` | the same in Playwright's UI mode |

## Project structure

```
src/
  main.tsx, App.tsx   entry and app state
  shell/              app chrome: home pager, header, settings, theme, update notice
  features/<name>/    intervals, functional (Degrees), voice, piano, tuner, onboarding, stats
  core/<name>/        app-specific modules shared by features: audio, i18n, storage, settings, intervals, singing, ui…
  shared/<name>/      app-agnostic modules: audio (pitch, MIDI, piano model), logic (days, hold, announce, intro), app (deferred views)
  landing/            static presentation pages
  test/               component-test helpers and fakes
e2e/                  Playwright tests
scripts/              ESLint layout rule, SEO files, icon and preview generators, bundle check
docs/                 features, decisions (ADRs), Degrees design, presentation pages
```

Inside a module: `logic/` (pure), `app/` (hooks), `components/`, `flows/` (App flow tests). Imports go only downward,
never between features, and from outside a feature only through its `index.ts`. ESLint enforces this with
`scripts/eslint-boundaries.js`. The rules and their reasons are in [ADR 0001](docs/decisions/0001-source-layout.md).

## Architecture in brief

- `App.tsx` and its hooks hold all state. `usePersistentState` saves it under versioned `localStorage` keys with
  migrations, so a version bump never resets user data.
- Rules (levels, question generation, adaptive weights, mastery, scoring, statistics) live in framework-free `logic/`
  modules with an injectable random source.
- Playback schedules synthesized notes on the Web Audio API. Capture detects pitch with YIN on its own audio context.
- Heavy views and sheets are lazy chunks. CI keeps a budget on the startup JavaScript.
- A strict CSP in `vercel.json` allows only same-origin scripts, styles, fonts and images.

## Testing

| Suite | Files | Runs in |
|---|---|---|
| Unit | `src/**/*.test.ts` | Vitest, Node |
| Component | `src/**/*.test.tsx` | Vitest, happy-dom, Testing Library; audio, microphone and question generation are faked (`src/test/`) |
| End-to-end | `e2e/**/*.spec.ts` | Playwright, the production build served by `vite preview` |

- **Projects and tags.** Untagged E2E tests run on `phone` (Pixel 7). `@layout` tests also run on `phone-landscape`
  and `desktop`. `@landscape` tests run only sideways. `@engines` tests also run on WebKit and Firefox when enabled.
- **Browsers.** Install Chromium once with `npx playwright install chromium` (`PW_CHROMIUM_PATH` can point to a
  matching build). WebKit and Firefox are opt-in: `PW_WEBKIT=1 npx playwright test --project webkit` and
  `PW_FIREFOX=1 npx playwright test --project firefox`, after `npx playwright install webkit firefox`.
- **Chromium in CI.** Four jobs take every fourth test from the same Playwright list, spreading long Voice
  exercises across runners. To reproduce the first job locally, run `node scripts/e2e-shard.mjs 1 4 > /tmp/bears-tests.txt`
  and `npm run test:e2e -- --workers=2 --test-list=/tmp/bears-tests.txt`. The usual local command runs all tests.
- **A single test.** `npx vitest run path/to/file.test.ts`, `npx vitest run -t "name"`,
  `npx playwright test e2e/singing.spec.ts --project phone`.
- **Debugging.** `npm run test:e2e:ui`, `npx playwright test --debug`, or `--trace on` to record a trace.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Area rules for contributors and agents are in [CLAUDE.md](CLAUDE.md) and in
the `CLAUDE.md` file of each folder.

## Search engines

The presentation pages `/en/`, `/it/`, `/es/`, `/pt/`, `/fr/` and `/de/` are generated from `src/landing/`. Editing,
adding a language and SEO checks: [docs/landing/README.md](docs/landing/README.md).

## Deploy

1. On [vercel.com](https://vercel.com): **Add New… → Project**, then import the repository from GitHub.
2. Settings: Root Directory empty, Framework Preset **Vite**, Build Command `npm run build`, Output Directory
   `dist`, Install Command default.
3. **Analytics** tab: enable Web Analytics (`/_vercel/insights/`; disabled, the request fails silently).
4. **Speed Insights** tab: enable it (`/_vercel/speed-insights/`; the same when disabled).
5. **Domains** tab: use `https://www.getbears.app` as the production origin and redirect the bare domain to www,
   keeping the path. Keep the origin in `scripts/seo.ts` in sync.
6. **Deploy.** Every push to the production branch deploys; other branches get previews.

The Hobby plan is enough for a static site. Security headers are defined in `vercel.json`.

## Privacy

No account, no cookies, no cross-site tracking. Settings, statistics and progress stay in the browser's
`localStorage`. The statistics reset clears statistics and progress; clearing the site's data clears everything.
Microphone audio is analysed on the device and never saved or sent. Vercel, the host, sees IP addresses and access
logs. Vercel Web Analytics and Speed Insights count visits and measure loading speed, anonymously and without cookies.
The same notice, with a link to this repository, is at the bottom of Settings.

## Font

Headings and buttons use the system rounded face on Apple devices and **Nunito** elsewhere, self-hosted from
`@fontsource/nunito` and precached. Nunito is © The Nunito Project Authors, under the
[SIL Open Font License 1.1](https://openfontlicense.org).

## License

[MIT](LICENSE) © 2026 Piero Petri. The license covers the source code; Nunito keeps its own license.
