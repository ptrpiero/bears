import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import { firstClick } from '../../../core/ui/components/firstClick';
import { ChevronDownIcon, PlayIcon, VoiceIcon } from '../../../core/ui/components/icons';
import { buttonClass, cardClass, chipClass, mainButtonClass } from '../../../core/ui/components/styles';
import { ArpeggioIcon, CheckIcon, HoldIcon, LeapsIcon, ReplayIcon, StepsIcon } from '../../../core/ui/components/viewIcons';
import { shownSteps } from '../app/shownSteps';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS, LEAP_LEVELS, type VoiceData, type VoicePart } from '../logic/data';
import { LEAPS } from '../logic/leaps';
import { levelInUse } from '../logic/levels';
import { EXERCISES, nextPart, type ExerciseId } from '../logic/today';
import { warmUpMinutes } from '../logic/warmUp';
import { STEP_ICONS } from './stepIcons';

const mainCardClass = `${cardClass} flex flex-col gap-3.5 p-4 short-portrait:gap-1.5 short-portrait:px-3.5 short-portrait:py-2.5 short-landscape:gap-2 short-landscape:px-3.5 short-landscape:py-3 short-landscape:max-[40rem]:gap-1.5 short-landscape:max-[40rem]:py-2`;

/** How an exercise is shown, whether it is a tile or what comes next. */
interface Exercise { icon: ReactNode; name: string; about: string; task: string }

const badgeClass = (done: boolean): string => `grid shrink-0 place-items-center ${done ? 'bg-secondary-soft text-secondary-text' : 'bg-accent-soft text-accent-text'}`;

/**
 * The Voice page of the home. Every day starts from the warm-up, the main card, with the exercises as tiles under it (beside
 * it in short landscape). Once the warm-up is done it shrinks to a row and the main card is the exercise that comes next;
 * with all done, the card says so. What is done today can always be done again.
 */
export default function VoiceHome({ range, data: { done, arpeggio, leaps }, today, onRange, chipRef, onOpen, openers }: {
  /** The player's range, or null while it is not known. */
  range: NoteRange | null;
  /** What was done, and the saved levels: a tile names the one in use in this range. */
  data: Pick<VoiceData, 'done' | 'arpeggio' | 'leaps'>;
  /** The local day (`YYYY-MM-DD`). */
  today: string;
  /** Opens the range question. */
  onRange: () => void;
  chipRef: RefObject<HTMLButtonElement | null>;
  /** Opens the warm-up or an exercise. */
  onOpen: (screen: VoicePart) => void;
  /** Filled with the buttons that open: the focus comes back to the one that was tapped, or to what took its place. */
  openers: RefObject<Partial<Record<VoicePart, HTMLButtonElement | null>>>;
}) {
  const { t } = useI18n();
  const isDone = (part: VoicePart): boolean => done[part] === today;
  const next = nextPart(done, today);
  const allDone = next === null;
  const steps = shownSteps();
  const arpeggioLevel = levelInUse(ARPEGGIO_LEVELS, ARPEGGIOS, range, arpeggio.current);
  const leapLevel = levelInUse(LEAP_LEVELS, LEAPS, range, leaps.current);
  const exercises: Record<ExerciseId, Exercise> = {
    hold: { icon: <HoldIcon />, name: t('voice.hold.title'), about: t('voice.hold.tile'), task: t('voice.hold.task') },
    scale: { icon: <StepsIcon />, name: t('voice.scale.title'), about: t('voice.scale.tile'), task: t('voice.pattern.task') },
    arpeggio: {
      icon: <ArpeggioIcon />, name: t('voice.arpeggio.title'), task: t('voice.pattern.task'),
      about: t('voice.level.tile', { name: t(`functional.mode.${ARPEGGIOS[arpeggioLevel].mode}`), n: ARPEGGIO_LEVELS.indexOf(arpeggioLevel) + 1 }),
    },
    leaps: {
      icon: <LeapsIcon />, name: t('voice.leaps.title'), task: t('voice.pattern.task'),
      about: t('voice.level.tile', { name: t(`voice.leaps.${leapLevel}`), n: LEAP_LEVELS.indexOf(leapLevel) + 1 }),
    },
  };
  /** The button that opens `id`: each part has one, wherever it is shown. */
  const opens = (id: VoicePart) => ({
    type: 'button' as const,
    ref: (el: HTMLButtonElement | null) => { openers.current[id] = el; },
    onClick: firstClick(() => onOpen(id)),
  });

  const start = (id: VoicePart, describedBy: string) => (
    <button {...opens(id)} aria-describedby={describedBy} className={`${mainButtonClass} w-full short-portrait:min-h-13 short-landscape:max-[40rem]:min-h-11`}>
      <PlayIcon className="text-[1.375rem]" /> {t('start.begin')}
    </button>
  );
  const rest = (moved = '') => <p className={`text-center text-[0.9375rem] leading-tight text-balance short-portrait:text-[0.8125rem] short-landscape:max-[40rem]:text-[0.8125rem] ${moved}`}>{t('voice.rest')}</p>;

  /** Alone in its row, a tile lies down. On the lowest screens each has room for the words, with a small icon beside them, and none lies down. */
  function tile(id: ExerciseId, alone: boolean): ReactNode {
    const { icon, name, about } = exercises[id];
    return (
      <button
        key={id}
        {...opens(id)}
        className={`${cardClass} flex text-left transition-colors hover:bg-surface-2 active:bg-surface-2 tiny:block tiny:min-h-14 tiny:p-2 ${alone
          ? 'col-span-2 min-h-18 items-center gap-3 px-3.5 py-2 short-portrait:min-h-15 short-landscape:min-h-15 tiny:col-span-1'
          : 'min-h-28 flex-col items-start gap-2 p-3.5 short-portrait:min-h-23 short-portrait:gap-1.5 short-portrait:p-2.5 short-portrait:py-2 short-landscape:min-h-23 short-landscape:gap-1.5 short-landscape:p-2.5'}`}
      >
        <span className={`${badgeClass(isDone(id))} size-10 rounded-chip text-[1.375rem] short-portrait:size-9 short-landscape:size-9 tiny:float-right tiny:size-auto tiny:bg-transparent tiny:text-xl`}>{isDone(id) ? <CheckIcon /> : icon}</span>
        <span className="flex flex-col gap-0.5 tiny:block tiny:space-y-0.5">
          <span className="block text-[1.0625rem] leading-tight font-extrabold short-portrait:text-base tiny:text-[0.9375rem]">{name}</span>{' '}
          <span className="block text-sm leading-tight text-muted short-portrait:text-[0.8125rem] short-landscape:text-[0.8125rem]">{isDone(id) ? t('voice.today.done') : about}</span>
        </span>
      </button>
    );
  }

  /** The warm-up as the main card: to start, or with everything done. */
  const warmUpCard = (
    <section aria-labelledby="warm-up" className={mainCardClass}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="warm-up" className="text-[1.625rem] leading-[1.1] font-extrabold short-portrait:text-[1.375rem] short-landscape:text-[1.375rem]">{t(allDone ? 'voice.today.all' : 'voice.warmUp')}</h2>
        {!allDone && <span className="shrink-0 text-[0.9375rem] font-extrabold text-muted">{t('voice.warmUp.minutes', { n: warmUpMinutes(steps) })}</span>}
      </div>
      {allDone && <p id="warm-up-name" className="sr-only">{t('voice.warmUp')}</p>}
      <ol className="isolate flex short-landscape:max-[40rem]:-mx-1.5">
        {steps.map(({ id }, i) => {
          const Icon = STEP_ICONS[id];
          return (
            <li key={id} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.25 short-landscape:max-[40rem]:flex-auto">
              {/* The way from the step before, and on to the next: in the narrowest card a step is as wide as its name. */}
              <span className={`absolute top-6 -z-10 h-0.75 short-portrait:top-5 short-landscape:top-5 short-landscape:max-[40rem]:top-4 ${allDone ? 'bg-secondary' : 'bg-line'} ${i > 0 ? 'left-0' : 'left-1/2'} ${i < steps.length - 1 ? 'right-0' : 'right-1/2'}`} />
              <span className={`relative grid size-13 place-items-center rounded-full text-2xl short-portrait:size-10.5 short-portrait:text-xl short-landscape:size-10.5 short-landscape:text-xl short-landscape:max-[40rem]:size-9 ${allDone ? 'bg-secondary-soft text-secondary-text' : 'bg-surface-2'}`}><Icon /></span>
              <span className="text-xs whitespace-nowrap text-muted">{t(`voice.warmUp.${id}`)}</span>
            </li>
          );
        })}
      </ol>
      {allDone ? (
        <button {...opens('warmUp')} aria-describedby="warm-up-name" className={`${buttonClass} w-full short-landscape:max-[40rem]:min-h-11`}>
          <ReplayIcon className="text-xl" /> {t('voice.again')}
        </button>
      ) : start('warmUp', 'warm-up')}
      {rest()}
    </section>
  );

  /** The warm-up behind, and `id` as the main card. */
  const nextCards = (id: ExerciseId) => (
    <>
      <section aria-labelledby="warm-up" className={`${cardClass} @container px-4 py-3 short-portrait:px-3.5 short-portrait:py-2 short-landscape:px-3.5 short-landscape:py-2`}>
        <div className="flex items-center gap-3 @max-[16rem]:gap-2">
          <span className={`${badgeClass(true)} size-11 rounded-full text-2xl`}><CheckIcon /></span>
          <div className="min-w-0 flex-1">
            <h2 id="warm-up" className="text-[1.1875rem] leading-tight font-extrabold short-portrait:text-[1.0625rem] short-landscape:text-[1.0625rem]">{t('voice.warmUp')}</h2>
            <p className="text-sm leading-tight text-secondary-text">{t('voice.today.done')}</p>
          </div>
          <button {...opens('warmUp')} aria-describedby="warm-up" className={`${buttonClass} min-h-11! shrink-0 px-3.5! shadow-none! @max-[16rem]:px-3!`}>
            {/* Beside a long name there is room for the icon alone. */}
            <ReplayIcon className="text-xl" /> <span className="@max-[19rem]:sr-only">{t('voice.again')}</span>
          </button>
        </div>
      </section>
      <section aria-labelledby="voice-next" className={mainCardClass}>
        <div className="flex items-center gap-3.5">
          <span className={`${badgeClass(false)} size-14 rounded-button text-[1.75rem] short-portrait:size-11 short-portrait:text-2xl short-landscape:size-11 short-landscape:text-2xl short-landscape:max-[40rem]:hidden`}>{exercises[id].icon}</span>
          <div className="min-w-0">
            <p className="text-[0.8125rem] leading-tight text-muted">{t('voice.today.next')}</p>
            <h2 id="voice-next" className="text-[1.625rem] leading-[1.1] font-extrabold short-portrait:text-[1.375rem] short-landscape:text-[1.375rem]">{exercises[id].name}</h2>
            <p className="text-sm leading-tight text-muted short-landscape:max-[40rem]:text-[0.8125rem]">{exercises[id].task}</p>
          </div>
        </div>
        {start(id, 'voice-next')}
        {/* The lowest screens have no room for it under two cards: there it takes the place beside the last tile, which an odd number leaves free. */}
        {rest('tiny:absolute tiny:right-0 tiny:bottom-3 tiny:grid tiny:h-14 tiny:w-[calc(50%-0.25rem)] tiny:place-items-center tiny:landscape:bottom-1 tiny:landscape:w-[calc(25%-0.5625rem)]')}
      </section>
    </>
  );

  const tiles = EXERCISES.filter((id) => id !== next);
  return (
    <section aria-label={t('pager.voice')} className="relative mx-auto flex w-full max-w-lg flex-1 flex-col gap-3.5 pt-2 pb-3 tiny:flex-none short-portrait:gap-1.5 short-portrait:pt-0 short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-2 short-landscape:items-start short-landscape:gap-x-5 short-landscape:pt-0 short-landscape:pb-1">
      <div className="flex flex-col gap-3.5 short-portrait:gap-2 short-landscape:gap-2 short-landscape:max-[40rem]:gap-1.5">
        {next && next !== 'warmUp' ? nextCards(next) : warmUpCard}
      </div>
      <div className="flex flex-col gap-2 short-portrait:gap-1 short-landscape:gap-1.5 tiny:landscape:self-stretch">
        <div className="flex min-h-11 items-center justify-between gap-2 pl-1">
          <h2 className="text-base font-extrabold">{t('voice.exercises')}</h2>
          <button type="button" ref={chipRef} onClick={onRange} className={chipClass}>
            <VoiceIcon className="shrink-0 text-xl" />
            {range ? <RangeText {...range} /> : t('voice.set')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 short-portrait:gap-2 short-landscape:gap-2 tiny:landscape:flex-1">
          {tiles.map((id, i) => tile(id, i === tiles.length - 1 && i % 2 === 0))}
        </div>
      </div>
    </section>
  );
}

function RangeText({ low, high }: NoteRange) {
  const { t, noteName, spokenNoteName } = useI18n();
  return (
    <>
      <span aria-hidden="true">{t('settings.voiceRange', { low: noteName(low), high: noteName(high) })}</span>
      <span className="sr-only">
        {t('voice.range', { range: t('settings.voiceRange', { low: spokenNoteName(low), high: spokenNoteName(high) }) })}
      </span>
      <ChevronDownIcon className="-mr-1 shrink-0" />
    </>
  );
}
