import { useI18n } from '../../../core/i18n';

/** Displays a musical spelling and exposes its spoken form as ordinary text to assistive technology. */
export default function NoteText({ midi, className }: { midi: number; className?: string }) {
  const { noteName, spokenNoteName } = useI18n();
  return (
    <>
      <span aria-hidden="true" className={className}>{noteName(midi)}</span>
      <span className="sr-only">{spokenNoteName(midi)}</span>
    </>
  );
}
