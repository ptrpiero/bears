import { useI18n } from '../../i18n';

export default function RangeLabel({ low, high }: { low: number; high: number }) {
  const { t, noteName, spokenNoteName } = useI18n();
  return (
    <>
      <span aria-hidden="true" className="text-xs font-medium text-muted">
        {t('settings.voiceRange', { low: noteName(low), high: noteName(high) })}
      </span>
      <span className="sr-only">
        {t('settings.voiceRange', { low: spokenNoteName(low), high: spokenNoteName(high) })}
      </span>
    </>
  );
}
