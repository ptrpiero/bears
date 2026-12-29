import { useEffect, useReducer, useRef } from 'react';
import { chosenRange, initialFlow, onboardingFlow, SETUP_STEPS, stepNumber, type FlowAction, type SetupVisit } from '../app/onboardingFlow';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import { playSequence, stopAll, unlockAudio } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.onboarding';
import { EXPERIENCES } from '../../../core/intervals/logic/levels';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import { MIDDLE_C } from '../../../core/music/logic/piano';
import { rangeForVoices, toggleVoice, VOICE_RANGES, VOICES } from '../../../core/music/logic/voices';
import { logoSrc } from '../../../core/theme/logic/palettes';
import { MicIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { ArrowLeftIcon, CheckIcon, MelodyIcon } from '../../../core/ui/components/viewIcons';
import { chipClass, mainButtonClass, quietButtonClass, voiceCardClass } from '../../../core/ui/components/styles';
import OnboardingPanel from '../../../core/ui/components/OnboardingPanel';
import PlacementTest from './PlacementTest';
import RangeCheck from '../../../core/singing/components/RangeCheck';
import RangeLabel from '../../../core/music/components/RangeLabel';

/** A choice that moves on when tapped. */
const goCard = 'border border-line bg-surface text-ink shadow-card transition-colors hover:bg-surface-2';

/**
 * Which of the three steps this is, in words and in marks. The title of the step carries the words as its description.
 * Larger text leaves no room between Back and Skip: it takes a line of its own (a 320 px phone at the normal size has it).
 */
function Stepper({ step }: { step: number }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-1.5 text-center max-[19.9rem]:order-last max-[19.9rem]:col-span-3">
      <span id="onboarding-step" className="text-sm leading-tight font-bold text-muted">{t('onboarding.progress', { n: step, total: SETUP_STEPS })}</span>
      <span aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: SETUP_STEPS }, (_, i) => (
          <span key={i} className={`h-1.5 w-6 rounded-full border ${i < step ? 'border-accent-strong bg-accent-strong forced-colors:bg-[Highlight]' : 'border-line bg-surface-2'}`} />
        ))}
      </span>
    </div>
  );
}

/** The setup: welcome, voice (or its measured range), level (or the placement). `only`: a visit to one step. `again`: run once more from Settings. */
export default function Onboarding({ settings, only = null, again = false, onDone }: {
  settings: Settings;
  only?: SetupVisit | null;
  again?: boolean;
  onDone: (patch: Partial<Settings>) => void;
}) {
  const { t } = useI18n();
  const [flow, dispatch] = useReducer(onboardingFlow, settings, (initial) => initialFlow(initial, only));
  const { step, range, useRange, voices } = flow;
  const { mic, registerFrameHandler } = useMicFrames();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const { stop } = mic;

  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      // The button that opened it is gone. A first visit starts at the top of the page.
      if (only || again) titleRef.current?.focus();
      return;
    }
    // Placement focuses its first replay button and the titles of subsequent parts.
    if (step !== 'placement') titleRef.current?.focus();
  }, [only, again, step]);

  function send(action: FlowAction): void {
    const next = onboardingFlow(flow, action);
    if (next.result) {
      stop();
      onDone(next.result);
    } else {
      if (step === 'range' && next.step !== 'range') stop();
      dispatch(action);
    }
  }

  const chosen = chosenRange(flow);
  const nominal = voices.length > 0 ? rangeForVoices(voices) : null;
  const middle = nominal ? Math.round((nominal.low + nominal.high) / 2) : MIDDLE_C;
  const initialRange = range ?? { low: middle - 6, high: middle + 6 };
  function preview(midis: readonly number[]): void {
    void unlockAudio();
    void playSequence(midis, playOptions(settings)).catch(() => undefined);
  }
  return (
    <section aria-labelledby="onboarding-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 py-4 short-portrait:gap-1 short-portrait:py-1 motion-safe:animate-rise lg:my-auto lg:max-w-170 lg:flex-none lg:gap-2 lg:rounded-sheet lg:border lg:border-line lg:bg-surface lg:px-6 lg:pt-3 lg:shadow-card short-landscape:max-w-2xl short-landscape:gap-1 short-landscape:py-1">
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center">
        {step !== 'welcome' ? (
          <button type="button" onClick={() => send({ type: 'back' })} aria-label={t('onboarding.back')}
            className="grid size-11 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink">
            <ArrowLeftIcon />
          </button>
        ) : <span />}
        {!only && <Stepper step={stepNumber(step)} />}
        <button type="button" onClick={() => send({ type: 'skip' })}
          className="col-start-3 min-h-11 justify-self-end rounded-full px-3 text-[0.9375rem] font-bold text-muted hover:bg-surface-2 hover:text-ink">
          {t('onboarding.skip')}
        </button>
      </div>

      {step === 'welcome' && (
        <OnboardingPanel title={t('onboarding.welcome')} titleRef={titleRef} describedBy="onboarding-step">
          {/* On large screens the header keeps the logo; where larger text leaves little height, Next needs the room. */}
          <img src={logoSrc(settings.palette)} alt="" className="-order-1 size-24 rounded-card short-landscape:size-16 short-landscape:[@media(height<21rem)]:hidden [@media(orientation:portrait)_and_(height<30rem)]:hidden lg:hidden" />
          <p className="-mt-3 max-w-xs text-lg short-portrait:-mt-1 short-landscape:mt-0 leading-snug text-balance text-muted">{t('onboarding.about')}</p>
          <button type="button" onClick={() => send({ type: 'next' })} className={`${mainButtonClass} w-full max-w-xs short-landscape:w-56`}>
            {t('onboarding.next')}
          </button>
        </OnboardingPanel>
      )}

      {step === 'voice' && (
        <OnboardingPanel title={t('onboarding.voice')} titleRef={titleRef} describedBy={only ? undefined : 'onboarding-step onboarding-why'}>
          {!only && <p id="onboarding-why" className="-mt-4 text-muted short-portrait:-mt-3 short-portrait:text-sm short-landscape:-mt-2 short-landscape:text-sm">{t('onboarding.why')}</p>}
          <div role="group" aria-label={t('start.voice')} className="grid w-full grid-cols-2 gap-3 lg:grid-cols-4 short-landscape:grid-cols-4 short-landscape:gap-2">
            {VOICES.map((voice) => {
              const active = !useRange && voices.includes(voice);
              return (
                <button key={voice} type="button" role="checkbox" aria-checked={active} className={voiceCardClass(active)}
                  onClick={() => send({ type: 'setVoices', voices: useRange ? [voice] : toggleVoice(voices, voice) })}>
                  {active && <CheckIcon aria-hidden="true" className="absolute top-2 right-2 text-sm" />}
                  <span className="text-[1.1875rem] leading-tight font-extrabold">{t(`voice.${voice}.name`)}</span>
                  <RangeLabel {...VOICE_RANGES[voice]} />
                </button>
              );
            })}
            {range && (
              <button type="button" role="checkbox" aria-checked={useRange} onClick={() => send({ type: 'useRange' })}
                className={voiceCardClass(useRange) + ' col-span-2 lg:col-span-4 short-landscape:col-span-4'}>
                <MicIcon aria-hidden="true" className="absolute top-2 left-2 text-secondary-text" />
                {useRange && <CheckIcon aria-hidden="true" className="absolute top-2 right-2 text-sm" />}
                <span className="text-[1.1875rem] leading-tight font-extrabold">{t('voice.mine')}</span>
                <RangeLabel {...range} />
              </button>
            )}
          </div>
          <div className="flex w-full flex-col items-center gap-3 short-portrait:gap-2 lg:flex-row lg:flex-wrap lg:justify-center short-landscape:flex-row short-landscape:justify-center">
            <button type="button" disabled={!chosen} onClick={() => chosen && preview([chosen.low, chosen.high])}
              className={`${chipClass} text-accent-text disabled:opacity-40`}>
              <SpeakerIcon /> {t('onboarding.preview')}
            </button>
            <button type="button" onClick={() => {
              // The microphone would hear the range still playing.
              stopAll();
              if (mic.status !== 'unsupported') void mic.start();
              send({ type: 'measure' });
            }} className={`${chipClass} text-accent-text`}>
              <MicIcon /> {t(mic.status === 'unsupported' ? 'onboarding.setRange' : 'onboarding.measure')}
            </button>
            <button type="button" disabled={!chosen} onClick={() => send({ type: 'next' })}
              className={`${mainButtonClass} disabled:opacity-40 mt-2 w-full max-w-xs lg:mt-0 lg:w-65 short-landscape:mt-0 short-landscape:w-56`}>
              {t('onboarding.next')}
            </button>
          </div>
        </OnboardingPanel>
      )}

      {step === 'range' && (
        <RangeCheck micStatus={mic.status} onRestart={() => void mic.start()} titleRef={titleRef}
          registerFrameHandler={registerFrameHandler} initialRange={initialRange} onPreview={preview}
          onChooseVoice={only === 'range' ? undefined : () => send({ type: 'back' })} onMeasured={(measured) => send({ type: 'setRange', range: measured })} />
      )}

      {step === 'level' && (
        <OnboardingPanel title={t('onboarding.level')} titleRef={titleRef} describedBy="onboarding-step">
          <div className="grid w-full max-w-sm grid-cols-1 gap-3 lg:max-w-none lg:grid-cols-3 short-landscape:max-w-none short-landscape:grid-cols-3">
            {EXPERIENCES.map((experience) => (
              <button key={experience} type="button" onClick={() => send({ type: 'setLevel', experience })}
                className={`min-h-14 rounded-button px-4 py-2 text-[1.0625rem] leading-tight font-extrabold text-balance ${goCard}`}>
                {t(`experience.${experience}`)}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { void unlockAudio(); send({ type: 'placement' }); }}
            className={quietButtonClass}>
            <MelodyIcon /> {t('placement.start')}
          </button>
        </OnboardingPanel>
      )}

      {step === 'placement' && (
        <PlacementTest settings={settings} range={useRange ? range : null}
          onPick={() => send({ type: 'chooseLevel' })}
          onUse={(levels) => send({ type: 'usePlacement', levels })} />
      )}
    </section>
  );
}
