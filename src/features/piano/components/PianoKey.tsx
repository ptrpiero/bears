import { memo, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '../../../core/i18n';
import { splitNoteName } from '../../../core/singing/logic/singing';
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
  if (held) return 'bg-accent';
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
  const labelStyle = `${held || reference ? 'text-[#18181b]' : 'text-[#52525b]'} ${
    reference ? `underline decoration-2 underline-offset-2 ${held ? 'decoration-current' : 'decoration-accent-key'}` : ''
  }`;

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
          : 'h-full focus-visible:outline-zinc-900'
      } ${keyFill(black, held, mark)}`}
    >
      {/* The white keys are named; each C carries its octave. */}
      {!black && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-3 text-center text-sm leading-none font-extrabold short-landscape:bottom-2 ${labelStyle}`}
        >
          {midi % 12 === 0 ? noteName(midi) : splitNoteName(noteName(midi))[0]}
        </span>
      )}
    </button>
  );
});

export default PianoKey;
