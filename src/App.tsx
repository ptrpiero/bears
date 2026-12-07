import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playInterval, playNote, playSequence, stopAll, unlockAudio } from './audio/engine';
import Exercise, { type Round, type SessionStats } from './components/Exercise';
import { ChartIcon, FlameIcon, GearIcon, PaletteIcon, PianoIcon, TunerIcon, WaveIcon } from './components/icons';
import { useMicPitch } from './audio/useMicPitch';
import SingExercise, { type Aid, type FrameHandler } from './components/SingExercise';
import Settings from './components/Settings';
import Stats from './components/Stats';
import Themes from './components/Themes';
import HomePager from './components/HomePager';
import Piano from './components/Piano';
import Tuner from './components/Tuner';
import Onboarding from './components/Onboarding';
import Start from './components/Start';
import SaveNotice from './components/SaveNotice';
import UpdateNotice from './components/UpdateNotice';
import type { IntervalId } from './logic/intervals';
import { DESCENDING_UNLOCK_RUN, resolveIntervals, singPool, type LevelNumber } from './logic/levels';
import { generateQuestion, type Question } from './logic/question';
import { modeForPractice, poolDirections, type Direction } from './logic/modes';
import { passingScale } from './logic/scale';
import {
  afterAttempt,
  afterHelp,
  dismissStruggle,
  EMPTY_PROGRESS,
  isStruggling,
  MAX_POINTS,
  newSingSession,
  recordSingRound,
  type Points,
  type RoundProgress,
  type SingSession,
} from './logic/score';
import { rangeForVoices } from './logic/voices';
import { levelUpFor, type LevelSuggestion } from './logic/mastery';
import { currentStreak, dayKey, emptyHistory, keyToDate, msUntilNextDay, recordAttempt, type StatsHistory } from './logic/stats';
import {
  chooseMiss,
  decayScores,
  emptyScores,
  MAX_REPEATS,
  singMiss,
  updateScore,
  type AdaptiveScores,
  type Item,
} from './logic/adaptive';
import {
  loadAdaptive,
  loadSettings,
  loadStats,
  saveAdaptive,
  saveSettings,
  saveStats,
  type Settings as SettingsT,
} from './storage';
import { useTheme } from './theme';
import { logoSrc, type Palette } from './logic/palettes';
import { I18nProvider, useI18n } from './i18n';

/** Errori consecutivi (ascolto) oltre i quali si suggerisce il livello precedente. */
const ERROR_THRESHOLD = 3;

const EMPTY_STATS: SessionStats = { answered: 0, correct: 0, points: 0, maxPoints: 0 };

interface ErrorStreak {
  level: SettingsT['level'];
  count: number;
}

/** Discese del canto sbloccate nella sessione, per il livello indicato. */
function unlockedFor(session: SingSession, s: SettingsT): boolean {
  return session.level === s.singLevel && session.descendingUnlocked;
}

function poolKey(s: SettingsT, session: SingSession): string {
  if (s.practice === 'sing') {
    const pool = singPool(s.singLevel, s.singCustomIntervals, s.mode, unlockedFor(session, s));
    return `sing|${pool.mode}|${pool.directions.join(',')}|${s.voices.join('')}|${pool.intervals.join(',')}`;
  }
  return `choose|${modeForPractice(s.mode, false)}|${resolveIntervals(s.level, s.customIntervals).join(',')}`;
}

function Logo({ palette, crowded }: { palette: Palette; crowded: boolean }) {
  const { t } = useI18n();
  const name = t('app.name');
  return (
    <>
      <img src={logoSrc(palette)} alt="" aria-hidden="true" className="size-9 shrink-0 rounded-xl" />
      {/* "B" + "ears": the pun is only visual. Screen readers get the plain name below, so they do not read
          the two styled parts as separate words. When the wordmark would collide with the header actions
          (below 360px, or below 400px when the day streak takes room too) only the logo stays visible. */}
      <span
        aria-hidden="true"
        className={`font-display text-2xl leading-none font-bold tracking-tight ${crowded ? 'max-[400px]:hidden' : 'max-[359px]:hidden'}`}
      >
        {name.slice(0, 1)}
        <span className="text-accent-text">{name.slice(1)}</span>
      </span>
      <span className="sr-only">{name}</span>
    </>
  );
}

/** Header action: icon with a short label (under it on phones, beside it on wider screens). */
function HeaderButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="inline-flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-muted transition-colors hover:bg-surface-2 hover:text-ink sm:flex-row sm:gap-2 sm:rounded-full sm:px-3"
    >
      <span className="text-xl leading-none">{icon}</span>
      <span className="text-[11px] leading-none font-semibold sm:text-sm">{label}</span>
    </button>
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
  // Last question of the latest exercise: the Piano page can replay it.
  const [lastQuestion, setLastQuestion] = useState<Question | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [statsOpenedAt, setStatsOpenedAt] = useState<Date | null>(null);
  const [history, setHistory] = useState<StatsHistory>(loadStats);
  // Adaptive learning: error score per practice + interval + direction, decayed on load.
  const [adaptive, setAdaptive] = useState<AdaptiveScores>(() => decayScores(loadAdaptive(), new Date()));
  /** Last items asked (oldest first), so the same one is not asked too many times in a row. */
  const recentItems = useRef<Item[]>([]);
  const [audioError, setAudioError] = useState(false);
  // Solo in memoria: si azzera al ricaricamento della pagina.
  const [streak, setStreak] = useState<ErrorStreak>({ level: settings.level, count: 0 });
  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS);
  const [playing, setPlaying] = useState(false);
  // Canto: andamento della sessione (sblocco delle discese, suggerimento) e del quesito in corso.
  const [singSession, setSingSession] = useState<SingSession>(() => newSingSession(settings.singLevel));
  // Level-up proposals the user declined in this session ("practice:level").
  const [levelUpDismissed, setLevelUpDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const [progress, setProgress] = useState<{ id: number; value: RoundProgress }>({ id: -1, value: EMPTY_PROGRESS });
  const roundId = useRef(0);
  const playToken = useRef(0);
  const playTimer = useRef<number | undefined>(undefined);

  // Il microfono vive qui: parte al tocco di "Inizia" (gesto utente) e si spegne tornando all'inizio.
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time, level) => frameHandler.current?.(pitch, time, level));
  const registerFrameHandler = useCallback((handler: FrameHandler | null) => {
    frameHandler.current = handler;
  }, []);

  useTheme(settings.theme, settings.palette);
  // The day the streak is counted for: refreshed with every result, when the app comes back to the
  // foreground or gets the focus, and at the next local midnight, so an app left open is never stale.
  const [today, setToday] = useState(() => dayKey(new Date()));
  const dayStreak = useMemo(() => currentStreak(history, keyToDate(today)), [history, today]);
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    let timer: number | undefined;
    const schedule = () => {
      // A second past midnight, then again for the following day.
      timer = window.setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextDay(new Date()) + 1000);
    };
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  // La fiamma "salta" solo quando la serie cresce durante l'uso, non al caricamento né dopo un azzeramento.
  const [streakSeen, setStreakSeen] = useState(dayStreak);
  const [flamePops, setFlamePops] = useState(0);
  if (dayStreak !== streakSeen) {
    if (dayStreak > streakSeen) setFlamePops((n) => n + 1);
    setStreakSeen(dayStreak);
  }
  const intervals = resolveIntervals(settings.level, settings.customIntervals);

  // Saving fails when the storage is full or blocked: a discreet notice, once per session. The result
  // comes from an external system (localStorage), so it is reported after the effect, not inside it.
  const [saveNotice, setSaveNotice] = useState<'none' | 'shown' | 'dismissed'>('none');
  const checkSaved = useCallback((saved: boolean) => {
    if (!saved) queueMicrotask(() => setSaveNotice((n) => (n === 'none' ? 'shown' : n)));
  }, []);

  useEffect(() => {
    checkSaved(saveSettings(settings));
  }, [settings, checkSaved]);

  useEffect(() => {
    checkSaved(saveStats(history));
  }, [history, checkSaved]);

  useEffect(() => {
    checkSaved(saveAdaptive(adaptive));
  }, [adaptive, checkSaved]);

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

  /** Avvia una riproduzione e tiene aggiornato `playing` fino alla sua fine. */
  function startPlayback(start: () => Promise<number>): void {
    const token = ++playToken.current;
    window.clearTimeout(playTimer.current);
    setPlaying(true);
    start().then(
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

  /**
   * Suona il quesito: l'intervallo intero, la sola nota di partenza (si deve cantare), la sola nota
   * d'arrivo (aiuto) o la scala di passaggio tra le due (aiuto).
   */
  function play(
    question: Question,
    s: SettingsT = settings,
    part: 'interval' | 'reference' | 'target' | 'scale' = 'interval',
  ): void {
    const options = { volume: s.volume, duration: s.noteDuration, timbre: s.timbre };
    const long = { ...options, duration: s.noteDuration * 1.6 };
    startPlayback(() => {
      if (part === 'reference' || part === 'target') {
        stopAll();
        return playNote(part === 'reference' ? question.startMidi : question.endMidi, long);
      }
      if (part === 'scale') {
        const notes = passingScale(question.intervalId, question.startMidi, question.endMidi);
        return playSequence(notes, { ...options, duration: Math.max(0.3, s.noteDuration * 0.6) });
      }
      return playInterval(question.startMidi, question.endMidi, question.direction, options);
    });
  }

  /** Suona all'inizio di un quesito ciò che serve al tipo di esercizio. */
  function playOpening(question: Question, s: SettingsT): void {
    play(question, s, s.practice === 'sing' ? 'reference' : 'interval');
  }

  function newQuestion(s: SettingsT, previousStart: number | null, session: SingSession = singSession): Question {
    const range = rangeForVoices(s.voices);
    const weights = { practice: s.practice, scores: adaptive, recent: recentItems.current };
    const question =
      s.practice === 'sing'
        ? generateQuestion({
            ...singPool(s.singLevel, s.singCustomIntervals, s.mode, unlockedFor(session, s)),
            range,
            previousStart,
            adaptive: weights,
          })
        : generateQuestion({
            intervals: resolveIntervals(s.level, s.customIntervals),
            mode: modeForPractice(s.mode, false),
            range,
            previousStart,
            adaptive: weights,
          });
    recentItems.current = [...recentItems.current, question].slice(-MAX_REPEATS);
    return question;
  }

  function handleStart(): void {
    void unlockAudio();
    // Il permesso del microfono si chiede qui (gesto dell'utente); la registrazione parte dal pulsante.
    if (settings.practice === 'sing') void mic.start();
    const session = newSingSession(settings.singLevel);
    setSingSession(session);
    const question = newQuestion(settings, null, session);
    setStats(EMPTY_STATS);
    setRound({ id: ++roundId.current, question, answer: null, played: settings.autoPlay });
    if (settings.autoPlay) playOpening(question, settings);
  }

  function handleReplay(): void {
    if (!round) return;
    setRound({ ...round, played: true });
    playOpening(round.question, settings);
  }

  const roundProgress = round && progress.id === round.id ? progress.value : EMPTY_PROGRESS;

  /** Conclude il quesito di canto con i suoi punti: storico, sessione e sblocco delle discese. */
  function finishSingRound(points: Points): SingSession {
    const next = recordSingRound(singSession, settings.singLevel, points, DESCENDING_UNLOCK_RUN);
    setSingSession(next);
    if (round) {
      const date = new Date();
      const { intervalId, direction } = round.question;
      const attempt = { practice: 'sing' as const, intervalId, direction, points, date };
      setHistory((prev) => recordAttempt(prev, attempt));
      setToday(dayKey(date));
      setAdaptive((prev) => updateScore(prev, 'sing', round.question, singMiss(points), date));
    }
    setStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (points > 0 ? 1 : 0),
      points: prev.points + points,
      maxPoints: prev.maxPoints + MAX_POINTS,
    }));
    return next;
  }

  /** Lasciando un quesito di canto provato ma non riuscito si registrano 0 punti; senza tentativi non conta. */
  function leaveSingRound(): SingSession {
    if (round && settings.practice === 'sing' && roundProgress.attempts > 0 && roundProgress.points === null) {
      return finishSingRound(0);
    }
    return singSession;
  }

  function handleAttempt(hit: boolean): void {
    if (!round) return;
    const next = afterAttempt(roundProgress, hit);
    setProgress({ id: round.id, value: next });
    if (roundProgress.points === null && next.points !== null) finishSingRound(next.points);
  }

  function handleAid(aid: Aid): void {
    if (!round) return;
    setProgress({ id: round.id, value: afterHelp(roundProgress) });
    if (aid === 'scale' || aid === 'target') play(round.question, settings, aid);
  }

  /** Nota cantata e subito dopo quella giusta: svela la risposta, quindi conta come aiuto. */
  function handleCompare(sungMidi: number): void {
    if (!round) return;
    setProgress({ id: round.id, value: afterHelp(roundProgress) });
    const options = { volume: settings.volume, duration: settings.noteDuration, timbre: settings.timbre };
    startPlayback(() => playSequence([sungMidi, round.question.endMidi], options));
  }

  function handleNext(s: SettingsT = settings): void {
    const session = leaveSingRound();
    const question = newQuestion(s, round?.question.startMidi ?? null, session);
    // With autoPlay off the question waits for the play button (no audio over the screen reader's speech).
    setRound({ id: ++roundId.current, question, answer: null, played: s.autoPlay });
    if (s.autoPlay) {
      playOpening(question, s);
    } else {
      stopPlayback();
    }
  }

  function recordResult(correct: boolean): void {
    if (round) {
      const date = new Date();
      const { intervalId, direction } = round.question;
      const attempt = { practice: 'choose' as const, intervalId, direction, correct, date };
      setHistory((prev) => recordAttempt(prev, attempt));
      setToday(dayKey(date));
      setAdaptive((prev) => updateScore(prev, 'choose', round.question, chooseMiss(correct), date));
    }
    setStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (correct ? 1 : 0),
      points: prev.points + (correct ? 1 : 0),
      maxPoints: prev.maxPoints + 1,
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
    if (round && poolKey(next, singSession) !== poolKey(settings, singSession)) {
      // Nuovo quesito con il nuovo insieme; non lo suoniamo mentre il pannello è aperto.
      const session = leaveSingRound();
      stopPlayback();
      setRound({
        id: ++roundId.current,
        question: newQuestion(next, round.question.startMidi, session),
        answer: null,
        played: false,
      });
    }
  }

  const currentLevel = settings.level;
  const chooseSuggestion: LevelNumber | null =
    typeof currentLevel === 'number' &&
    currentLevel > 1 &&
    streak.level === currentLevel &&
    streak.count >= ERROR_THRESHOLD
      ? ((currentLevel - 1) as LevelNumber)
      : null;
  // In singing the suggestion depends on the points of the last rounds, not on errors in a row.
  const singLevel = settings.singLevel;
  const singSuggestion: LevelNumber | null =
    typeof singLevel === 'number' && singLevel > 1 && isStruggling(singSession, singLevel)
      ? ((singLevel - 1) as LevelNumber)
      : null;
  const singing = settings.practice === 'sing';
  const practiceLevel = singing ? singLevel : currentLevel;
  const levelKey = `${settings.practice}:${practiceLevel}`;
  // Mastery also requires every direction of the current pool (e.g. descending once unlocked in singing).
  const levelPool = singing
    ? singPool(singLevel, settings.singCustomIntervals, settings.mode, unlockedFor(singSession, settings))
    : { mode: modeForPractice(settings.mode, false), directions: undefined };
  const levelDirections = poolDirections(levelPool.mode, levelPool.directions).join(',');
  const levelUp = useMemo(
    () => levelUpFor(history, settings.practice, practiceLevel, levelDirections.split(',') as Direction[]),
    [history, settings.practice, practiceLevel, levelDirections],
  );
  // The next level is offered only once the current round is over, never in the middle of it.
  const roundDone = round !== null && (singing ? roundProgress.points !== null : round.answer !== null);
  const lowerLevel = singing ? singSuggestion : chooseSuggestion;
  const suggestion: LevelSuggestion | null =
    lowerLevel !== null
      ? { level: lowerLevel, kind: 'down' }
      : levelUp !== null && roundDone && !levelUpDismissed.has(levelKey)
        ? { level: levelUp, kind: 'up' }
        : null;

  function acceptSuggestion(): void {
    if (suggestion === null) return;
    const next = singing ? { ...settings, singLevel: suggestion.level } : { ...settings, level: suggestion.level };
    setSettings(next);
    handleNext(next);
  }

  function dismissSuggestion(): void {
    if (suggestion?.kind === 'up') setLevelUpDismissed((prev) => new Set(prev).add(levelKey));
    else if (singing) setSingSession(dismissStruggle(singSession));
    else setStreak({ level: settings.level, count: 0 });
  }

  // First run: a short setup before the home screen (also re-run from Settings).
  const onboarding = !settings.onboarded && round === null;

  function goHome(): void {
    if (round) setLastQuestion(round.question);
    leaveSingRound();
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
      <header className="flex items-center justify-between gap-1 py-2">
        {/* During an exercise the logo is a way home: the button stays outside the h1, which keeps the
            app name as its text. */}
        {round ? (
          <div className="relative min-w-0">
            <h1 className="sr-only">{t('app.name')}</h1>
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-2.5 rounded-xl py-1 pr-1"
              aria-label={t('app.homeLabel')}
            >
              <Logo palette={settings.palette} crowded={dayStreak > 0} />
            </button>
          </div>
        ) : (
          <h1 className="min-w-0">
            <span className="flex items-center gap-2.5 py-1 pr-1">
              <Logo palette={settings.palette} crowded={dayStreak > 0} />
            </span>
          </h1>
        )}
        <div className={`flex shrink-0 items-center ${onboarding ? 'invisible' : ''}`}>
          {/* The flame appears from the first day of practice: a 0 would read as a lost streak. */}
          {dayStreak > 0 && (
            <span
              className="inline-flex h-12 items-center gap-1 px-1.5 text-base font-semibold tabular-nums text-muted sm:px-3"
              role="img"
              aria-label={t(dayStreak === 1 ? 'app.dayStreak.one' : 'app.dayStreak', { n: dayStreak })}
            >
              <FlameIcon
                key={flamePops}
                strokeWidth={2.25}
                className={`-translate-y-px text-xl text-secondary-text ${flamePops > 0 ? 'motion-safe:animate-flame' : ''}`}
              />
              {dayStreak}
            </span>
          )}
          <HeaderButton icon={<ChartIcon />} label={t('stats.open')} onClick={() => setStatsOpenedAt(new Date())} />
          <HeaderButton icon={<PaletteIcon />} label={t('themes.open')} onClick={() => setThemesOpen(true)} />
          <HeaderButton icon={<GearIcon />} label={t('app.settings')} onClick={() => setSettingsOpen(true)} />
        </div>
      </header>

      {saveNotice === 'shown' && <SaveNotice onDismiss={() => setSaveNotice('dismissed')} />}

      <main className="flex flex-1 flex-col">
        {round && settings.practice === 'sing' ? (
          <SingExercise
            round={round}
            settings={settings}
            playing={playing}
            audioError={audioError}
            stats={stats}
            progress={roundProgress}
            suggestion={suggestion}
            mic={mic}
            registerFrameHandler={registerFrameHandler}
            onPlayReference={handleReplay}
            onAid={handleAid}
            onCompare={handleCompare}
            onRecordStart={stopPlayback}
            onAttempt={handleAttempt}
            onNext={() => handleNext()}
            onHome={goHome}
            onAcceptSuggestion={acceptSuggestion}
            onDismissSuggestion={dismissSuggestion}
          />
        ) : round ? (
          <Exercise
            round={round}
            settings={settings}
            intervals={intervals}
            suggestion={suggestion}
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
        ) : onboarding ? (
          <Onboarding settings={settings} onDone={(patch) => updateSettings({ ...patch, onboarded: true })} />
        ) : (
          <HomePager
            initialPage={1}
            pages={[
              {
                label: t('pager.tuner'),
                icon: <TunerIcon />,
                render: (active) => <Tuner tolerance={settings.tolerance} active={active} />,
              },
              {
                label: t('pager.train'),
                icon: <WaveIcon />,
                render: () => (
                  <Start
                    settings={settings}
                    onStart={handleStart}
                    onChange={updateSettings}
                  />
                ),
              },
              {
                label: t('pager.piano'),
                icon: <PianoIcon />,
                render: (active) => <Piano settings={settings} active={active} lastQuestion={lastQuestion} />,
              },
            ]}
          />
        )}
      </main>

      <UpdateNotice hidden={round !== null} />

      <Settings
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <Themes
        open={themesOpen}
        palette={settings.palette}
        theme={settings.theme}
        onChange={updateSettings}
        onClose={() => setThemesOpen(false)}
      />

      <Stats
        openedAt={statsOpenedAt}
        history={history}
        practice={settings.practice}
        onReset={() => {
          setHistory(emptyHistory());
          setAdaptive(emptyScores(Date.now()));
        }}
        onClose={() => setStatsOpenedAt(null)}
      />
    </div>
  );
}
