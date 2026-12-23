import { useI18n } from '../../i18n';

/** How far a sung note was from the one asked, in words: "12 cents above E4", or "In tune" when it rounds to nothing. */
export function useCentsText(): (errorCents: number, note: string) => string {
  const { t } = useI18n();
  return (errorCents, note) => {
    const n = Math.round(Math.abs(errorCents));
    return n === 0 ? t('sing.inTune') : t.plural(errorCents > 0 ? 'sing.centsAbove' : 'sing.centsBelow', n, { n, note });
  };
}
