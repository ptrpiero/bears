import { useI18n } from '../../../core/i18n';
import type { useIntervalTraining } from '../app/useIntervalTraining';
import type { Settings } from '../../../core/settings/logic/settings';
import { doneIn, SET_SIZE } from '../logic/set';
import Exercise from './Exercise';
import SetRecap from './SetRecap';
import SingExercise from './SingExercise';

/** Routes the same Intervals session to its listening or singing view, or to the recap of a finished set. */
export default function IntervalExercise({ training, settings }: {
  training: ReturnType<typeof useIntervalTraining>;
  settings: Settings;
}) {
  const { t } = useI18n();
  const { round, set } = training;
  if (!round) return null;
  if (set?.recap) {
    return (
      <SetRecap
        set={set.tally}
        unscored={set.pair !== null}
        onPair={training.startSet}
        onAgain={() => training.startSet()}
        onHome={training.home}
      />
    );
  }
  const position = set && t('placement.ear.progress', { n: Math.min(doneIn(set.tally) + (round.answer ? 0 : 1), SET_SIZE), total: SET_SIZE });
  const label = [round.purpose === 'retry' ? null : position, round.purpose === 'scored' ? null : t('exercise.unscored')]
    .filter((part) => part !== null).join(' · ') || undefined;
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
      label={label}
      onCompare={training.comparePair}
      onRetry={training.retry}
      onNext={() => training.next()}
      onHome={training.home}
      onAcceptSuggestion={training.acceptSuggestion}
      onDismissSuggestion={training.dismissSuggestion}
    />
  );
}
