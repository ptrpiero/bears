import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { dayKey } from '../../../shared/logic/days';
import type { VoiceScreenId } from '../app/useVoiceScreen';
import type { VoiceStore } from '../app/useVoiceStore';
import { ARPEGGIO_LEVELS, HOLD_GOALS, practisedOn, type VoiceData } from '../logic/data';
import { afterRun, changeGrowth } from '../logic/growth';
import ArpeggioExercise from './ArpeggioExercise';
import HoldExercise from './HoldExercise';
import WarmUp from './WarmUp';

/** The screens that take the place of the Voice home, the warm-up and one per tile: App knows only this one. */
export default function VoiceScreen({ screen, settings, range, store, dayStreak, onPractised, onOpen, onHome }: {
  screen: VoiceScreenId;
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The day counts for the shared streak. */
  onPractised: (date: Date) => void;
  /** On to another screen. */
  onOpen: (screen: VoiceScreenId) => void;
  onHome: () => void;
}) {
  /** `also`: what else the exercise remembers of the day. */
  function practised(also: (data: VoiceData, day: string) => VoiceData = (data) => data): void {
    const now = new Date();
    const day = dayKey(now);
    store.update((data) => also(practisedOn(data, day), day));
    onPractised(now);
  }
  const screens: Record<VoiceScreenId, () => React.ReactNode> = {
    warmUp: () => <WarmUp settings={settings} range={range} dayStreak={dayStreak} onPractised={() => practised()} onHold={() => onOpen('hold')} onHome={onHome} />,
    hold: () => (
      <HoldExercise settings={settings} range={range} store={store} dayStreak={dayStreak} onHome={onHome}
        onPractised={(landed) => practised((data, day) => changeGrowth('hold', (hold) => afterRun(hold, HOLD_GOALS, landed, day))(data))} />
    ),
    arpeggio: () => (
      <ArpeggioExercise settings={settings} range={range} store={store} dayStreak={dayStreak} onHome={onHome}
        onPractised={(landed) => practised((data, day) => changeGrowth('arpeggio', (growth) => afterRun(growth, ARPEGGIO_LEVELS, landed, day))(data))} />
    ),
  };
  return screens[screen]();
}
