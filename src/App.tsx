import { useEffect, useState } from 'react';
import { playInterval, stopAll, unlockAudio } from './audio/engine';
import Exercise, { type Round } from './components/Exercise';
import { GearIcon, MoonIcon, SunIcon } from './components/icons';
import Settings from './components/Settings';
import Start from './components/Start';
import type { IntervalId } from './logic/intervals';
import { resolveIntervals, type LevelNumber } from './logic/levels';
import { generateQuestion, type Question } from './logic/question';
import { loadSettings, saveSettings, type Settings as SettingsT } from './storage';
import { useTheme } from './theme';

/** Errori consecutivi oltre i quali si suggerisce il livello precedente. */
const ERROR_THRESHOLD = 3;

interface ErrorStreak {
  level: SettingsT['level'];
  count: number;
}

function poolKey(s: SettingsT): string {
  return `${s.mode}|${resolveIntervals(s.level, s.customIntervals).join(',')}`;
}

export default function App() {
  const [settings, setSettings] = useState<SettingsT>(loadSettings);
  const [round, setRound] = useState<Round | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [audioError, setAudioError] = useState(false);
  // Solo in memoria: si azzera al ricaricamento della pagina.
  const [streak, setStreak] = useState<ErrorStreak>({ level: settings.level, count: 0 });

  const theme = useTheme(settings.theme);
  const intervals = resolveIntervals(settings.level, settings.customIntervals);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => () => stopAll(), []);

  function play(question: Question, s: SettingsT = settings): void {
    playInterval(question.startMidi, question.endMidi, question.direction, {
      volume: s.volume,
      duration: s.noteDuration,
      timbre: s.timbre,
    }).then(
      () => setAudioError(false),
      () => setAudioError(true),
    );
  }

  function newQuestion(s: SettingsT, previousStart: number | null): Question {
    return generateQuestion({
      intervals: resolveIntervals(s.level, s.customIntervals),
      mode: s.mode,
      previousStart,
    });
  }

  function handleStart(): void {
    void unlockAudio();
    const question = newQuestion(settings, null);
    setRound({ question, answer: null, played: true });
    play(question);
  }

  function handleReplay(): void {
    if (!round) return;
    setRound({ ...round, played: true });
    play(round.question);
  }

  function handleNext(s: SettingsT = settings): void {
    const question = newQuestion(s, round?.question.startMidi ?? null);
    setRound({ question, answer: null, played: true });
    play(question, s);
  }

  function handleAnswer(id: IntervalId): void {
    if (!round || round.answer) return;
    const correct = id === round.question.intervalId;
    setRound({ ...round, answer: id });
    setStreak((prev) => {
      const base = prev.level === settings.level ? prev.count : 0;
      return { level: settings.level, count: correct ? 0 : base + 1 };
    });
  }

  function updateSettings(patch: Partial<SettingsT>): void {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (round && poolKey(next) !== poolKey(settings)) {
      // Nuovo quesito con il nuovo insieme; non lo suoniamo mentre il pannello è aperto.
      stopAll();
      setRound({ question: newQuestion(next, round.question.startMidi), answer: null, played: false });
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

  function toggleTheme(): void {
    updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });
  }

  function goHome(): void {
    stopAll();
    setRound(null);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      <header className="flex items-center justify-between gap-2 py-2">
        <h1 className="text-lg font-bold tracking-tight">
          <span aria-hidden="true">♪ </span>Intervalli
        </h1>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-12 place-items-center rounded-full text-xl text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="grid size-12 place-items-center rounded-full text-xl text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Impostazioni"
            aria-haspopup="dialog"
          >
            <GearIcon />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        {round ? (
          <Exercise
            round={round}
            settings={settings}
            intervals={intervals}
            suggestedLevel={suggestedLevel}
            audioError={audioError}
            onAnswer={handleAnswer}
            onReplay={handleReplay}
            onNext={() => handleNext()}
            onHome={goHome}
            onAcceptSuggestion={acceptSuggestion}
            onDismissSuggestion={dismissSuggestion}
          />
        ) : (
          <Start
            settings={settings}
            intervalCount={intervals.length}
            onStart={handleStart}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      <Settings
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
