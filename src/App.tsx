import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { playInterval, stopAll, unlockAudio } from './audio/engine';
import Exercise from './components/Exercise';
import { DegreeIcon, PianoIcon, PlayIcon, TunerIcon, WaveIcon } from './components/icons';
import SingExercise from './components/SingExercise';
import type { Aid } from './components/SingAids';
import Settings from './components/Settings';
import Stats from './components/Stats';
import Themes from './components/Themes';
import Header from './components/Header';
import HomePager from './components/HomePager';
import DegreesPage from './functional/components/DegreesPage';
import Piano, { type PianoReplay } from './components/Piano';
import { ModeIcon } from './components/ModeIcon';
import Tuner from './components/Tuner';
import Onboarding from './components/Onboarding';
import Start from './components/Start';
import SaveNotice from './components/SaveNotice';
import UpdateNotice from './components/UpdateNotice';
import type { IntervalId } from './logic/intervals';
import { resolveIntervals } from './logic/levels';
import { comparisonQuestion, generateQuestion, type Question } from './logic/question';
import { poolKey, questionPool } from './logic/pool';
import { addToSession, EMPTY_SESSION, type RoundResult, type SessionTotals } from './logic/session';
import { afterQuestion, dueIntervals, scheduleConfusion, type Review } from './logic/confusion';
import { SHARE_WINDOW, type Item } from './logic/adaptive';
import type { Settings as SettingsT } from './logic/settings';
import { useTheme } from './theme';
import { I18nProvider, useI18n } from './i18n';
import { intervalName, intervalShort } from './i18n/labels';
import { INITIAL_ROUND_STATE, roundReducer } from './app/round';
import { useDayStreak } from './app/useDayStreak';
import { useMicFrames } from './app/useMicFrames';
import { useLevelSuggestion } from './app/useLevelSuggestion';
import { useSaveNotice, type SaveNoticeState } from './app/useSaveNotice';
import { useFunctionalStore, type FunctionalStore } from './functional/app/useFunctionalStore';
import FunctionalStats from './functional/components/FunctionalStats';
import FunctionalExercise from './functional/components/FunctionalExercise';
import FunctionalSingExercise from './functional/components/FunctionalSingExercise';
import { useFunctionalSing } from './functional/app/useFunctionalSing';
import { useFunctionalTraining } from './functional/app/useFunctionalTraining';
import { singingRange } from './logic/voices';
import { practiceDays } from './logic/stats';
import { usePersistentState, type PersistentState } from './app/usePersistentState';
import { playOptions, usePlayback } from './app/usePlayback';
import { useSingRound } from './app/useSingRound';

/**
 * State lives here and in `src/app/*`. `App` holds what is persisted (`usePersistentState`: settings,
 * statistics and adaptive scores); `AppContent` owns the running round (`roundReducer`), the session
 * totals and the flows (Start, Next, answer, settings changes, home), composing the playback, sing round,
 * level suggestion, day streak and microphone hooks. The pure rules they use live in `logic/*`.
 *
 * `App` is also the only bridge to the functional (Degrees) domain (decision D18): its store, its exercises
 * (`useFunctionalTraining`, rendered as `FunctionalExercise` while a functional round runs; in the Sing practice
 * `useFunctionalSing`, rendered as `FunctionalSingExercise`, which gets the voice range of the settings' voices,
 * `rangeForVoices`, as `{ low, high }`), its page and its Stats section. The day streak counts the practised days of both domains (a functional answer or sung round calls `markDay`, through the `degreesStore` wrapper both functional exercises get),
 * and the Stats reset clears both. An exercise of either domain hides the pager and `UpdateNotice` and turns the logo into Home.
 */
export default function App() {
  const saveNotice = useSaveNotice();
  const store = usePersistentState(saveNotice.checkSaved);
  // The functional data (Degrees): its failed saves share the interval keys' `SaveNotice`.
  const functional = useFunctionalStore(saveNotice.checkSaved);
  return (
    <I18nProvider preference={store.settings.language} accidentals={store.settings.accidentals}>
      <AppContent store={store} saveNotice={saveNotice} functional={functional} />
    </I18nProvider>
  );
}

/** Pager pages by index: the app opens on Intervals (Training), then Degrees, then the free tools Piano and Tuner. */
const TRAINING_PAGE = 0;
const DEGREES_PAGE = 1;

function AppContent({
  store,
  saveNotice,
  functional,
}: {
  store: PersistentState;
  saveNotice: SaveNoticeState;
  functional: FunctionalStore;
}) {
  const { settings, setSettings, history } = store;
  // One streak over the practised days of both domains: the header only ever sees day keys.
  const practicedDays = useMemo(() => new Set([...practiceDays(history), ...functional.practiceDays]), [history, functional.practiceDays]);
  const { t } = useI18n();
  const [{ round, lastQuestion }, dispatch] = useReducer(roundReducer, INITIAL_ROUND_STATE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [measureAgain, setMeasureAgain] = useState(false);
  const trainingStartRef = useRef<HTMLButtonElement>(null);
  const focusAfterOnboarding = useRef(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [statsOpenedAt, setStatsOpenedAt] = useState<Date | null>(null);
  // The page in view and the one the pager reopens on after an exercise: the page it started from (the app
  // itself opens on Intervals). A functional exercise started from Degrees therefore returns there.
  const [activePage, setActivePage] = useState(TRAINING_PAGE);
  const [homePage, setHomePage] = useState(TRAINING_PAGE);
  const { dayStreak, flamePops, markDay } = useDayStreak(practicedDays);
  // A functional answer or sung round counts for the streak the moment it is recorded, like an interval result.
  const degreesStore: FunctionalStore = {
    ...functional,
    recordAnswer: (answer, date, level, position) => {
      functional.recordAnswer(answer, date, level, position);
      markDay(date);
    },
    recordSung: (result, date, level) => {
      functional.recordSung(result, date, level);
      markDay(date);
    },
  };
  const degrees = useFunctionalTraining({ settings, store: degreesStore });
  const degreesSing = useFunctionalSing({ settings, store: degreesStore, singRange: singingRange(settings) });
  const degreesRunning = degrees.round !== null || degreesSing.round !== null;
  // Stats opens on Degrees from the Degrees page and during a functional exercise.
  const degreesContext = activePage === DEGREES_PAGE || degreesRunning;
  // The Piano page's chip replays the last question of the most recent exercise, of either domain.
  const [lastDomain, setLastDomain] = useState<'intervals' | 'degrees'>('intervals');
  const pianoReplay: PianoReplay | null =
    lastDomain === 'degrees' && degrees.hasLast
      ? { label: t('pager.degrees'), icon: <PlayIcon className="text-accent-text" />, onReplay: degrees.replayLast, onStop: degrees.stopReplay }
      : lastQuestion && {
        label: intervalName(t, lastQuestion.intervalId),
        shortLabel: intervalShort(t, lastQuestion.intervalId),
        icon: <><PlayIcon className="text-accent-text" /><ModeIcon mode={lastQuestion.direction} className="text-accent-text" /></>,
        keys: [lastQuestion.startMidi, lastQuestion.endMidi],
        onReplay: async () => {
          void unlockAudio();
          const { total, startsInMs } = await playInterval(
            lastQuestion.startMidi, lastQuestion.endMidi, lastQuestion.direction, playOptions(settings),
          );
          return total > 0 ? total * 1000 + startsInMs : undefined;
        },
        onStop: stopAll,
      };
  const exerciseActive = round !== null || degreesRunning;
  /** Last items asked (oldest first), so the same one is not asked too many times in a row. */
  const draws = useRef({ key: '', recent: [] as Item[], queue: [] as Review[], round: 0 });
  // Totals of the exercise session, in memory only.
  const [stats, setStats] = useState<SessionTotals>(EMPTY_SESSION);
  const playback = usePlayback();
  const { mic, registerFrameHandler } = useMicFrames();
  useTheme(settings.theme, settings.palette);

  /** A finished round: statistics, adaptive scores, day streak and session totals. */
  function recordResult(question: Question, result: RoundResult): void {
    const date = new Date();
    const level = result.practice === 'sing' ? settings.singLevel : settings.level;
    store.recordResult(question, result, date, level === 'custom' ? undefined : level);
    markDay(date);
    setStats((prev) => addToSession(prev, result));
  }

  const sing = useSingRound(round, settings, (question, points) => recordResult(question, { practice: 'sing', points }));
  const singing = settings.practice === 'sing';
  // The next level is offered only once the current round is over, never in the middle of it.
  const roundDone = round !== null && (singing ? sing.progress.points !== null : round.answer !== null);
  const { suggestion, dismiss: dismissSuggestion } = useLevelSuggestion({
    settings,
    history,
    roundDone,
  });
  const intervals = resolveIntervals(settings.level, settings.customIntervals);

  function newQuestion(s: SettingsT, previousStart: number | null): Question {
    const key = poolKey(s) + '|' + (s.practice === 'sing' ? s.singLevel : s.level);
    const changedPool = key !== draws.current.key;
    if (previousStart === null || changedPool) draws.current = { key, recent: [], queue: [], round: 0 };
    const draw = draws.current;
    draw.round++;
    const question = generateQuestion({
      due: dueIntervals(draw.queue, draw.round),
      ...questionPool(s),
      previousStart: changedPool ? null : previousStart,
      adaptive: { practice: s.practice, scores: store.adaptive, recent: draw.recent },
    });
    draw.recent = [...draw.recent, question].slice(1 - SHARE_WINDOW);
    draw.queue = afterQuestion(draw.queue, question, draw.round);
    return question;
  }

  function handleStart(): void {
    setHomePage(activePage);
    setLastDomain('intervals');
    degrees.stopReplay();
    void unlockAudio();
    // Mic permission is asked here (user gesture); recording starts from the mic button.
    if (settings.practice === 'sing') void mic.start();
    const question = newQuestion(settings, null);
    setStats(EMPTY_SESSION);
    dispatch({ type: 'new', question, played: settings.autoPlay });
    if (settings.autoPlay) playback.playOpening(question, settings);
  }

  /**
   * Degrees' Start: Home returns to the page it was started from (Degrees, decision D12). In Sing the microphone is
   * asked here, inside the tap; the Piano chip keeps replaying the last listening question.
   */
  function handleStartDegrees(): void {
    setHomePage(activePage);
    if (functional.practice === 'sing') {
      degrees.stopReplay();
      degreesSing.start();
      return;
    }
    setLastDomain('degrees');
    degrees.start();
  }

  function handleReplay(): void {
    if (!round) return;
    dispatch({ type: 'played' });
    playback.playOpening(round.question, settings);
  }

  function handleAid(aid: Aid): void {
    if (!round) return;
    sing.help();
    if (aid === 'scale' || aid === 'target') playback.play(round.question, settings, aid);
  }

  /** The sung note and right after it the right one: it reveals the answer, so it counts as a hint. */
  function handleCompare(sungMidi: number): void {
    if (!round) return;
    sing.help();
    playback.playCompare(sungMidi, round.question, settings);
  }

  function handleNext(s: SettingsT = settings): void {
    sing.leave();
    const question = newQuestion(s, round?.question.startMidi ?? null);
    // With autoPlay off the question waits for the play button (no audio over the screen reader's speech).
    dispatch({ type: 'new', question, played: s.autoPlay });
    if (s.autoPlay) {
      playback.playOpening(question, s);
    } else {
      playback.stop();
    }
  }

  function handleAnswer(id: IntervalId): void {
    if (!round) return;
    if (round.answer) {
      playback.play(comparisonQuestion(round.question, id), settings, 'comparison');
      return;
    }
    const correct = id === round.question.intervalId;
    dispatch({ type: 'answer', answer: id });
    recordResult(round.question, { practice: 'choose', correct, chosen: id });
    if (!correct) {
      const draw = draws.current;
      draw.queue = scheduleConfusion(draw.queue, round.question, id, draw.round);
    }
    if (!correct && settings.autoPlay) playback.play(round.question, settings, 'comparison');
  }

  function updateSettings(patch: Partial<SettingsT>): void {
    const next = { ...settings, ...(patch.voices ? { measuredRange: null } : {}), ...patch };
    setSettings(next);
    if (next.practice !== 'sing') mic.stop();
    if (round && poolKey(next) !== poolKey(settings)) {
      // A new question from the new pool; it does not play while the sheet is open.
      sing.leave();
      playback.stop();
      dispatch({ type: 'new', question: newQuestion(next, round.question.startMidi), played: false });
    }
  }

  function acceptSuggestion(): void {
    if (suggestion === null) return;
    const next = singing ? { ...settings, singLevel: suggestion.level } : { ...settings, level: suggestion.level };
    setSettings(next);
    handleNext(next);
  }

  // First run: a short setup before the home screen (also re-run from Settings).
  const onboarding = (measureAgain || !settings.onboarded) && !exerciseActive;
  useEffect(() => {
    if (!onboarding && focusAfterOnboarding.current) {
      focusAfterOnboarding.current = false;
      trainingStartRef.current?.focus();
    }
  }, [onboarding]);

  function goHome(): void {
    sing.leave();
    playback.stop();
    mic.stop();
    dispatch({ type: 'home' });
  }

  return (
    <div
      className={`mx-auto flex min-h-dvh max-w-lg flex-col px-4 pt-[max(env(safe-area-inset-top),0.75rem)] lg:max-w-5xl lg:px-8 lg:pb-6 short-landscape:max-w-none short-landscape:pl-[max(env(safe-area-inset-left),1rem)] short-landscape:pr-[max(env(safe-area-inset-right),1rem)] short-landscape:pt-[max(env(safe-area-inset-top),0.25rem)] ${
        // The home tab bar and an exercise handle the bottom safe area themselves.
        onboarding ? 'pb-[max(env(safe-area-inset-bottom),1rem)]' : ''
      }`}
    >
      <Header
        palette={settings.palette}
        dayStreak={dayStreak}
        flamePops={flamePops}
        onHome={round ? goHome : degrees.round ? degrees.home : degreesSing.round ? degreesSing.home : null}
        actionsHidden={onboarding}
        onStats={() => setStatsOpenedAt(new Date())}
        onThemes={() => setThemesOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />

      {saveNotice.shown && <SaveNotice onDismiss={saveNotice.dismiss} />}

      <main className="flex flex-1 flex-col">
        {degrees.round ? (
          <FunctionalExercise
            round={degrees.round}
            level={degrees.level}
            custom={degrees.custom}
            melodyLevel={degrees.melodyLevel}
            chordLevel={degrees.chordLevel}
            degrees={degrees.degrees}
            totals={degrees.totals}
            playing={degrees.playing}
            sounding={degrees.sounding}
            audioError={degrees.audioError}
            suggestion={degrees.suggestion}
            onCadence={degrees.cadence}
            onNote={degrees.note}
            onResolution={degrees.resolution}
            onCompare={degrees.compare}
            onAnswer={degrees.answer}
            onUndo={degrees.undo}
            onNext={degrees.next}
            onAcceptSuggestion={degrees.acceptSuggestion}
            onDismissSuggestion={degrees.dismissSuggestion}
            onHome={degrees.home}
          />
        ) : degreesSing.round ? (
          <FunctionalSingExercise
            round={degreesSing.round}
            level={degreesSing.level}
            custom={degreesSing.custom}
            degrees={degreesSing.degrees}
            settings={settings}
            totals={degreesSing.totals}
            progress={degreesSing.progress}
            playing={degreesSing.playing}
            sounding={degreesSing.sounding}
            audioError={degreesSing.audioError}
            mic={degreesSing.mic}
            registerFrameHandler={degreesSing.registerFrameHandler}
            onCadence={degreesSing.cadence}
            onResolution={degreesSing.resolution}
            onDrone={degreesSing.drone}
            suggestion={degreesSing.suggestion}
            onAcceptSuggestion={degreesSing.acceptSuggestion}
            onDismissSuggestion={degreesSing.dismissSuggestion}
            onRecordStart={degreesSing.recordStart}
            onRecordEnd={degreesSing.recordEnd}
            onAttempt={degreesSing.attempt}
            onNext={degreesSing.next}
            onHome={degreesSing.home}
          />
        ) : round && singing ? (
          <SingExercise
            round={round}
            settings={settings}
            lit={playback.lit}
            playing={playback.playing}
            audioError={playback.audioError}
            stats={stats}
            progress={sing.progress}
            suggestion={suggestion}
            mic={mic}
            registerFrameHandler={registerFrameHandler}
            onPlayReference={handleReplay}
            onAid={handleAid}
            onCompare={handleCompare}
            onRecordStart={playback.stop}
            onAttempt={(hit, result) => {
              store.notePitch(round.question.intervalId, result.errorCents);
              sing.attempt(hit);
            }}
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
            audioError={playback.audioError}
            lit={playback.lit}
            playing={playback.playing}
            stats={stats}
            comparing={playback.comparing}
            onAnswer={handleAnswer}
            onReplay={handleReplay}
            onNext={() => handleNext()}
            onHome={goHome}
            onAcceptSuggestion={acceptSuggestion}
            onDismissSuggestion={dismissSuggestion}
          />
        ) : onboarding ? (
          <Onboarding
            settings={settings}
            rangeOnly={measureAgain}
            onDone={(patch) => {
              if (!measureAgain) {
                setHomePage(TRAINING_PAGE);
                focusAfterOnboarding.current = true;
              }
              updateSettings({ ...patch, onboarded: true });
              setMeasureAgain(false);
            }}
          />
        ) : (
          <HomePager
            // Intervals, Degrees, Piano and Tuner: it opens on Intervals, and back from an
            // exercise on the page the exercise started from.
            initialPage={homePage}
            onPageChange={setActivePage}
            pages={[
              {
                label: t('pager.train'),
                icon: <WaveIcon />,
                render: () => (
                  <Start
                    buttonRef={trainingStartRef}
                    settings={settings}
                    onStart={handleStart}
                    onChange={updateSettings}
                  />
                ),
              },
              {
                label: t('pager.degrees'),
                icon: <DegreeIcon />,
                render: () => (
                  <DegreesPage
                    // The level the exercise runs at (`playableLevel`), so the chip and the exercise agree.
                    level={degrees.level}
                    onLevelChange={functional.setLevel}
                    custom={functional.custom}
                    onCustomChange={functional.setCustom}
                    practice={functional.practice}
                    onPracticeChange={functional.setPractice}
                    melody={degrees.melodyLevel}
                    onMelodyChange={functional.setMelody}
                    chord={degrees.chordLevel}
                    onChordChange={functional.setChord}
                    voices={settings.voices}
                    onVoicesChange={(voices) => updateSettings({ voices })}
                    onStart={handleStartDegrees}
                  />
                ),
              },
              {
                label: t('pager.piano'),
                icon: <PianoIcon />,
                render: (active) => <Piano settings={settings} active={active} replay={pianoReplay} />,
              },
              {
                label: t('pager.tuner'),
                icon: <TunerIcon />,
                render: (active) => <Tuner volume={settings.volume} active={active} />,
              },
            ]}
          />
        )}
      </main>

      <UpdateNotice hidden={exerciseActive} aboveBar={!onboarding && !exerciseActive} />

      <Settings
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
        onMeasureAgain={() => {
          setSettingsOpen(false);
          if (round) goHome();
          else if (degreesSing.round) degreesSing.home();
          else if (degrees.round) degrees.home();
          setMeasureAgain(true);
        }}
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
        initialDomain={degreesContext ? 'degrees' : 'intervals'}
        functional={{
          hasData: functional.hasProgress,
          practice: functional.practice,
          content: (practice) => <FunctionalStats data={functional.data} practice={practice} today={statsOpenedAt ?? new Date(0)} />,
        }}
        onReset={() => {
          // Both domains' data; the functional level is kept.
          draws.current.queue = [];
          store.resetStats();
          functional.resetProgress();
        }}
        onClose={() => setStatsOpenedAt(null)}
      />
    </div>
  );
}
