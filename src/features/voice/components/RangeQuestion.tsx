import { useEffect, useRef, useState } from 'react';
import { playSequence, stopAll, unlockAudio } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.voice';
import RangeLabel from '../../../core/music/components/RangeLabel';
import { VOICE_RANGES, voicesForRange, VOICES, type NoteRange, type Voice } from '../../../core/music/logic/voices';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import RangeCheck from '../../../core/singing/components/RangeCheck';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { MicIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import OnboardingPanel from '../../../core/ui/components/OnboardingPanel';
import { chipClass, mainButtonClass, voiceCardClass } from '../../../core/ui/components/styles';
import { CheckIcon } from '../../../core/ui/components/viewIcons';
import { firstChoice, type RangeAnswer, type RangeChoice } from '../logic/range';

/** Where setting the range by hand starts when nothing is chosen yet: around middle C. */
const BLANK_RANGE: NoteRange = { low: 54, high: 66 };

/** "Which range feels comfortable?": one voice type, or the player's own measured range. Asked once, changed from the range chip. */
export default function RangeQuestion({ settings, onAnswer, onClose }: {
  settings: Settings;
  onAnswer: (answer: RangeAnswer) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [measured, setMeasured] = useState(settings.measuredRange);
  const [choice, setChoice] = useState<RangeChoice | null>(() => firstChoice(settings));
  const [measuring, setMeasuring] = useState(false);
  const { mic, registerFrameHandler } = useMicFrames();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), [measuring]);

  const range = choice === 'mine' ? measured : choice && VOICE_RANGES[choice];
  const measureLabel = t(mic.status === 'unsupported' ? 'onboarding.setRange' : 'onboarding.measure');

  function preview(midis: readonly number[]): void {
    void unlockAudio();
    void playSequence(midis, playOptions(settings)).catch(() => undefined);
  }
  function measure(): void {
    // The microphone would hear the range still playing.
    stopAll();
    if (mic.status !== 'unsupported') void mic.start();
    setMeasuring(true);
  }
  function backToChoice(): void {
    mic.stop();
    setMeasuring(false);
  }
  function answer(): void {
    if (!range || !choice) return;
    onAnswer(choice === 'mine'
      ? { voices: voicesForRange(range.low, range.high), measuredRange: range }
      : { voices: [choice], measuredRange: null });
  }

  const card = (id: Voice | 'mine', label: string, notes: NoteRange) => (
    <label key={id} className={`${voiceCardClass(choice === id)} cursor-pointer ${id === 'mine' ? 'col-span-2 short-landscape:col-span-4 lg:col-span-4' : ''}`}>
      <input type="radio" name="voice-range" className="sr-only" checked={choice === id} onChange={() => setChoice(id)} />
      {choice === id && <CheckIcon className="absolute top-2 right-2.5 text-lg" />}
      <span className="text-[1.1875rem] leading-tight font-extrabold">{label}</span>
      <span className="sr-only">, </span>
      <RangeLabel {...notes} size="text-sm" />
    </label>
  );

  return (
    <>
      <ExerciseTopRow palette={settings.palette} onHome={onClose} onClose={measuring ? backToChoice : onClose} />
      <section aria-labelledby="onboarding-title" className="mx-auto flex w-full max-w-md flex-1 flex-col short-landscape:max-w-2xl lg:max-w-170">
        {measuring ? (
          <RangeCheck micStatus={mic.status} onRestart={() => void mic.start()} titleRef={titleRef}
            registerFrameHandler={registerFrameHandler} initialRange={range ?? BLANK_RANGE} onPreview={preview}
            onChooseVoice={backToChoice}
            onMeasured={(next) => {
              setMeasured(next);
              setChoice('mine');
              backToChoice();
            }} />
        ) : (
          <>
            <OnboardingPanel title={t('onboarding.voice')} titleRef={titleRef}>
              <fieldset aria-labelledby="onboarding-title" className="grid w-full min-w-0 grid-cols-2 gap-3 short-landscape:grid-cols-4 short-landscape:gap-2 lg:grid-cols-4">
                {VOICES.map((voice) => card(voice, t(`voice.${voice}.name`), VOICE_RANGES[voice]))}
                {measured && card('mine', t('voice.mine'), measured)}
              </fieldset>
              <div className="flex flex-col items-center gap-3 short-portrait:gap-2 short-landscape:flex-row lg:flex-row">
                <button type="button" disabled={!range} onClick={() => range && preview([range.low, range.high])}
                  className={`${chipClass} bg-surface-2 text-accent-text disabled:opacity-40`}>
                  <SpeakerIcon className="text-xl" /> {t('onboarding.preview')}
                </button>
                <button type="button" onClick={measure} className={`${chipClass} text-accent-text`}>
                  <MicIcon className="text-xl" /> {measureLabel}
                </button>
              </div>
            </OnboardingPanel>
            <button type="button" disabled={!range} onClick={answer}
              className={`${mainButtonClass} w-full disabled:opacity-40 short-landscape:mx-auto short-landscape:max-w-xs lg:mx-auto lg:max-w-xs`}>
              {t('onboarding.next')}
            </button>
          </>
        )}
      </section>
    </>
  );
}
