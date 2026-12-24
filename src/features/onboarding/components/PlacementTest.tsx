import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useFrameHandler, useMicFrames } from '../../../core/singing/app/useMicFrames';
import { usePlayback } from '../../../core/intervals/app/usePlayback';
import { useSingAttempt } from '../../../core/singing/app/useSingAttempt';
import { isMicSupported } from '../../../core/audio/useMicPitch';
import { useI18n } from '../../../core/i18n';
import { intervalName, intervalShort, levelLabel } from '../../../core/i18n/labels';
import { noteProgress } from '../../../core/singing/logic/attempt';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { intervalsForLevel, type LevelNumber } from '../../../core/intervals/logic/levels';
import { isMicFailure } from '../../../core/singing/logic/mic';
import { earPlacement, placedEar, placedVoice, PLACEMENT_PAUSE_MS, voicePlacement, type EarQuestion, type VoiceQuestion } from '../logic/placement';
import type { Settings } from '../../../core/settings/logic/settings';
import type { NoteRange } from '../../../core/music/logic/voices';
import AnswerButtons from '../../../core/intervals/components/AnswerButtons';
import { setHoldRing } from '../../../core/singing/components/holdRing';
import { HeadphonesIcon, MicIcon, PlayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { CheckIcon, ReplayIcon } from '../../../core/ui/components/viewIcons';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import { buttonClass, cardClass, mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import OnboardingPanel from '../../../core/ui/components/OnboardingPanel';
import { RecordButton } from '../../../core/singing/components/RecordBar';

type Levels = { level: LevelNumber; singLevel?: LevelNumber };
/** What the listening part found: the level it suggests and the intervals recognised, its reason. */
interface EarResult { level: LevelNumber; recognised: readonly IntervalId[]; total: number }
const heading = 'text-3xl leading-tight font-extrabold tracking-tight text-balance short-portrait:text-2xl lg:text-4xl short-landscape:text-2xl focus:outline-none';
/** The icon of a level in the result. */
const tile = 'grid size-10 shrink-0 place-items-center rounded-chip bg-surface-2 text-[1.375rem]';

function Progress({ kind, index, total }: { kind: 'ear' | 'voice'; index: number; total: number }) {
  const { t } = useI18n();
  const label = t(kind === 'ear' ? 'placement.ear.progress' : 'placement.voice.progress', { n: index + 1, total });
  return (
    <>
      <span role="img" aria-label={label} className="flex justify-center gap-2">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i <= index ? 'size-2 rounded-full bg-accent-strong' : 'size-2 rounded-full bg-line'} />
        ))}
      </span>
      <p role="status" className="sr-only">{label}</p>
    </>
  );
}

/** Only one transition timer is active, and leaving the test cancels it. */
function usePause() {
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (advance: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(advance, PLACEMENT_PAUSE_MS);
  };
}

function EarPlacement({ questions, settings, onFinish }: {
  questions: readonly EarQuestion[];
  settings: Settings;
  onFinish: (result: EarResult) => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<IntervalId | null>(null);
  const [unsure, setUnsure] = useState(false);
  const [played, setPlayed] = useState(settings.autoPlay);
  const entry = questions[index]!;
  const outcomes = useRef<boolean[]>([]);
  const replay = useRef<HTMLButtonElement>(null);
  const playback = usePlayback();
  const pause = usePause();
  const play = () => {
    playback.play(entry.question, settings);
    setPlayed(true);
  };
  const autoplay = useEffectEvent(() => {
    if (settings.autoPlay) playback.play(entry.question, settings);
  });
  useEffect(() => {
    replay.current?.focus();
    autoplay();
  }, [index]);

  /** Null: "Not sure", which counts as not recognised. */
  function answer(interval: IntervalId | null): void {
    if (!played || outcomes.current.length !== index) return;
    outcomes.current.push(interval === entry.question.intervalId);
    setSelected(interval);
    setUnsure(interval === null);
    playback.stop();
    pause(() => {
      if (index + 1 === questions.length) {
        onFinish({
          level: placedEar(outcomes.current),
          recognised: questions.filter((_, i) => outcomes.current[i]).map(({ question }) => question.intervalId),
          total: questions.length,
        });
      } else {
        setSelected(null);
        setUnsure(false);
        setPlayed(settings.autoPlay);
        setIndex(index + 1);
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center short-portrait:gap-2 short-landscape:grid short-landscape:grid-cols-[12rem_minmax(0,1fr)] short-landscape:gap-x-4">
      <div className="flex flex-col items-center gap-3 short-landscape:col-start-1 short-landscape:row-start-1">
        <h2 id="onboarding-title" className={heading}>{t('exercise.question')}</h2>
        <Progress kind="ear" index={index} total={questions.length} />
        <button type="button" ref={replay} aria-label={t(played ? 'exercise.replay' : 'exercise.play')} onClick={play}
          className="grid size-20 shrink-0 place-items-center rounded-full bg-brand text-3xl text-accent-ink shadow-main transition hover:brightness-105 active:scale-95 short-portrait:size-16 short-landscape:size-16">
          {played ? <ReplayIcon /> : <PlayIcon />}
        </button>
        {playback.audioError && <p role="status" className="text-sm text-muted">{t('exercise.audioError', { label: t('exercise.replay') })}</p>}
      </div>
      <AnswerButtons intervals={entry.answers} correct={entry.question.intervalId} answer={null} comparing={null} names={settings.intervalNames}
        placement={{ selected, ready: played && !unsure }} onAnswer={answer} />
      <button type="button" onClick={() => answer(null)} disabled={!played || selected !== null || unsure}
        className={`${quietButtonClass} disabled:opacity-50 short-landscape:col-start-1 short-landscape:row-start-2`}>
        {t('placement.unsure')}
      </button>
    </div>
  );
}

function VoicePlacement({ questions, settings, onFinish }: {
  questions: readonly VoiceQuestion[];
  settings: Settings;
  onFinish: (level: LevelNumber | null) => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [noted, setNoted] = useState(false);
  const outcomes = useRef<boolean[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const holdRingRef = useRef<SVGSVGElement>(null);
  const { question, judge, tolerance } = questions[index]!;
  const { mic, registerFrameHandler } = useMicFrames();
  const playback = usePlayback();
  const pause = usePause();
  const attempt = useSingAttempt({
    roundId: index,
    targetMidi: question.endMidi,
    tolerance,
    judgeOptions: judge === 'exact' ? { judge, startMidi: question.startMidi } : { judge },
    mic,
    onRecordStart: playback.stop,
    onReset: () => setHoldRing(holdRingRef.current, 0),
    onFrame: (_pitch, time, _level, samples) => setHoldRing(holdRingRef.current, noteProgress(samples, time)),
    onAttempt: (hit) => {
      outcomes.current.push(hit);
      setNoted(true);
      pause(() => {
        if (index + 1 === questions.length) onFinish(placedVoice(outcomes.current));
        else {
          setNoted(false);
          setIndex(index + 1);
        }
      });
    },
  });
  useFrameHandler(registerFrameHandler, attempt.handleFrame);
  const play = () => playback.play(question, settings, 'reference');
  const autoplay = useEffectEvent(() => {
    if (settings.autoPlay) play();
  });
  const unavailable = useEffectEvent(() => onFinish(null));
  useEffect(() => {
    title.current?.focus();
    autoplay();
  }, [index]);
  useEffect(() => {
    if (isMicFailure(mic.status)) unavailable();
  }, [mic.status]);

  return (
    <OnboardingPanel titleRef={title} title={<>
      <span role="img" aria-label={t('mode.ascending')} className="mr-2 inline-block text-accent-text">
        <ModeIcon mode="ascending" aria-hidden="true" />
      </span>
      {intervalName(t, question.intervalId)}
    </>}>
      <Progress kind="voice" index={index} total={questions.length} />
      <button type="button" onClick={play} disabled={attempt.recording || noted} aria-label={t('sing.listen')}
        className="grid size-16 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl text-accent-text disabled:opacity-50">
        <SpeakerIcon />
      </button>
      {playback.audioError && <p role="status" className="text-sm text-muted">{t('exercise.audioError', { label: t('sing.listen') })}</p>}
      {noted ? (
        <p role="status" className="flex min-h-16 items-center gap-2 text-sm text-accent-text"><CheckIcon />{t('placement.noted')}</p>
      ) : attempt.finished ? (
        <div>
          <p role="status" className="text-sm text-muted">{t('sing.noVoice')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={buttonClass} onClick={() => { attempt.clearResult(); void attempt.toggle(); }}>{t('sing.retry')}</button>
            <button type="button" className={buttonClass} onClick={() => onFinish(null)}>{t('placement.skipVoice')}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 short-landscape:gap-1">
          <p role="status" className="min-h-5 text-sm text-muted">{mic.status === 'requesting' ? t('sing.micRequesting') : attempt.noVoice && t('sing.quiet')}</p>
          <RecordButton recording={attempt.recording} canRecord={mic.status !== 'requesting'} ringRef={ringRef} holdRingRef={holdRingRef} onToggle={() => void attempt.toggle()} />
          <button type="button" onClick={() => onFinish(null)} className={quietButtonClass}>{t('placement.skipVoice')}</button>
        </div>
      )}
    </OnboardingPanel>
  );
}

function PlacementResult({ levels, ear, onPick, onUse }: {
  levels: Levels;
  ear: EarResult;
  onPick: () => void;
  onUse: (levels: Levels) => void;
}) {
  const { t } = useI18n();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  return (
    <OnboardingPanel title={t('placement.result')} titleRef={title}>
      <p className="-mt-3 font-bold short-landscape:-mt-1">
        {t('placement.reason', { n: ear.recognised.length, total: ear.total })}
        {ear.recognised.length > 0 && <span className="text-muted"> ({ear.recognised.map((id) => intervalShort(t, id)).join(', ')})</span>}
      </p>
      {/* Sideways the levels sit beside what to do with them. */}
      <div className="flex w-full flex-col items-center gap-6 short-landscape:grid short-landscape:grid-cols-2 short-landscape:gap-x-5 short-landscape:gap-y-1">
        <div className={`${cardClass} w-full max-w-sm divide-y divide-line px-4 py-1 text-left short-landscape:row-span-2`}>
          <div className="flex items-center gap-3 py-3 short-landscape:py-2">
            <span className={`${tile} text-accent-text`}><HeadphonesIcon /></span>
            <div>
              <p className="text-[1.0625rem] leading-tight font-extrabold">{t('practice.choose')} · {levelLabel(t, levels.level)}</p>
              <p className="text-sm text-muted">{intervalsForLevel(levels.level).map((id) => intervalShort(t, id)).join(' · ')}</p>
            </div>
          </div>
          {levels.singLevel !== undefined && (
            <p className="flex items-center gap-3 py-3 text-[1.0625rem] font-extrabold short-landscape:py-2">
              <span className={`${tile} text-secondary-text`}><MicIcon /></span>{t('practice.sing')} · {levelLabel(t, levels.singLevel)}
            </p>
          )}
        </div>
        <p className="text-sm text-muted">{t('placement.provisional')}</p>
        <div className="flex w-full flex-col items-center gap-1.5 short-landscape:gap-0">
          <button type="button" onClick={() => onUse(levels)} className={`${mainButtonClass} w-full max-w-xs`}>{t('placement.use')}</button>
          <button type="button" onClick={onPick} className={quietButtonClass}>{t('placement.pick')}</button>
        </div>
      </div>
    </OnboardingPanel>
  );
}

export default function PlacementTest({ settings, range, onPick, onUse }: {
  settings: Settings;
  range: NoteRange | null;
  onPick: () => void;
  onUse: (levels: Levels) => void;
}) {
  const [ear] = useState(() => earPlacement(Math.random));
  const [voice] = useState(() => range && isMicSupported() ? voicePlacement(range, Math.random) : []);
  const [earResult, setEarResult] = useState<EarResult | null>(null);
  const [voiceLevel, setVoiceLevel] = useState<LevelNumber | null | undefined>(undefined);
  if (earResult === null) return <EarPlacement questions={ear} settings={settings} onFinish={setEarResult} />;
  if (voice.length && voiceLevel === undefined) return <VoicePlacement questions={voice} settings={settings} onFinish={setVoiceLevel} />;
  const levels = voiceLevel == null ? { level: earResult.level } : { level: earResult.level, singLevel: voiceLevel };
  return <PlacementResult levels={levels} ear={earResult} onPick={onPick} onUse={onUse} />;
}
