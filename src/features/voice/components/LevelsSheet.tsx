import { useI18n } from '../../../core/i18n';
import type { NoteRange } from '../../../core/music/logic/voices';
import { useDegreeSymbol } from '../../../core/music/components/useDegreeName';
import Modal from '../../../core/ui/components/Modal';
import { Spoken } from '../../../core/ui/components/Spoken';
import { selectedClass } from '../../../core/ui/components/styles';
import type { LevelPatterns } from '../logic/levels';
import { fits, patternNotes } from '../logic/pattern';
import { useSpokenNotes } from './useSpokenNotes';

/** What a level is called: "Major", and in the sheet what sets it apart, "1st inversion". */
export interface LevelName {
  name: string;
  detail?: string;
}

/**
 * The levels of an exercise with the notes of each, two to a row on a phone turned sideways. A tap chooses and closes: nothing
 * else to confirm. A level that does not fit the range cannot be chosen, and says why.
 */
export default function LevelsSheet<L extends string>({ open, title, ladder, patterns, nameOf, range, level, onChoose, onClose }: {
  open: boolean;
  title: string;
  /** The levels, in order. */
  ladder: readonly L[];
  patterns: LevelPatterns<L>;
  nameOf: (level: L) => LevelName;
  range: NoteRange;
  /** The one in use. */
  level: L;
  onChoose: (level: L) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenNotes = useSpokenNotes();
  return (
    <Modal open={open} variant="sheet" title={title} closeLabel={t('common.close')} onClose={onClose} className="short-landscape:max-w-2xl!"
      // With large text they do not all fit: the one in use comes under the header.
      onOpen={(dialog) => dialog.querySelector('[aria-current]')?.scrollIntoView({ block: 'start' })}>
      <div className="flex flex-col gap-2 px-5 pt-1 pb-5 short-landscape:grid short-landscape:grid-cols-2">
        {ladder.map((id, i) => {
          const pattern = patterns[id];
          const { name, detail } = nameOf(id);
          const notes = patternNotes(0, pattern);
          /** Each note once, in the order it is sung. */
          const once = notes.flatMap((note, at) => (notes.indexOf(note) === at ? at : []));
          const spoken = spokenNotes(pattern);
          const available = fits(range, pattern);
          const under = available ? detail : t('voice.level.tooWide');
          return (
            <button
              key={id}
              type="button"
              disabled={!available}
              aria-current={id === level || undefined}
              onClick={() => onChoose(id)}
              className={`flex min-h-15 scroll-mt-20 items-center justify-between gap-3 rounded-button px-4.5 py-1.5 text-left text-[1.0625rem] leading-tight font-bold transition-colors short-landscape:min-h-13 short-landscape:px-3.5 ${id === level ? selectedClass : 'enabled:hover:bg-surface-2 enabled:active:bg-surface-2 disabled:text-muted'}`}
            >
              <span>
                {t('voice.level.name', { n: i + 1, name })}{' '}
                {under && <span className="block text-sm leading-tight font-normal text-muted">{under}</span>}
              </span>{' '}
              <span className="shrink-0 text-[0.9375rem] text-muted">
                <Spoken visible={once.map((at) => symbol(pattern.degrees[at]!)).join(' · ')} spoken={once.map((at) => spoken[at]).join(', ')} />
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
