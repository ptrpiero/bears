import { memo, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '../../../core/i18n';
import { navigateKey, WHITE_KEY_REM, type PIANO_KEYS } from '../../../core/music/logic/piano';

interface PianoKeyProps {
  note: (typeof PIANO_KEYS)[number];
  focused: boolean;
  held: boolean;
  /** Marks the C the computer keyboard starts from: always, or only where a mouse or trackpad suggests that there is one. */
  reference?: 'always' | 'pointer';
  mark?: 'start' | 'end';
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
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
 * Momentary key. Its name is only spoken: the reading card shows what is played. Each key keeps its own event bindings,
 * and reads its name only when its props or the language change. Black keys are about 26 px wide and at least 85 px tall,
 * above the WCAG 2.5.8 minimum. The narrower width preserves the geometry of a real instrument, with no extra hit area
 * overlapping the whites.
 */
const PianoKey = memo(function PianoKey({
  note: { midi, black, center, width }, focused, held, reference, mark,
  onPress, onRelease, onFocus, onNavigate, register,
}: PianoKeyProps) {
  const { spokenNoteName } = useI18n();
  const release = () => onRelease(midi);

  function pointerDown(event: PointerEvent<HTMLButtonElement>): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    onFocus(midi);
    onPress(midi);
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) onPress(midi);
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
      onPointerDown={pointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onKeyDown={keyDown}
      onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') release(); }}
      onClick={event => {
        // Assistive technology can activate the button without sending key or pointer events.
        if (event.detail !== 0) return;
        onFocus(midi);
        onPress(midi);
        release();
      }}
      onFocus={() => onFocus(midi)}
      onBlur={release}
      onContextMenu={event => event.preventDefault()}
      style={{
        left: `${center * 100 - width / 2}%`,
        width: black ? `${width}%` : `calc(${WHITE_KEY_REM}rem - 1px)`,
      }}
      className={`absolute top-0 touch-pan-x transition-colors focus-visible:-outline-offset-4 ${
        black
          ? 'z-10 h-[57%] rounded-b-[0.625rem] border border-t-0 border-black/60 shadow-md focus-visible:outline-white'
          // Forced colours paint the keys like the gaps between them: a border tells them apart.
          : 'h-full focus-visible:outline-zinc-900 forced-colors:border'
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
