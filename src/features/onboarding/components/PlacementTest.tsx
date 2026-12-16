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
import { micMessage } from '../../../core/singing/logic/mic';
import { earPlacement, placedEar, placedVoice, PLACEMENT_PAUSE_MS, voicePlacement, type EarQuestion, type VoiceQuestion } from '../logic/placement';
import type { Settings } from '../../../core/settings/logic/settings';
import type { NoteRange } from '../../../core/music/logic/voices';
import AnswerButtons from '../../../core/intervals/components/AnswerButtons';
import { setHoldRing } from '../../../core/singing/components/holdRing';
import { CheckIcon, MicIcon, PlayIcon, ReplayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import OnboardingPanel from './OnboardingPanel';
import RecordBar from '../../../core/singing/components/RecordBar';

type Levels = { level: LevelNumber; singLevel?: LevelNumber };
const heading = 'font-display text-3xl leading-tight font-bold text-balance short-landscape:text-2xl focus:outline-none';
const retryClass = 'min-h-12 rounded-2xl border border-line bg-surface px-5 font-semibold hover:border-accent';

function Progress({ kind, index, total }: { kind: 'ear' | 'voice'; index: number; total: number }) {
  const { t } = useI18n();
  const label = t(kind === 'ear' ? 'placement.ear.progress' : 'placement.voice.progress', { n: index + 1, total });
  return (
    <>
      <span role="img" aria-label={label} className="flex justify-center gap-2">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i <= index ? 'size-2 rounded-full bg-accent' : 'size-2 rounded-full bg-line'} />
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
  onFinish: (level: LevelNumber) => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<IntervalId | null>(null);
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

  function answer(interval: IntervalId): void {
    if (!played || outcomes.current.length !== index) return;
    outcomes.current.push(interval === entry.question.intervalId);
    setSelected(interval);
    playback.stop();
    pause(() => {
      if (index + 1 === questions.length) onFinish(placedEar(outcomes.current));
      else {
        setSelected(null);
        setPlayed(settings.autoPlay);
        setIndex(index + 1);
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center short-landscape:grid short-landscape:grid-cols-[12rem_minmax(0,1fr)] short-landscape:gap-x-4">
      <div className="flex flex-col items-center gap-3 short-landscape:col-start-1 short-landscape:row-start-1">
        <h2 id="onboarding-title" className={heading}>{t('exercise.question')}</h2>
        <Progress kind="ear" index={index} total={questions.length} />
        <button type="button" ref={replay} aria-label={t(played ? 'exercise.replay' : 'exercise.play')} onClick={play}
          className="grid size-20 shrink-0 place-items-center rounded-full bg-brand text-3xl text-accent-ink short-landscape:size-16">
          {played ? <ReplayIcon /> : <PlayIcon />}
        </button>
        {playback.audioError && <p role="status" className="text-sm text-muted">{t('exercise.audioError', { label: t('exercise.replay') })}</p>}
      </div>
      <AnswerButtons intervals={entry.answers} correct={entry.question.intervalId} answer={null} comparing={null}
        placement={{ selected, ready: played }} onAnswer={answer} />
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
    if (mic.status === 'denied' || mic.status === 'unsupported' || mic.status === 'error') unavailable();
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
            <button type="button" className={retryClass} onClick={() => { attempt.clearResult(); void attempt.toggle(); }}>{t('sing.retry')}</button>
            <button type="button" className={retryClass} onClick={() => onFinish(null)}>{t('placement.skipVoice')}</button>
          </div>
        </div>
      ) : (
        <RecordBar
          notice={mic.status === 'requesting' ? micMessage(mic.status) : null}
          noVoice={attempt.noVoice}
          resolved={false}
          recording={attempt.recording}
          canRecord={mic.status !== 'requesting'}
          ringRef={ringRef}
          holdRingRef={holdRingRef}
          onToggle={() => void attempt.toggle()}
          onNext={() => onFinish(null)}
          skipLabel={t('placement.skipVoice')}
        />
      )}
    </OnboardingPanel>
  );
}

function PlacementResult({ levels, onPick, onUse }: {
  levels: Levels;
  onPick: () => void;
  onUse: (levels: Levels) => void;
}) {
  const { t } = useI18n();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  return (
    <OnboardingPanel title={t('placement.result')} titleRef={title}>
      <div className="w-full max-w-sm space-y-2 rounded-3xl border border-line bg-surface p-4 text-left">
        <div className="flex items-start gap-3">
          <SpeakerIcon className="shrink-0 text-lg text-accent-text" />
          <div>
            <p className="font-semibold">{t('practice.choose')} · {levelLabel(t, levels.level)}</p>
            <p className="text-sm text-muted">{intervalsForLevel(levels.level).map((id) => intervalShort(t, id)).join(' · ')}</p>
          </div>
        </div>
        {levels.singLevel !== undefined && (
          <p className="flex items-center gap-3 font-semibold">
            <MicIcon className="shrink-0 text-lg text-accent-text" />{t('practice.sing')} · {levelLabel(t, levels.singLevel)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => onUse(levels)} className="min-h-14 rounded-2xl bg-brand px-6 font-bold text-accent-ink">{t('placement.use')}</button>
        <button type="button" onClick={onPick} className="min-h-11 px-4 text-sm font-semibold text-accent-text">{t('placement.pick')}</button>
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
  const [earLevel, setEarLevel] = useState<LevelNumber | null>(null);
  const [voiceLevel, setVoiceLevel] = useState<LevelNumber | null | undefined>(undefined);
  if (earLevel === null) return <EarPlacement questions={ear} settings={settings} onFinish={setEarLevel} />;
  if (voice.length && voiceLevel === undefined) return <VoicePlacement questions={voice} settings={settings} onFinish={setVoiceLevel} />;
  const levels = voiceLevel == null ? { level: earLevel } : { level: earLevel, singLevel: voiceLevel };
  return <PlacementResult levels={levels} onPick={onPick} onUse={onUse} />;
}
