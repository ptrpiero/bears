import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { dayKey } from '../../../shared/logic/days';
import type { VoiceScreenId } from '../app/useVoiceScreen';
import type { VoiceStore } from '../app/useVoiceStore';
import { practisedOn } from '../logic/data';
import { MAJOR } from '../logic/arpeggio';
import ArpeggioExercise from './ArpeggioExercise';
import HoldExercise from './HoldExercise';

/** The screens that take the place of the Voice home, one per tile: App knows only this one. */
export default function VoiceScreen({ screen, settings, range, store, dayStreak, onPractised, onHome }: {
  screen: VoiceScreenId;
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The day counts for the shared streak. */
  onPractised: (date: Date) => void;
  onHome: () => void;
}) {
  function practised(): void {
    const now = new Date();
    store.update((data) => practisedOn(data, dayKey(now)));
    onPractised(now);
  }
  const screens: Record<VoiceScreenId, () => React.ReactNode> = {
    hold: () => <HoldExercise settings={settings} range={range} dayStreak={dayStreak} onPractised={practised} onHome={onHome} />,
    arpeggio: () => <ArpeggioExercise arpeggio={MAJOR} settings={settings} range={range} dayStreak={dayStreak} onPractised={() => practised()} onHome={onHome} />,
  };
  return screens[screen]();
}
