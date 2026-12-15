import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { Settings } from '../logic/settings';
import HomePager from './HomePager';
import { DegreeIcon, PianoIcon, TunerIcon, WaveIcon } from './icons';
import Piano, { type PianoReplay } from './Piano';
import Tuner from './Tuner';

interface Props {
  initialPage: number;
  onPageChange: (page: number) => void;
  training: ReactNode;
  degrees: ReactNode;
  pianoReplay: PianoReplay | null;
  settings: Settings;
}

/** The four home panels. App supplies both exercise entries and chooses the starting page. */
export default function HomeScreen({ initialPage, onPageChange, training, degrees, pianoReplay, settings }: Props) {
  const { t } = useI18n();
  return (
    <HomePager initialPage={initialPage} onPageChange={onPageChange} pages={[
      { label: t('pager.train'), icon: <WaveIcon />, render: () => training },
      { label: t('pager.degrees'), icon: <DegreeIcon />, render: () => degrees },
      { label: t('pager.piano'), icon: <PianoIcon />, render: active => <Piano settings={settings} active={active} replay={pianoReplay} /> },
      { label: t('pager.tuner'), icon: <TunerIcon />, render: active => <Tuner volume={settings.volume} active={active} /> },
    ]} />
  );
}
