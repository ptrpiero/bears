import { useEffect, useRef, useState } from 'react';
import { stopAll } from '../../../core/audio/engine';
import { singingRange, type NoteRange } from '../../../core/music/logic/voices';
import type { RangeAnswer } from '../logic/range';

/** What waits for the range: it runs inside the tap that gives it, so it may open the microphone. */
type Go = (range: NoteRange) => void;

/**
 * The range question over the Voice home. The range chip opens it (`ask`); a Start goes through `withRange`, which runs
 * at once when the range is known and otherwise asks first and then goes on to what was tapped.
 */
export function useRangeQuestion(range: NoteRange | null, onAnswer: (answer: RangeAnswer) => void) {
  const [question, setQuestion] = useState<{ go?: Go } | null>(null);
  const open = question !== null;
  /** The chip that opens the question: the focus goes back to it. */
  const chipRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) chipRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // No sound outlives the change of screen: a replay when the question opens, a range being heard when it closes.
  function show(next: { go?: Go } | null): void {
    stopAll();
    setQuestion(next);
  }
  const close = () => show(null);
  return {
    open,
    chipRef,
    ask: () => show({}),
    withRange(go: Go): void {
      if (range) go(range);
      else show({ go });
    },
    answer(answer: RangeAnswer): void {
      close();
      onAnswer(answer);
      question?.go?.(singingRange(answer));
    },
    close,
  };
}
