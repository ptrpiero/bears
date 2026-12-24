import type { Ref } from 'react';
import { useI18n } from '../../i18n';
import { firstClick } from './firstClick';
import { ArrowRightIcon } from './viewIcons';
import { mainButtonClass } from './styles';

/** The main action once a question is answered, the same in every exercise: full width, under the thumb. */
export default function NextButton({ buttonRef, onClick, shortcut = false }: {
  buttonRef?: Ref<HTMLButtonElement>;
  onClick: () => void;
  /** The exercise answers the `N` key. */
  shortcut?: boolean;
}) {
  const { t } = useI18n();
  return (
    <button ref={buttonRef} type="button" onClick={firstClick(onClick)} aria-keyshortcuts={shortcut ? 'N' : undefined} className={`${mainButtonClass} w-full`}>
      {t('exercise.next')} <ArrowRightIcon className="text-xl" />
    </button>
  );
}
