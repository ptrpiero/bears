import { test as base, expect, type Page } from '@playwright/test';
import type { Attempt } from '../src/core/intervals/logic/stats';
import { emptyHistory, recordAttempt } from '../src/core/intervals/logic/stats';
import { sanitizeSettings, type Settings } from '../src/core/settings/logic/settings';
import { saveSettings, saveStats } from '../src/core/storage/storage';
import { saveFunctional } from '../src/features/functional/storage';
import { emptyVoiceData, type VoiceData } from '../src/features/voice/logic/data';
import { saveVoice } from '../src/features/voice/storage';
import { functionalData, type FunctionalSeed } from '../src/test/functional';

/** Defaults of every seeded test: past the onboarding, in English, one fixed voice, on Intervals (a new player starts on In key). */
export const SEED_SETTINGS: Partial<Settings> = { onboarded: true, language: 'en', voices: ['S'], trainingDomain: 'intervals' };

export interface SeedOptions {
  /** Merged over SEED_SETTINGS; `null` leaves the settings out (a first run). */
  settings?: Partial<Settings> | null;
  stats?: readonly Attempt[];
  /**
   * The functional (Degrees) key: the chosen level and the answers given, built with the app's own functions.
   * An answer without a `date` counts as the day the seed is built: pass an explicit date when a test depends on "today".
   */
  functional?: FunctionalSeed;
  /** Voice's own key, over an empty one. */
  voice?: Partial<VoiceData>;
}

/** Test-side handle of the fake microphone installed by the `voice` fixture. */
export interface FakeVoice {
  /** A steady sine at `hz` from now on. */
  sing(hz: number): Promise<void>;
  /** A sine that goes through these frequencies, evenly in `ms`, and stays on the last. */
  glide(hz: readonly number[], ms: number): Promise<void>;
  silence(): Promise<void>;
  /** The next getUserMedia call rejects with NotAllowedError. */
  deny(): Promise<void>;
  /** readyState of the track handed out by the last getUserMedia call. */
  trackState(): Promise<MediaStreamTrackState | null>;
  /** Tracks handed out by getUserMedia that are still live (0 = no microphone left open). */
  liveTracks(): Promise<number>;
  /** From now on getUserMedia waits, as while the permission prompt is open, until `grant()`. */
  holdPermission(): Promise<void>;
  /** getUserMedia calls waiting for `grant()`. */
  pendingRequests(): Promise<number>;
  /** Answers the waiting getUserMedia calls and stops holding the next ones. */
  grant(): Promise<void>;
  /**
   * A call takes the audio while the page stays visible: the app's audio contexts stop, playback and microphone, and cannot
   * be resumed until `endInterruption()`. The microphone's track stays live.
   */
  interrupt(): Promise<void>;
  /** The call is over: the contexts that were stopped run again. */
  endInterruption(): Promise<void>;
}

interface Fixtures {
  /** Writes settings, stats and functional data into localStorage before the first navigation. */
  seed: (options?: SeedOptions) => Promise<void>;
  /** Seed of the PRNG that replaces Math.random (override with `test.use`). */
  randomSeed: number;
  seededRandom: void;
  voice: FakeVoice;
  cspViolations: string[];
  pageErrors: Error[];
}

/** Builds the localStorage entries with the app's own storage functions (no hand-written JSON). */
function storageEntries({ settings = {}, stats, functional, voice }: SeedOptions): Record<string, string> {
  const map = new Map<string, string>();
  const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) };
  if (settings !== null) saveSettings(sanitizeSettings({ ...SEED_SETTINGS, ...settings }), storage);
  if (stats) saveStats(stats.reduce(recordAttempt, emptyHistory()), storage);
  if (functional) saveFunctional(functionalData(functional), storage);
  if (voice) saveVoice({ ...emptyVoiceData(), ...voice }, storage);
  return Object.fromEntries(map);
}

declare global {
  interface Window {
    __fakeVoice?: {
      sing(hz: number): void;
      glide(hz: readonly number[], ms: number): void;
      silence(): void;
      deny(): void;
      trackState(): MediaStreamTrackState | null;
      liveTracks(): number;
      holdPermission(): void;
      pendingRequests(): number;
      grant(): void;
      interrupt(): Promise<void>;
      endInterruption(): Promise<void>;
    };
    __cspViolations?: string[];
  }
}

/**
 * Replaces getUserMedia with a stream from the page's own AudioContext: a sine oscillator through a
 * gain (0 = silence) into a MediaStreamAudioDestinationNode. The app's real pipeline (useMicPitch,
 * YIN, segmentation, evaluation) listens to it as to a voice.
 */
function installFakeVoice(): void {
  let context: AudioContext | null = null;
  let oscillator: OscillatorNode | null = null;
  let gain: GainNode | null = null;
  let lastTrack: MediaStreamTrack | null = null;
  const tracks: MediaStreamTrack[] = [];
  let denyNext = false;
  let holding = false;
  let waiting: (() => void)[] = [];
  const LEVEL = 0.3;

  /** The contexts of the app; the fake voice has its own, which no call stops. */
  const appContexts: AudioContext[] = [];
  let stopped: AudioContext[] | null = null;
  const RealContext = window.AudioContext;
  window.AudioContext = class extends RealContext {
    constructor(options?: AudioContextOptions) {
      super(options);
      appContexts.push(this);
    }
    override resume(): Promise<void> {
      return stopped ? new Promise(() => undefined) : super.resume();
    }
  };

  function ensure(): { context: AudioContext; oscillator: OscillatorNode; gain: GainNode } {
    if (!context || !oscillator || !gain) {
      context = new RealContext();
      oscillator = context.createOscillator();
      oscillator.type = 'sine';
      gain = context.createGain();
      gain.gain.value = 0;
      oscillator.connect(gain);
      oscillator.start();
    }
    void context.resume();
    return { context, oscillator, gain };
  }

  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices) return;
  mediaDevices.getUserMedia = async () => {
    if (denyNext) {
      denyNext = false;
      throw new DOMException('denied', 'NotAllowedError');
    }
    if (holding) await new Promise<void>((resolve) => waiting.push(resolve));
    const nodes = ensure();
    // A destination per call: the app stops the tracks it was given when it releases the mic.
    const destination = nodes.context.createMediaStreamDestination();
    nodes.gain.connect(destination);
    lastTrack = destination.stream.getAudioTracks()[0] ?? null;
    if (lastTrack) tracks.push(lastTrack);
    return destination.stream;
  };

  window.__fakeVoice = {
    sing(hz) {
      const nodes = ensure();
      nodes.oscillator.frequency.setValueAtTime(hz, nodes.context.currentTime);
      nodes.gain.gain.setValueAtTime(LEVEL, nodes.context.currentTime);
    },
    glide(hz, ms) {
      const nodes = ensure();
      nodes.oscillator.frequency.setValueCurveAtTime([...hz], nodes.context.currentTime, ms / 1000);
      nodes.gain.gain.setValueAtTime(LEVEL, nodes.context.currentTime);
    },
    silence() {
      if (gain && context) gain.gain.setValueAtTime(0, context.currentTime);
    },
    deny() {
      denyNext = true;
    },
    trackState() {
      return lastTrack?.readyState ?? null;
    },
    liveTracks() {
      return tracks.filter((track) => track.readyState === 'live').length;
    },
    holdPermission() {
      holding = true;
    },
    pendingRequests() {
      return waiting.length;
    },
    grant() {
      holding = false;
      const answers = waiting;
      waiting = [];
      for (const resolve of answers) resolve();
    },
    async interrupt() {
      stopped = appContexts.filter(({ state }) => state === 'running');
      await Promise.all(stopped.map((app) => app.suspend()));
    },
    async endInterruption() {
      const back = stopped ?? [];
      stopped = null;
      await Promise.all(back.filter(({ state }) => state !== 'closed').map((app) => app.resume()));
    },
  };
}

/** mulberry32: a small seeded PRNG, so question sequences are the same on every run. */
function installSeededRandom(seed: number): void {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function watchCsp(): void {
  window.__cspViolations = [];
  document.addEventListener('securitypolicyviolation', (e) => {
    window.__cspViolations?.push(`${e.violatedDirective} ${e.blockedURI}`);
  });
}

export const test = base.extend<Fixtures>({
  seed: async ({ page }, use) => {
    await use(async (options = {}) => {
      const entries = storageEntries(options);
      // Only once per tab: a reload must find what the app saved, not the seed again.
      await page.addInitScript((items: Record<string, string>) => {
        if (sessionStorage.getItem('e2e:seeded')) return;
        sessionStorage.setItem('e2e:seeded', '1');
        for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
      }, entries);
    });
  },

  randomSeed: [1, { option: true }],

  seededRandom: [
    async ({ page, randomSeed }, use) => {
      await page.addInitScript(installSeededRandom, randomSeed);
      await use();
    },
    { auto: true },
  ],

  voice: [
    async ({ page }, use) => {
      await page.addInitScript(installFakeVoice);
      await use({
        sing: (hz) => page.evaluate((f) => window.__fakeVoice?.sing(f), hz),
        glide: (hz, ms) => page.evaluate(([f, length]) => window.__fakeVoice?.glide(f, length), [hz, ms] as const),
        silence: () => page.evaluate(() => window.__fakeVoice?.silence()),
        deny: () => page.evaluate(() => window.__fakeVoice?.deny()),
        trackState: () => page.evaluate(() => window.__fakeVoice?.trackState() ?? null),
        liveTracks: () => page.evaluate(() => window.__fakeVoice?.liveTracks() ?? 0),
        holdPermission: () => page.evaluate(() => window.__fakeVoice?.holdPermission()),
        pendingRequests: () => page.evaluate(() => window.__fakeVoice?.pendingRequests() ?? 0),
        grant: () => page.evaluate(() => window.__fakeVoice?.grant()),
        interrupt: () => page.evaluate(() => window.__fakeVoice?.interrupt()),
        endInterruption: () => page.evaluate(() => window.__fakeVoice?.endInterruption()),
      });
    },
    { auto: true },
  ],

  cspViolations: [
    async ({ page }, use) => {
      const seen: string[] = [];
      page.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) seen.push(message.text());
      });
      await page.addInitScript(watchCsp);
      await use(seen);
      if (!page.isClosed()) {
        const inPage = await page.evaluate(() => window.__cspViolations ?? []).catch(() => []);
        seen.push(...inPage);
      }
      expect(seen, 'Content Security Policy violations').toEqual([]);
    },
    { auto: true },
  ],

  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await use(errors);
      expect(errors.map((e) => e.message), 'uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Page };
