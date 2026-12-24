import { useI18n } from '../../../core/i18n';

/** The place in the warm-up: a mark per step, full once it is past; the one on screen is longer and fills up with its time. */
export default function StepMarks({ step, total, progress }: { step: number; total: number; /** Of the step on screen, from 0 to 1. */ progress: number }) {
  const { t } = useI18n();
  return (
    <span role="img" aria-label={t('voice.warmUp.progress', { n: step + 1, total })} className="flex max-w-full gap-1.25 short-portrait:gap-1 short-landscape:gap-1 short-landscape:max-[40rem]:gap-0.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2.5 short-landscape:max-[40rem]:h-1.5 overflow-hidden rounded-full border bg-surface ${i <= step ? 'border-accent-strong' : 'border-line'} ${i === step ? 'w-11 short-portrait:w-7.5 short-landscape:w-7.5 short-landscape:max-[40rem]:min-w-4' : 'w-5.5 short-portrait:w-4 short-landscape:w-4'}`}>
          {i <= step && (
            <span
              style={{ width: `${(i < step ? 1 : progress) * 100}%` }}
              className={`block h-full bg-accent-strong ${i === step ? 'transition-[width] duration-1000 ease-linear motion-reduce:transition-none' : ''}`}
            />
          )}
        </span>
      ))}
    </span>
  );
}
