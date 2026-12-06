import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playInterval, playNote, stopAll, unlockAudio } from './audio/engine';
import Exercise, { type Round, type SessionStats } from './components/Exercise';
import { ChartIcon, FlameIcon, GearIcon } from './components/icons';
import { useMicPitch } from './audio/useMicPitch';
import SingExercise, { type FrameHandler } from './components/SingExercise';
import Settings from './components/Settings';
import Stats from './components/Stats';
import HomePager from './components/HomePager';
import Piano from './components/Piano';
import Start from './components/Start';
import type { IntervalId } from './logic/intervals';
import { resolveIntervals, type LevelNumber } from './logic/levels';
import { generateQuestion, type Question } from './logic/question';
import { modeForPractice, SING_DIRECTIONS } from './logic/modes';
import { rangeForVoices } from './logic/voices';
import { currentStreak, emptyHistory, recordAttempt, type StatsHistory } from './logic/stats';
import { loadSettings, loadStats, saveSettings, saveStats, type Settings as SettingsT } from './storage';
import { useTheme } from './theme';
import { I18nProvider, useI18n } from './i18n';

/** Errori consecutivi oltre i quali si suggerisce il livello precedente. */
const ERROR_THRESHOLD = 3;

const EMPTY_STATS: SessionStats = { answered: 0, correct: 0 };

interface ErrorStreak {
  level: SettingsT['level'];
  count: number;
}

function poolKey(s: SettingsT): string {
  return `${s.practice}|${modeForPractice(s.mode, s.practice === 'sing')}|${s.voices.join('')}|${resolveIntervals(s.level, s.customIntervals).join(',')}`;
}

function Logo() {
  const { t } = useI18n();
  return (
    <>
      <img src="/favicon.svg" alt="" aria-hidden="true" className="size-9 rounded-xl" />
      <span className="flex flex-col">
        <span className="font-display text-xl leading-none font-bold tracking-tight">{t('app.name')}</span>
        <span className="mt-1 text-[10px] leading-none font-bold tracking-[0.22em] text-accent-text uppercase">
          {t('app.subtitle')}
        </span>
      </span>
    </>
  );
}

export default function App() {
  const [settings, setSettings] = useState<SettingsT>(loadSettings);
  return (
    <I18nProvider preference={settings.language}>
      <AppContent settings={settings} setSettings={setSettings} />
    </I18nProvider>
  );
}

function AppContent({
  settings,
  setSettings,
}: {
  settings: SettingsT;
  setSettings: (s: SettingsT) => void;
}) {
  const { t } = useI18n();
  const [round, setRound] = useState<Round | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpenedAt, setStatsOpenedAt] = useState<Date | null>(null);
  const [history, setHistory] = useState<StatsHistory>(loadStats);
  const [audioError, setAudioError] = useState(false);
  // Solo in memoria: si azzera al ricaricamento della pagina.
  const [streak, setStreak] = useState<ErrorStreak>({ level: settings.level, count: 0 });
  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS);
  const [playing, setPlaying] = useState(false);
  const roundId = useRef(0);
  const playToken = useRef(0);
  const playTimer = useRef<number | undefined>(undefined);

  // Il microfono vive qui: parte al tocco di "Inizia" (gesto utente) e si spegne tornando all'inizio.
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time, level) => frameHandler.current?.(pitch, time, level));
  const registerFrameHandler = useCallback((handler: FrameHandler | null) => {
    frameHandler.current = handler;
  }, []);

  const theme = useTheme(settings.theme);
  const dayStreak = useMemo(() => currentStreak(history, new Date()), [history]);
  // La fiamma "salta" solo quando la serie cresce durante l'uso, non al caricamento né dopo un azzeramento.
  const [streakSeen, setStreakSeen] = useState(dayStreak);
  const [flamePops, setFlamePops] = useState(0);
  if (dayStreak !== streakSeen) {
    if (dayStreak > streakSeen) setFlamePops((n) => n + 1);
    setStreakSeen(dayStreak);
  }
  const intervals = resolveIntervals(settings.level, settings.customIntervals);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveStats(history);
  }, [history]);

  useEffect(
    () => () => {
      stopAll();
      window.clearTimeout(playTimer.current);
    },
    [],
  );

  function stopPlayback(): void {
    stopAll();
    playToken.current += 1;
    window.clearTimeout(playTimer.current);
    setPlaying(false);
  }

  /** Suona il quesito: l'intervallo intero, oppure la sola nota di partenza se si deve cantare. */
  function play(question: Question, s: SettingsT = settings, part: 'interval' | 'reference' = 'interval'): void {
    const token = ++playToken.current;
    window.clearTimeout(playTimer.current);
    setPlaying(true);
    const options = { volume: s.volume, duration: s.noteDuration, timbre: s.timbre };
    const started =
      part === 'reference'
        ? (stopAll(), playNote(question.startMidi, { ...options, duration: s.noteDuration * 1.6 }))
        : playInterval(question.startMidi, question.endMidi, question.direction, options);
    started.then(
      (seconds) => {
        setAudioError(false);
        if (token !== playToken.current) return;
        playTimer.current = window.setTimeout(() => {
          if (token === playToken.current) setPlaying(false);
        }, seconds * 1000);
      },
      () => {
        setAudioError(true);
        if (token === playToken.current) setPlaying(false);
      },
    );
  }

  /** Suona all'inizio di un quesito ciò che serve al tipo di esercizio. */
  function playOpening(question: Question, s: SettingsT): void {
    play(question, s, s.practice === 'sing' ? 'reference' : 'interval');
  }

  function newQuestion(s: SettingsT, previousStart: number | null): Question {
    const singing = s.practice === 'sing';
    return generateQuestion({
      intervals: resolveIntervals(s.level, s.customIntervals),
      mode: modeForPractice(s.mode, singing),
      directions: singing ? SING_DIRECTIONS : undefined,
      range: rangeForVoices(s.voices),
      previousStart,
    });
  }

  function handleStart(): void {
    void unlockAudio();
    if (settings.practice === 'sing') void mic.start();
    const question = newQuestion(settings, null);
    setStats(EMPTY_STATS);
    setRound({ id: ++roundId.current, question, answer: null, played: true });
    playOpening(question, settings);
  }

  function handleReplay(): void {
    if (!round) return;
    setRound({ ...round, played: true });
    playOpening(round.question, settings);
  }

  function handlePlayAnswer(): void {
    if (round) play(round.question);
  }

  function handleNext(s: SettingsT = settings): void {
    const question = newQuestion(s, round?.question.startMidi ?? null);
    setRound({ id: ++roundId.current, question, answer: null, played: true });
    playOpening(question, s);
  }

  function recordResult(correct: boolean): void {
    if (round) {
      const attempt = {
        practice: settings.practice,
        intervalId: round.question.intervalId,
        correct,
        date: new Date(),
      };
      setHistory((prev) => recordAttempt(prev, attempt));
    }
    setStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (correct ? 1 : 0),
    }));
    setStreak((prev) => {
      const base = prev.level === settings.level ? prev.count : 0;
      return { level: settings.level, count: correct ? 0 : base + 1 };
    });
  }

  function handleAnswer(id: IntervalId): void {
    if (!round || round.answer) return;
    const correct = id === round.question.intervalId;
    setRound({ ...round, answer: id });
    recordResult(correct);
  }

  function updateSettings(patch: Partial<SettingsT>): void {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (next.practice !== 'sing') mic.stop();
    if (round && poolKey(next) !== poolKey(settings)) {
      // Nuovo quesito con il nuovo insieme; non lo suoniamo mentre il pannello è aperto.
      stopPlayback();
      setRound({
        id: ++roundId.current,
        question: newQuestion(next, round.question.startMidi),
        answer: null,
        played: false,
      });
    }
  }

  const currentLevel = settings.level;
  const suggestedLevel: LevelNumber | null =
    typeof currentLevel === 'number' &&
    currentLevel > 1 &&
    streak.level === currentLevel &&
    streak.count >= ERROR_THRESHOLD
      ? ((currentLevel - 1) as LevelNumber)
      : null;

  function acceptSuggestion(): void {
    if (suggestedLevel === null) return;
    const next = { ...settings, level: suggestedLevel };
    setSettings(next);
    handleNext(next);
  }

  function dismissSuggestion(): void {
    setStreak({ level: settings.level, count: 0 });
  }

  function goHome(): void {
    stopPlayback();
    mic.stop();
    setRound(null);
  }

  return (
    <div
      className={`mx-auto flex min-h-dvh max-w-lg flex-col px-4 pt-[max(env(safe-area-inset-top),0.75rem)] lg:max-w-5xl lg:px-8 lg:pb-6 short-landscape:max-w-none short-landscape:pl-[max(env(safe-area-inset-left),1rem)] short-landscape:pr-[max(env(safe-area-inset-right),1rem)] short-landscape:pt-[max(env(safe-area-inset-top),0.25rem)] ${
        // In esercizio la barra in basso è sticky e gestisce da sé la safe area.
        round ? '' : 'pb-[max(env(safe-area-inset-bottom),1rem)]'
      }`}
    >
      <header className="flex items-center justify-between gap-2 py-2">
        <h1>
          {round ? (
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-2.5 rounded-xl py-1 pr-2"
              aria-label={t('app.homeLabel')}
            >
              <Logo />
            </button>
          ) : (
            <span className="flex items-center gap-2.5 py-1 pr-2">
              <Logo />
            </span>
          )}
        </h1>
        <div className="flex items-center">
          <span
            className="inline-flex h-12 items-center gap-1 px-3 text-base font-semibold tabular-nums text-muted"
            role="img"
            aria-label={t('app.dayStreak', { n: dayStreak })}
          >
            <FlameIcon
              key={flamePops}
              strokeWidth={2.25}
              className={`-translate-y-px text-xl ${dayStreak > 0 ? 'text-secondary-text' : 'text-muted'} ${
                flamePops > 0 ? 'motion-safe:animate-flame' : ''
              }`}
            />
            {dayStreak}
          </span>
          <button
            type="button"
            onClick={() => setStatsOpenedAt(new Date())}
            className="grid size-12 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label={t('stats.open')}
            aria-haspopup="dialog"
          >
            <ChartIcon />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="grid size-12 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label={t('app.settings')}
            aria-haspopup="dialog"
          >
            <GearIcon />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        {round && settings.practice === 'sing' ? (
          <SingExercise
            round={round}
            settings={settings}
            playing={playing}
            audioError={audioError}
            stats={stats}
            mic={mic}
            registerFrameHandler={registerFrameHandler}
            onPlayReference={handleReplay}
            onPlayAnswer={handlePlayAnswer}
            onResult={recordResult}
            onNext={() => handleNext()}
            onHome={goHome}
          />
        ) : round ? (
          <Exercise
            round={round}
            settings={settings}
            intervals={intervals}
            suggestedLevel={suggestedLevel}
            audioError={audioError}
            playing={playing}
            stats={stats}
            onAnswer={handleAnswer}
            onReplay={handleReplay}
            onNext={() => handleNext()}
            onHome={goHome}
            onAcceptSuggestion={acceptSuggestion}
            onDismissSuggestion={dismissSuggestion}
          />
        ) : (
          <HomePager
            train={
              <Start
                settings={settings}
                onStart={handleStart}
                onChange={updateSettings}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            }
            renderPiano={(active) => <Piano settings={settings} active={active} />}
          />
        )}
      </main>

      <Settings
        open={settingsOpen}
        settings={settings}
        theme={theme}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <Stats
        openedAt={statsOpenedAt}
        history={history}
        practice={settings.practice}
        onReset={() => setHistory(emptyHistory())}
        onClose={() => setStatsOpenedAt(null)}
      />
    </div>
  );
}
