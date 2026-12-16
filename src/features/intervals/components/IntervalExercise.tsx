import type { useIntervalTraining } from '../app/useIntervalTraining';
import type { Settings } from '../../../core/settings/logic/settings';
import Exercise from './Exercise';
import SingExercise from './SingExercise';

/** Routes the same Intervals session to its listening or singing view. */
export default function IntervalExercise({ training, settings }: {
  training: ReturnType<typeof useIntervalTraining>;
  settings: Settings;
}) {
  const { round } = training;
  if (!round) return null;
  return training.singing ? (
    <SingExercise
      round={round}
      settings={settings}
      lit={training.playback.lit}
      playing={training.playback.playing}
      audioError={training.playback.audioError}
      stats={training.stats}
      progress={training.sing.progress}
      suggestion={training.suggestion}
      mic={training.mic}
      registerFrameHandler={training.registerFrameHandler}
      onPlayReference={training.replay}
      onAid={training.aid}
      onCompare={training.compare}
      onRecordStart={training.playback.stop}
      onAttempt={training.attempt}
      onNext={() => training.next()}
      onHome={training.home}
      onAcceptSuggestion={training.acceptSuggestion}
      onDismissSuggestion={training.dismissSuggestion}
    />
  ) : (
    <Exercise
      round={round}
      settings={settings}
      intervals={training.intervals}
      suggestion={training.suggestion}
      audioError={training.playback.audioError}
      lit={training.playback.lit}
      playing={training.playback.playing}
      stats={training.stats}
      comparing={training.playback.comparing}
      onAnswer={training.answer}
      onReplay={training.replay}
      onNext={() => training.next()}
      onHome={training.home}
      onAcceptSuggestion={training.acceptSuggestion}
      onDismissSuggestion={training.dismissSuggestion}
    />
  );
}
