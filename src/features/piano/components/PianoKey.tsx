import { memo, type KeyboardEvent } from 'react';
import { useI18n } from '../../../core/i18n';
import { navigateKey, WHITE_KEY_REM, type PIANO_KEYS } from '../../../core/music/logic/piano';
import { BLACK_KEY_LENGTH } from '../logic/slide';

interface PianoKeyProps {
  note: (typeof PIANO_KEYS)[number];
  focused: boolean;
  held: boolean;
  /** Marks the C the computer keyboard starts from: always, or only where a mouse or trackpad suggests that there is one. */
  reference?: 'always' | 'pointer';
  mark?: 'start' | 'end';
  /** Pressed and released as a button, with the keyboard or by assistive technology; `useKeySlide` follows the fingers. */
  onPress: (midi: number, by: 'button') => void;
  onRelease: (midi: number, by: 'button') => void;
  onFocus: (midi: number) => void;
  onNavigate: (midi: number) => void;
  register: (midi: number, element: HTMLButtonElement | null) => void;
}

function keyFill(black: boolean, held: boolean, mark: PianoKeyProps['mark']): string {
  const neutral = black ? 'bg-zinc-900' : 'bg-white';
  if (held) return 'bg-accent forced-colors:bg-[Highlight]';
  if (mark === 'end') return 'bg-accent-key';
  if (mark === 'start') return `${black ? neutral : 'bg-[color-mix(in_srgb,var(--accent)_25%,white)]'} ring-4 ring-inset ring-accent-key`;
  return neutral;
}

/**
 * Momentary key. Its name is only spoken: the reading card shows what is played. The keyboard as a whole follows the
 * fingers; a key reads its name only when its props or the language change. Black keys are about 26 px wide and at least
 * 68 px tall, above the WCAG 2.5.8 minimum. The narrower width preserves the geometry of a real instrument, with no extra
 * hit area overlapping the whites.
 */
const PianoKey = memo(function PianoKey({
  note: { midi, black, center, width }, focused, held, reference, mark,
  onPress, onRelease, onFocus, onNavigate, register,
}: PianoKeyProps) {
  const { spokenNoteName } = useI18n();
  const release = () => onRelease(midi, 'button');

  function keyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) onPress(midi, 'button');
      return;
    }
    const next = navigateKey(midi, event.key);
    if (next === undefined) return;
    event.preventDefault();
    onNavigate(next);
  }

  return (
    <button
      ref={element => register(midi, element)}
      type="button"
      tabIndex={focused ? 0 : -1}
      aria-label={spokenNoteName(midi)}
      onKeyDown={keyDown}
      onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') release(); }}
      onClick={() => {
        // Assistive technology can activate the button without key or pointer events. The click of a tap that has
        // already played does not get here (`useKeySlide`).
        onFocus(midi);
        onPress(midi, 'button');
        release();
      }}
      onFocus={() => onFocus(midi)}
      onBlur={release}
      style={{
        left: `${center * 100 - width / 2}%`,
        width: black ? `${width}%` : `calc(${WHITE_KEY_REM}rem - 1px)`,
        height: black ? `${BLACK_KEY_LENGTH * 100}%` : '100%',
      }}
      className={`absolute top-0 transition-colors focus-visible:-outline-offset-4 ${
        black
          ? 'z-10 rounded-b-[0.625rem] border border-t-0 border-black/60 shadow-md focus-visible:outline-white'
          // Forced colours paint the keys like the gaps between them: a border tells them apart.
          : 'focus-visible:outline-zinc-900 forced-colors:border'
      } ${keyFill(black, held, mark)}`}
    >
      {/* Like the bump on a computer key. Its white edge keeps `accent-key` readable on any fill of the key. */}
      {reference && (
        <span
          aria-hidden="true"
          className={`absolute bottom-3 left-1/2 h-2.5 w-6 -translate-x-1/2 rounded-full border-2 border-white bg-accent-key forced-color-adjust-none short-landscape:bottom-2 ${
            reference === 'pointer' ? 'hidden [@media(hover:hover)_and_(pointer:fine)]:block' : ''
          }`}
        />
      )}
    </button>
  );
});

export default PianoKey;
