import { useI18n } from '../../../core/i18n';
import { useSpokenDegree } from '../../../core/music/components/useDegreeName';
import type { Pattern } from '../logic/pattern';

/** How the notes of a pattern are said, one by one: "3", "5", "high 1". What stands higher in the picture has to be told. */
export function useSpokenNotes(): (pattern: Pattern) => string[] {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  return ({ degrees, octaves }) => degrees.map((id, i) => {
    const degree = spokenDegree(id);
    return octaves?.[i] ? t('voice.level.high', { degree }) : degree;
  });
}
