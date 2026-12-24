import { useEffect, useMemo, useRef, useState } from 'react';
import { deferredView, useIdlePreload } from './shared/app/deferredViews';
import { useTrainingBack } from './shell/app/useTrainingBack';
import HomeScreen, { TRAINING_PAGE, VOICE_PAGE } from './shell/components/HomeScreen';
import type { PianoReplay } from './features/piano';
import { Start, useIntervalTraining } from './features/intervals';
import Header from './shell/components/Header';
import SaveNotice from './shell/components/SaveNotice';
import UpdateNotice from './shell/components/UpdateNotice';
import { useTheme } from './shell/theme';
import { useInstallPrompt } from './shell/app/useInstallPrompt';
import type { Language } from './core/i18n/translations';
import { I18nProvider, useI18n } from './core/i18n';
import { intervalName } from './core/i18n/labels';
import { useDayStreak } from './shell/app/useDayStreak';
import { useSaveNotice, type SaveNoticeState } from './shell/app/useSaveNotice';
import { useFunctionalSing, useFunctionalStore, useFunctionalTraining, type FunctionalStore } from './features/functional';
import { answerRange, hasProgress, resetProgress, useRangeQuestion, useVoiceScreen, useVoiceStore, voiceRange, type VoiceStore } from './features/voice';
import { singingRange } from './core/music/logic/voices';
import { practiceDays } from './core/intervals/logic/stats';
import { usePersistentState, type PersistentState } from './core/storage/app/usePersistentState';

const IntervalExercise = deferredView(() => import('./features/intervals/components/IntervalExercise'));
const Settings = deferredView(() => import('./shell/components/Settings'));
const Stats = deferredView(() => import('./features/stats/components/Stats'));
const DegreesPage = deferredView(() => import('./features/functional/components/DegreesPage'));
const Onboarding = deferredView(() => import('./features/onboarding/components/Onboarding'));
const FunctionalStats = deferredView(() => import('./features/functional/components/FunctionalStats'));
const FunctionalExercise = deferredView(() => import('./features/functional/components/FunctionalExercise'));
const FunctionalSingExercise = deferredView(() => import('./features/functional/components/FunctionalSingExercise'));
const VoiceHome = deferredView(() => import('./features/voice/components/VoiceHome'));
const RangeQuestion = deferredView(() => import('./features/voice/components/RangeQuestion'));
const VoiceScreen = deferredView(() => import('./features/voice/components/VoiceScreen'));

/** App owns persistence, the home layout and the bridge between Intervals, Degrees (D18) and Voice. */
export default function App({ entryLanguage }: { entryLanguage?: Language }) {
  const saveNotice = useSaveNotice();
  const store = usePersistentState(saveNotice.checkSaved);
  // Once the user changes language, returning to Auto follows the browser again.
  const [hint, setHint] = useState(entryLanguage);
  const preference = store.settings.language;
  if (hint && preference !== 'system') setHint(undefined);
  // The functional data (Degrees): its failed saves share the interval keys' `SaveNotice`.
  const functional = useFunctionalStore(saveNotice.checkSaved);
  const voice = useVoiceStore(saveNotice.checkSaved);
  return (
    <I18nProvider preference={preference === 'system' && hint ? hint : preference} accidentals={store.settings.accidentals}>
      <AppContent store={store} saveNotice={saveNotice} functional={functional} voice={voice} />
    </I18nProvider>
  );
}

function AppContent({
  store,
  saveNotice,
  functional,
  voice,
}: {
  store: PersistentState;
  saveNotice: SaveNoticeState;
  functional: FunctionalStore;
  voice: VoiceStore;
}) {
  const { settings, history } = store;
  // One streak over the practised days of every section: the header only ever sees day keys.
  const voiceDays = voice.data.practiceDays;
  const practicedDays = useMemo(() => new Set([...practiceDays(history), ...functional.practiceDays, ...voiceDays]), [history, functional.practiceDays, voiceDays]);
  const { t } = useI18n();
  const [settingsOpen, setSettingsOpen] = useState<boolean | null>(null);
  /** A visit to one setup step: the range from Settings, the voice at the first Start in Sing. */
  const [visit, setVisit] = useState<'range' | 'voice' | null>(null);
  const trainingStartRef = useRef<HTMLButtonElement>(null);
  const focusAfterOnboarding = useRef(false);
  const [statsOpenedAt, setStatsOpenedAt] = useState<Date | null>();
  const viewsReady = useIdlePreload();
  const installation = useInstallPrompt();
  const [activePage, setActivePage] = useState(TRAINING_PAGE);
  const domain = settings.trainingDomain;
  const { today, dayStreak, streakGrew, flamePopped, markDay } = useDayStreak(practicedDays);
  // A functional round or sung round counts for the streak the moment it is recorded, like an interval result.
  const degreesStore: FunctionalStore = {
    ...functional,
    recordRound: (outcome, date) => {
      const right = functional.recordRound(outcome, date);
      markDay(date);
      return right;
    },
    recordSung: (result, date, level) => {
      functional.recordSung(result, date, level);
      markDay(date);
    },
  };
  const degrees = useFunctionalTraining({ settings, store: degreesStore });
  const degreesSing = useFunctionalSing({ settings, store: degreesStore, singRange: singingRange(settings) });
  const degreesRunning = degrees.round !== null || degreesSing.round !== null;
  const training = useIntervalTraining({ ...store, onResultRecorded: markDay });
  const { round, lastQuestion, updateSettings, home: goHome } = training;
  useTheme(settings.theme, settings.palette);
  const range = voiceRange(settings, voice.data.rangeAnswered);
  const rangeQuestion = useRangeQuestion(range, (answer) => {
    // One range for the whole app: Training sings in it too.
    updateSettings({ ...answer, voiceSet: true });
    voice.update(answerRange);
  });
  const voiceScreen = useVoiceScreen();
  // The Piano page's chip replays the last question of the most recent exercise, of either domain.
  const [lastDomain, setLastDomain] = useState<'intervals' | 'degrees'>('intervals');
  const pianoReplay: PianoReplay | null =
    lastDomain === 'degrees' && degrees.hasLast
      ? { label: t('pager.degrees'), onReplay: degrees.replayLast, onStop: degrees.stopReplay }
      : lastQuestion && {
        label: intervalName(t, lastQuestion.intervalId),
        keys: [lastQuestion.startMidi, lastQuestion.endMidi],
        onReplay: training.replayLast,
        onStop: training.stopReplay,
      };
  const exerciseActive = round !== null || degreesRunning;
  const exitExercise = round ? goHome : degrees.round ? degrees.home : degreesSing.round ? degreesSing.home : null;
  /** A screen over the home. Over another section than Training it is one more step away: Back returns to the section first. */
  const voiceOpen = rangeQuestion.open || voiceScreen.screen !== null;
  const screenOpen = exerciseActive || visit !== null || voiceOpen;
  useTrainingBack((activePage === TRAINING_PAGE ? 0 : 1) + (screenOpen ? 1 : 0), (depth) => {
    if (exitExercise) exitExercise();
    else if (visit) setVisit(null);
    else if (rangeQuestion.open) rangeQuestion.close();
    else if (voiceScreen.screen) voiceScreen.close();
    if (depth === 0) setActivePage(TRAINING_PAGE);
  });

  /** The first Start in Sing asks for a comfortable range, whatever the domain; Start then waits for the next tap. */
  function askForVoice(): boolean {
    if (settings.voiceSet) return false;
    setVisit('voice');
    return true;
  }

  function handleStart(): void {
    if (settings.practice === 'sing' && askForVoice()) return;
    setLastDomain('intervals');
    degrees.stopReplay();
    training.start();
  }

  /**
   * Degrees' Start: Home returns to the page it was started from (Degrees, decision D12). In Sing the microphone is
   * asked here, inside the tap; the Piano chip keeps replaying the last listening question.
   */
  function handleStartDegrees(): void {
    if (functional.practice === 'sing') {
      if (askForVoice()) return;
      degrees.stopReplay();
      degreesSing.start();
      return;
    }
    setLastDomain('degrees');
    degrees.start();
  }

  // First run: a short setup before the home screen (also re-run from Settings).
  const onboarding = (visit !== null || !settings.onboarded) && !exerciseActive;
  useEffect(() => {
    if (!onboarding && focusAfterOnboarding.current) {
      focusAfterOnboarding.current = false;
      trainingStartRef.current?.focus();
    }
  }, [onboarding]);

  return (
    <div
      className={`mx-auto flex min-h-dvh max-w-lg flex-col px-4 pt-[max(env(safe-area-inset-top),0.75rem)] lg:max-w-5xl lg:px-8 lg:pb-4 short-landscape:max-w-none short-landscape:pl-[max(env(safe-area-inset-left),1rem)] short-landscape:pr-[max(env(safe-area-inset-right),1rem)] short-landscape:pt-[max(env(safe-area-inset-top),0.25rem)] ${
        // The home tab bar and an exercise handle the bottom safe area themselves.
        onboarding || rangeQuestion.open ? 'pb-[max(env(safe-area-inset-bottom),1rem)]' : ''
      }`}
    >
      {/* An exercise has its own top row (`ExerciseTopRow`): the way home, the progress and Skip. */}
      {!exerciseActive && !voiceOpen && (
        <Header
          palette={settings.palette}
          dayStreak={dayStreak}
          streakGrew={streakGrew}
          onFlamePopped={flamePopped}
          actionsHidden={onboarding}
          onStats={activePage === VOICE_PAGE ? undefined : () => setStatsOpenedAt(new Date())}
          onSettings={() => setSettingsOpen(true)}
        />
      )}

      {saveNotice.shown && <SaveNotice onDismiss={saveNotice.dismiss} />}

      <main className="flex flex-1 flex-col">
        {degrees.round ? (
          <FunctionalExercise
            round={degrees.round}
            palette={settings.palette}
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
            onReplay={degrees.replay}
            onResolution={degrees.resolution}
            onCompare={degrees.compare}
            onComparePair={degrees.comparePair}
            onRetry={degrees.retry}
            onAnswer={degrees.answer}
            onUndo={degrees.undo}
            melodyCheck={settings.melodyCheck}
            onCheck={degrees.check}
            onStep={degrees.step}
            intro={degrees.intro}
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
            onListen={() => {
              // The same session goes on by ear.
              degreesSing.home();
              functional.setPractice('choose');
              setLastDomain('degrees');
              degrees.start();
            }}
            onRecordStart={degreesSing.recordStart}
            onRecordEnd={degreesSing.recordEnd}
            onAttempt={degreesSing.attempt}
            onNext={degreesSing.next}
            onHome={degreesSing.home}
          />
        ) : round ? (
          <IntervalExercise training={training} settings={settings} />
        ) : onboarding ? (
          <Onboarding
            settings={settings}
            only={visit}
            onDone={(patch) => {
              if (visit !== 'range') {
                setActivePage(TRAINING_PAGE);
                focusAfterOnboarding.current = true;
              }
              updateSettings({ ...patch, onboarded: true });
              setVisit(null);
            }}
          />
        ) : rangeQuestion.open ? (
          <RangeQuestion settings={settings} onAnswer={rangeQuestion.answer} onClose={rangeQuestion.close} />
        ) : voiceScreen.screen && range ? (
          <VoiceScreen screen={voiceScreen.screen} mic={voiceScreen.mic} settings={settings} range={range} store={voice} dayStreak={dayStreak} onPractised={markDay} onOpen={voiceScreen.open} onHome={voiceScreen.close} />
        ) : (
          <HomeScreen
            page={activePage}
            onDomainChange={(trainingDomain) => updateSettings({ trainingDomain })}
            onPageChange={setActivePage}
            settings={settings}
            pianoReplay={pianoReplay}
            help={t(
              domain === 'intervals' ? `start.goal.${settings.practice}`
                : functional.practice === 'sing' ? 'functional.goal.sing'
                  : degrees.chordLevel !== null ? 'functional.goal.chord'
                    : degrees.melodyLevel !== null ? 'functional.goal.melody' : 'functional.goal.choose',
            )}
            viewsReady={viewsReady}
            training={<Start buttonRef={trainingStartRef} settings={settings} history={history} onStart={handleStart} onStartSet={() => { setLastDomain('intervals'); degrees.stopReplay(); training.startSet(); }} onChange={updateSettings} onPrepare={() => { void IntervalExercise.preload().catch(() => undefined); }} />}
            voice={<VoiceHome range={range} arpeggio={voice.data.arpeggio.current} done={voice.data.done} today={today} onRange={rangeQuestion.ask} chipRef={rangeQuestion.chipRef} openers={voiceScreen.openers}
              onOpen={(screen) => rangeQuestion.withRange(() => voiceScreen.open(screen))} />}
            degrees={(
              <DegreesPage
                data={functional.data}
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
                onVoicesChange={(voices) => updateSettings({ voices, voiceSet: true })}
                onStart={handleStartDegrees}
              />
            )}
          />
        )}
      </main>

      <UpdateNotice hidden={exerciseActive || voiceOpen} aboveBar={!onboarding && !exerciseActive} />

      {settingsOpen !== null && <Settings
        open={settingsOpen}
        settings={settings}
        installation={installation}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
        onMeasureAgain={() => {
          setSettingsOpen(false);
          // Voice uses the range too: from its page the player comes back to it.
          if (activePage !== VOICE_PAGE) setActivePage(TRAINING_PAGE);
          setVisit('range');
        }}
      />}

      {statsOpenedAt !== undefined && <Stats
        openedAt={statsOpenedAt}
        history={history}
        practice={settings.practice}
        initialDomain={domain}
        functional={{
          hasData: functional.hasProgress,
          practice: functional.practice,
          content: (practice) => <FunctionalStats data={functional.data} practice={practice} today={statsOpenedAt ?? new Date(0)} />,
        }}
        hasVoiceData={hasProgress(voice.data)}
        onPractisePair={(pair) => {
          setStatsOpenedAt(null);
          setActivePage(TRAINING_PAGE);
          setLastDomain('intervals');
          training.startSet(pair);
        }}
        onReset={() => {
          // The data of every section; the levels and what else was chosen are kept.
          training.clearReviewQueue();
          store.resetStats();
          functional.resetProgress();
          voice.update(resetProgress);
        }}
        onClose={() => setStatsOpenedAt(null)}
      />}
    </div>
  );
}
