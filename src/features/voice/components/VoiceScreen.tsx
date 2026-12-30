import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { dayKey } from '../../../shared/logic/days';
import type { VoiceMic } from '../app/useVoiceScreen';
import type { VoiceStore } from '../app/useVoiceStore';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS, HOLD_GOALS, LEAP_LEVELS, practisedOn, type Growth, type VoiceData, type VoicePart } from '../logic/data';
import { afterRun, changeGrowth } from '../logic/growth';
import { LEAPS } from '../logic/leaps';
import { climbable, type LevelPatterns } from '../logic/levels';
import { doneOn } from '../logic/today';
import ArpeggioExercise from './ArpeggioExercise';
import HoldExercise from './HoldExercise';
import LeapsExercise from './LeapsExercise';
import ScaleExercise from './ScaleExercise';
import WarmUp from './WarmUp';

/** The screens that take the place of the Voice home, the warm-up and one per tile: App knows only this one. */
export default function VoiceScreen({ screen, mic, settings, range, store, dayStreak, onPractised, onOpen, onHome }: {
  screen: VoicePart;
  /** Already asked in the tap that opened the warm-up. */
  mic: VoiceMic;
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The day counts for the shared streak. */
  onPractised: (date: Date) => void;
  /** On to another screen. */
  onOpen: (screen: VoicePart) => void;
  onHome: () => void;
}) {
  /**
   * The ending of the screen was reached: it is done for today. The day counts for the streak only when the voice was heard;
   * `also` is what else the exercise then remembers of it.
   */
  function ended(heard: boolean, also: (data: VoiceData, day: string) => VoiceData = (data) => data): void {
    const now = new Date();
    const day = dayKey(now);
    store.update((data) => {
      const done = doneOn(data, screen, day);
      return heard ? also(practisedOn(done, day), day) : done;
    });
    if (heard) onPractised(now);
  }
  /** A run of an exercise with levels, for its growth: only the levels that suit the range are climbed. */
  const levelRun = <L extends string>(ladder: readonly L[], patterns: LevelPatterns<L>, landed: readonly boolean[], day: string) => (growth: Growth<L>) =>
    afterRun(growth, climbable(ladder, patterns, range, growth.current), landed, day);
  const screens: Record<VoicePart, () => React.ReactNode> = {
    warmUp: () => <WarmUp mic={mic} settings={settings} range={range} dayStreak={dayStreak} onEnding={ended} onHold={() => onOpen('hold')} onHome={onHome} />,
    hold: () => (
      <HoldExercise mic={mic} settings={settings} range={range} store={store} dayStreak={dayStreak} onHome={onHome}
        onEnding={(heard, landed) => ended(heard, (data, day) => changeGrowth('hold', (hold) => afterRun(hold, HOLD_GOALS, landed, day))(data))} />
    ),
    scale: () => <ScaleExercise mic={mic} settings={settings} range={range} dayStreak={dayStreak} onHome={onHome} onEnding={(heard) => ended(heard)} />,
    arpeggio: () => (
      <ArpeggioExercise mic={mic} settings={settings} range={range} store={store} dayStreak={dayStreak} onHome={onHome}
        onEnding={(heard, landed) => ended(heard, (data, day) => changeGrowth('arpeggio', levelRun(ARPEGGIO_LEVELS, ARPEGGIOS, landed, day))(data))} />
    ),
    leaps: () => (
      <LeapsExercise mic={mic} settings={settings} range={range} store={store} dayStreak={dayStreak} onHome={onHome}
        onEnding={(heard, landed) => ended(heard, (data, day) => changeGrowth('leaps', levelRun(LEAP_LEVELS, LEAPS, landed, day))(data))} />
    ),
  };
  return screens[screen]();
}
