import type { useIntervalTraining } from '../app/useIntervalTraining';
import type { Settings } from '../../../core/settings/logic/settings';
import { doneIn } from '../logic/set';
import Exercise from './Exercise';
import SetRecap from './SetRecap';
import SingExercise from './SingExercise';

/** Routes the same Intervals session to its listening or singing view, or to the recap of a session that has ended. */
export default function IntervalExercise({ training, settings }: {
  training: ReturnType<typeof useIntervalTraining>;
  settings: Settings;
}) {
  const { round, set } = training;
  if (!round) return null;
  if (set?.recap) {
    return (
      <SetRecap
        palette={settings.palette}
        set={set.tally}
        length={set.length}
        level={settings.level}
        unscored={set.pair !== null}
        onPair={training.startPair}
        onAgain={training.again}
        onHome={training.home}
      />
    );
  }
  // Try again leaves the count where it is; a pair chosen from the recap is counted, but not scored.
  const position = set && round.purpose !== 'retry' ? { question: Math.min(doneIn(set.tally) + (round.answer ? 0 : 1), set.length), total: set.length } : null;
  const unscored = round.purpose !== 'scored';
  return training.singing ? (
    <SingExercise
      round={round}
      settings={settings}
      lit={training.playback.lit}
      playing={training.playback.playing}
      audioError={training.playback.audioError}
      stats={training.stats}
      set={position}
      unscored={unscored}
      progress={training.sing.progress}
      suggestion={training.suggestion}
      mic={training.mic}
      registerFrameHandler={training.registerFrameHandler}
      onPlayReference={training.replay}
      onAid={training.aid}
      onCompare={training.compare}
      onListen={training.listenInstead}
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
      intro={training.intro}
      set={position}
      unscored={unscored}
      onCompare={training.comparePair}
      onRetry={training.retry}
      onNext={() => training.next()}
      onHome={training.home}
      onAcceptSuggestion={training.acceptSuggestion}
      onDismissSuggestion={training.dismissSuggestion}
    />
  );
}
