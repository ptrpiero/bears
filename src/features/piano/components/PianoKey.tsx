import { memo, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '../../../core/i18n';
import { navigateKey, WHITE_KEY_REM, type PIANO_KEYS } from '../../../core/music/logic/piano';

interface PianoKeyProps {
  note: (typeof PIANO_KEYS)[number];
  focused: boolean;
  held: boolean;
  reference: boolean;
  mark?: 'start' | 'end';
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
  onFocus: (midi: number) => void;
  onNavigate: (midi: number) => void;
  register: (midi: number, element: HTMLButtonElement | null) => void;
}

function keyFill(black: boolean, held: boolean, mark: PianoKeyProps['mark']): string {
  const neutral = black ? 'bg-zinc-900' : 'bg-white';
  if (held) return black ? 'bg-accent' : 'bg-[color-mix(in_srgb,var(--accent)_40%,white)]';
  if (mark === 'end') return 'bg-accent-key';
  if (mark === 'start') return `${black ? neutral : 'bg-accent-soft'} ring-4 ring-inset ring-accent-key`;
  return neutral;
}

/**
 * Momentary key. Each key keeps its own event bindings, and reads its name only when its props or the
 * language change. Black keys are about 26 px wide and at least 85 px tall, above the WCAG 2.5.8 minimum. The narrower
 * width preserves the geometry of a real instrument, with no extra hit area overlapping the whites.
 */
const PianoKey = memo(function PianoKey({
  note: { midi, black, center, width }, focused, held, reference, mark,
  onPress, onRelease, onFocus, onNavigate, register,
}: PianoKeyProps) {
  const { noteName, spokenNoteName } = useI18n();
  const release = () => onRelease(midi);
  const labelStyle = reference
    ? `font-bold text-[#18181b] underline decoration-2 underline-offset-2 ${held ? 'decoration-current' : 'decoration-accent-key'}`
    : 'font-semibold text-[#52525b]';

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
      className={`absolute top-0 touch-pan-x rounded-b-md transition-colors focus-visible:-outline-offset-4 ${
        black
          ? 'z-10 h-3/5 border border-t-0 border-black/60 shadow-md focus-visible:outline-white'
          : 'h-full focus-visible:outline-zinc-900'
      } ${keyFill(black, held, mark)}`}
    >
      {midi % 12 === 0 && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-1.5 text-center text-xs leading-none ${labelStyle}`}
        >
          {noteName(midi)}
        </span>
      )}
    </button>
  );
});

export default PianoKey;
