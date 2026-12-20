import { useState } from 'react';
import { unlockAudio } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import { intervalName, intervalShort } from '../../../core/i18n/labels';
import { usePlayback } from '../../../core/intervals/app/usePlayback';
import { getInterval, type IntervalId } from '../../../core/intervals/logic/intervals';
import { generateQuestion, type Question } from '../../../core/intervals/logic/question';
import type { Settings } from '../../../core/settings/logic/settings';
import { CheckIcon, CrossIcon, ReplayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import Modal from '../../../core/ui/components/Modal';

/** Every example starts here (C4), so that only the interval changes. */
const EXAMPLE_ROOT = 60;

interface ExamplesProps {
  intervals: readonly IntervalId[];
  settings: Settings;
}

/**
 * The intervals of the level to hear, all rising from the same note, and a question on another note to try them. Nothing
 * is recorded: it uses neither the round nor the statistics. The playback lives with the open content only: mounted with
 * the closed sheet, it would stop the first question when Start replaces the home.
 */
export default function ExamplesSheet({ open, onClose, ...examples }: ExamplesProps & { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Modal open={open} variant="sheet" title={t('start.examples')} closeLabel={t('common.close')} onClose={onClose}>
      {open && <Examples {...examples} />}
    </Modal>
  );
}

function Examples({ intervals, settings }: ExamplesProps) {
  const { t } = useI18n();
  const playback = usePlayback();
  const [quiz, setQuiz] = useState<{ question: Question; answer: IntervalId | null } | null>(null);
  const asking = quiz !== null && quiz.answer === null;
  const label = asking ? t('exercise.replay') : t('placement.start');

  function hear(question: Question): void {
    void unlockAudio();
    playback.play(question, settings, 'comparison');
  }

  function ask(): void {
    if (asking) {
      void unlockAudio();
      playback.play(quiz.question, settings);
      return;
    }
    const question = generateQuestion({ intervals, mode: 'ascending', previousStart: quiz?.question.startMidi ?? EXAMPLE_ROOT });
    setQuiz({ question, answer: null });
    void unlockAudio();
    playback.play(question, settings);
  }

  function pick(id: IntervalId): void {
    if (asking) setQuiz({ ...quiz, answer: id });
    const startMidi = quiz?.question.startMidi ?? EXAMPLE_ROOT;
    hear({ intervalId: id, direction: 'ascending', startMidi, endMidi: startMidi + getInterval(id).semitones });
  }

  return (
    <div className="flex flex-col gap-1 px-3 pb-4">
      <p role="status" className="sr-only">
        {quiz?.answer && `${t(quiz.answer === quiz.question.intervalId ? 'exercise.correct' : 'exercise.wrong')} ${intervalName(t, quiz.question.intervalId)}`}
      </p>
      {playback.audioError && <p role="alert" className="px-3 text-sm text-danger">{t('exercise.audioError', { label: t('exercise.replay') })}</p>}
      <div role="group" aria-label={t(asking ? 'exercise.question' : 'answers.compare')} className="flex flex-col gap-1">
        {intervals.map((id) => {
          const short = intervalShort(t, id);
          const name = intervalName(t, id);
          const right = quiz?.answer && id === quiz.question.intervalId;
          const wrong = quiz?.answer === id && !right;
          return (
            <button
              key={id}
              type="button"
              onClick={() => pick(id)}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface-2 short-landscape:min-h-11 ${
                playback.comparing === id ? 'bg-accent-soft text-accent-text' : ''
              }`}
            >
              {!asking && <SpeakerIcon className="shrink-0 text-lg text-accent-text" />}
              <span className="min-w-0 flex-1 font-semibold">
                {name}
                {name !== short && <span className="font-normal text-muted"> · {short}</span>}
                {right && <span className="sr-only">{t('answers.correctSuffix')}</span>}
                {wrong && <span className="sr-only">{t('answers.wrongSuffix')}</span>}
              </span>
              {right && <CheckIcon className="shrink-0 text-xl text-success" />}
              {wrong && <CrossIcon className="shrink-0 text-xl text-danger" />}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={ask}
        className="sticky bottom-2 mt-2 inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-brand px-4 font-bold text-accent-ink shadow-lg shadow-accent/25 short-landscape:min-h-11"
      >
        {asking && <ReplayIcon />}
        {label}
        <span className="text-sm font-normal"> · {t('exercise.unscored')}</span>
      </button>
    </div>
  );
}
