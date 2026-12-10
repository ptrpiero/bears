import { useI18n } from '../../i18n';

/**
 * The Degrees page of the home pager (behind the `degrees` feature flag). For now only its `sr-only`
 * heading: the Start button and the level chip come with the first functional screens.
 */
export default function DegreesPage() {
  const { t } = useI18n();
  return (
    <section className="relative flex flex-1 flex-col items-center justify-center gap-4 py-4">
      <h2 className="sr-only">{t('pager.degrees')}</h2>
    </section>
  );
}
