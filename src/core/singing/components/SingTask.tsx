import type { ReactNode, Ref } from 'react';
import { useI18n } from '../../i18n';
import { SpeakerIcon } from '../../ui/components/icons';
import { buttonClass, cardClass } from '../../ui/components/styles';

/** What to sing, on one card: the button that plays the note (or the key) to start from, and the interval or degree. */
export default function SingTask({ titleId, buttonRef, note, label, playing, disabled, onPlay, prompt, children }: {
  titleId: string;
  buttonRef: Ref<HTMLButtonElement>;
  /** What the button plays, written under its icon. */
  note: string;
  label: string;
  playing: boolean;
  disabled: boolean;
  onPlay: () => void;
  /** The small line over the title. */
  prompt: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className={`${cardClass} flex items-center gap-3.5 px-4 py-3.5 short-landscape:gap-2.5 short-landscape:px-3 short-landscape:py-2 lg:px-5 lg:py-4.5`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={onPlay}
        disabled={disabled}
        aria-label={playing ? t('exercise.playing', { label }) : label}
        className={`${buttonClass} min-h-16 w-19 shrink-0 short-landscape:min-h-14 short-landscape:w-16 flex-col gap-0.5! px-1! ${playing ? 'border-transparent! bg-accent-soft! text-accent-text!' : ''}`}
      >
        <SpeakerIcon className="text-[1.375rem]" />
        <span className="text-[0.9375rem] font-extrabold">{note}</span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8125rem] leading-tight text-muted">{prompt}</p>
        <h2 id={titleId} className="mt-0.5 flex items-center gap-2 text-[1.625rem] leading-tight font-extrabold tracking-tight text-balance max-[360px]:text-xl short-landscape:text-xl short-landscape:max-[40rem]:text-lg lg:text-[2rem]">
          {children}
        </h2>
      </div>
    </div>
  );
}
