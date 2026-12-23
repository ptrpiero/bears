import type { ReactNode } from 'react';
import { useI18n } from '../../../core/i18n';
import { cardClass } from '../../../core/ui/components/styles';
import { Spoken } from '../../../core/ui/components/Spoken';
import PianoStrip from './PianoStrip';

/**
 * The notes of an answered round on the keyboard, under a legend that names them: Start and Answer when listening, Start,
 * Target and You when singing (`sung`). The keyboard runs from edge to edge; `children` goes under it, on the same card. In short landscape the
 * keyboard gives up the height of a level offer (`--offer`, set by the exercise).
 */
export default function KeyboardCard({ start, target, sung, also, lit, low = false, children }: {
  start: number;
  target: number;
  sung?: number;
  also?: readonly number[];
  lit: readonly number[];
  /** Leaves more room to `children` in short landscape. */
  low?: boolean;
  children?: ReactNode;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const item = 'inline-flex items-center gap-1.5';
  return (
    <div className={`${cardClass} flex flex-col overflow-hidden`}>
      <p aria-hidden={sung === undefined ? undefined : true} className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-4 py-3 text-[0.8125rem] leading-tight text-muted short-landscape:py-2 lg:px-6 lg:text-sm">
        <span className={item}><span aria-hidden="true" className="size-3 rounded-full border border-muted bg-zinc-900" />{t('keys.start')} <Spoken visible={noteName(start)} spoken={spokenNoteName(start)} /></span>
        <span className={item}><span aria-hidden="true" className="size-3 rounded-full border border-line bg-accent-key" />{t(sung === undefined ? 'keys.answer' : 'keys.target')} <Spoken visible={noteName(target)} spoken={spokenNoteName(target)} /></span>
        {sung !== undefined && <span className={`${item} text-secondary-text`}><span aria-hidden="true" className="size-3 rounded-full border border-line bg-secondary" />{t('keys.you')}</span>}
      </p>
      <PianoStrip
        start={start}
        target={target}
        sung={sung}
        also={also}
        lit={lit}
        label={sung === undefined ? undefined : t('sing.keys', { start: spokenNoteName(start), target: spokenNoteName(target), sung: spokenNoteName(sung) })}
        className={`h-[clamp(5rem,calc(100dvh-34rem),9.375rem)] ${low ? 'short-landscape:h-[clamp(2.5rem,calc(100dvh-16.5rem-var(--offer,0rem)),8rem)]' : 'short-landscape:h-[clamp(3rem,calc(100dvh-13.5rem-var(--offer,0rem)),8rem)]'} lg:h-44 ${sung === undefined ? '' : 'mt-1'}`}
      />
      {children && <div className="p-3 short-landscape:p-2 lg:p-5">{children}</div>}
    </div>
  );
}
