import { useEffect, useReducer, useRef } from 'react';
import { initialFlow, onboardingFlow, type FlowAction, type SetupVisit } from '../app/onboardingFlow';
import { useMicFrames } from '../../../core/singing/app/useMicFrames';
import { playSequence, unlockAudio } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import { EXPERIENCES } from '../../../core/intervals/logic/levels';
import { playOptions, type Settings } from '../../../core/settings/logic/settings';
import { rangeForVoices, toggleVoice, VOICE_RANGES, VOICES } from '../../../core/music/logic/voices';
import { ArrowLeftIcon, CheckIcon, MicIcon, NoteIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import OnboardingPanel from './OnboardingPanel';
import PlacementTest from './PlacementTest';
import RangeCheck from './RangeCheck';
import RangeLabel from '../../../core/music/components/RangeLabel';

const card = (active: boolean) =>
  'relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 font-semibold short-landscape:min-h-14 short-landscape:py-1 ' +
  (active ? 'border-accent-strong bg-accent-soft text-accent-text' : 'border-line bg-surface text-ink hover:border-accent/60');

/** Listen first or set up singing (voice and range), then self-assessment or placement. `only`: a visit to one step. */
export default function Onboarding({ settings, only = null, onDone }: {
  settings: Settings;
  only?: SetupVisit | null;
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
      if (only) titleRef.current?.focus();
      return;
    }
    // Placement focuses its first replay button and the titles of subsequent parts.
    if (step !== 'placement') titleRef.current?.focus();
  }, [only, step]);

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

  const total = flow.path === 'sing' ? 3 : 2;
  const progress = step === 'welcome' ? 1 : step === 'level' || step === 'placement' ? total : 2;
  const nominal = rangeForVoices(voices);
  const middle = Math.round((nominal.low + nominal.high) / 2);
  const initialRange = range ?? { low: middle - 6, high: middle + 6 };
  function preview(midis: readonly number[]): void {
    void unlockAudio();
    void playSequence(midis, playOptions(settings)).catch(() => undefined);
  }
  return (
    <section aria-labelledby="onboarding-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 py-4 motion-safe:animate-rise short-landscape:max-w-2xl short-landscape:gap-1 short-landscape:py-1">
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center">
        {step !== 'welcome' ? (
          <button type="button" onClick={() => send({ type: 'back' })} aria-label={t('onboarding.back')}
            className="grid size-11 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink">
            <ArrowLeftIcon />
          </button>
        ) : <span />}
        {!only && (
          <span className="flex items-center gap-2" role="img" aria-label={t('onboarding.progress', { n: progress, total })}>
            {Array.from({ length: total }, (_, i) => i + 1).map((i) => (
              <span key={i} className={'h-2 rounded-full transition-all ' + (i === progress ? 'w-6 bg-accent' : 'w-2 ' + (i < progress ? 'bg-accent/60' : 'bg-line'))} />
            ))}
          </span>
        )}
        <button type="button" onClick={() => send({ type: 'skip' })}
          className="col-start-3 min-h-11 justify-self-end rounded-full px-4 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink">
          {t('onboarding.skip')}
        </button>
      </div>

      {step === 'welcome' && (
        <OnboardingPanel title={t('onboarding.welcome')} titleRef={titleRef}>
          <div className="grid w-full max-w-sm grid-cols-1 gap-3 short-landscape:max-w-none short-landscape:grid-cols-2">
            {([['listen', 'start.goal.choose'], ['sing', 'start.goal.sing']] as const).map(([path, goal]) => (
              <button key={path} type="button" onClick={() => send({ type: path })}
                className="flex min-h-20 items-center gap-4 rounded-2xl border-2 border-line bg-surface px-4 py-3 text-left text-ink transition-colors hover:bg-surface-2">
                <span className="shrink-0 text-2xl text-accent-text">{path === 'sing' ? <MicIcon /> : <SpeakerIcon />}</span>
                <span>
                  <span className="block font-semibold">{t(`onboarding.${path}`)}</span>
                  <span className="block text-sm text-muted">{t(goal)}</span>
                </span>
              </button>
            ))}
          </div>
        </OnboardingPanel>
      )}

      {step === 'voice' && (
        <OnboardingPanel title={t('onboarding.voice')} titleRef={titleRef}>
          <div role="group" aria-label={t('start.voice')} className="grid w-full grid-cols-2 gap-3 short-landscape:grid-cols-4 short-landscape:gap-2">
            {VOICES.map((voice) => {
              const active = !useRange && voices.includes(voice);
              return (
                <button key={voice} type="button" role="checkbox" aria-checked={active} className={card(active)}
                  onClick={() => send({ type: 'setVoices', voices: useRange ? [voice] : toggleVoice(voices, voice) })}>
                  {active && <CheckIcon aria-hidden="true" className="absolute top-2 right-2 text-sm" />}
                  <span className="text-lg">{t(`voice.${voice}.name`)}</span>
                  <RangeLabel {...VOICE_RANGES[voice]} />
                </button>
              );
            })}
            {range && (
              <button type="button" role="checkbox" aria-checked={useRange} onClick={() => send({ type: 'useRange' })}
                className={card(useRange) + ' col-span-2 short-landscape:col-span-4'}>
                <MicIcon aria-hidden="true" className="absolute top-2 left-2 text-secondary-text" />
                {useRange && <CheckIcon aria-hidden="true" className="absolute top-2 right-2 text-sm" />}
                <span className="text-lg">{t('voice.mine')}</span>
                <RangeLabel {...range} />
              </button>
            )}
          </div>
          <p className="text-xs text-muted short-landscape:-my-1.5">{t('sing.micLocal')}</p>
          <div className="flex w-full flex-col items-center gap-3 short-landscape:flex-row short-landscape:justify-center">
            <button type="button" onClick={() => {
              const { low, high } = useRange && range ? range : nominal;
              preview([low, high]);
            }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-accent-text hover:border-accent">
              <SpeakerIcon /> {t('onboarding.preview')}
            </button>
            <button type="button" onClick={() => {
              if (mic.status !== 'unsupported') void mic.start();
              send({ type: 'measure' });
            }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-accent-text hover:border-accent">
              <MicIcon /> {t(mic.status === 'unsupported' ? 'onboarding.setRange' : 'onboarding.measure')}
            </button>
            <button type="button" onClick={() => send({ type: 'next' })}
              className="mt-2 min-h-14 w-full max-w-xs rounded-2xl bg-brand font-display text-lg font-bold text-accent-ink shadow-lg shadow-accent/30 short-landscape:mt-0 short-landscape:min-h-12 short-landscape:w-56">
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
        <OnboardingPanel title={t('onboarding.level')} titleRef={titleRef}>
          <div className="grid w-full max-w-sm grid-cols-1 gap-3 short-landscape:max-w-none short-landscape:grid-cols-3">
            {EXPERIENCES.map((experience) => (
              <button key={experience} type="button" onClick={() => send({ type: 'setLevel', experience })}
                className="min-h-14 rounded-2xl border-2 border-line bg-surface px-4 py-2 text-base leading-snug font-semibold text-balance text-ink transition-colors hover:border-accent/60">
                {t(`experience.${experience}`)}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { void unlockAudio(); send({ type: 'placement' }); }}
            className="inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-accent-text">
            <NoteIcon /> {t('placement.start')}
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
