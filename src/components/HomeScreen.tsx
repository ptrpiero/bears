import { useState, type ReactNode } from 'react';
import { deferredView } from '../app/deferredViews';
import { useI18n } from '../i18n';
import type { Settings } from '../logic/settings';
import HomePager from './HomePager';
import { DegreeIcon, PianoIcon, TunerIcon, WaveIcon } from './icons';
import type { PianoReplay } from './Piano';

const Piano = deferredView(() => import('./Piano'));
const Tuner = deferredView(() => import('./Tuner'));

interface Props {
  initialPage: number;
  onPageChange: (page: number) => void;
  training: ReactNode;
  degrees: ReactNode;
  pianoReplay: PianoReplay | null;
  settings: Settings;
  viewsReady: boolean;
}

/** The four home panels. App supplies both exercise entries and chooses the starting page. */
export default function HomeScreen({ initialPage, onPageChange, training, degrees, pianoReplay, settings, viewsReady }: Props) {
  const { t } = useI18n();
  const [visited, setVisited] = useState(() => new Set([initialPage]));
  function changePage(page: number): void {
    setVisited(previous => previous.has(page) ? previous : new Set(previous).add(page));
    onPageChange(page);
  }
  const show = (page: number, active: boolean) => active || viewsReady || visited.has(page);
  return (
    <HomePager initialPage={initialPage} onPageChange={changePage} pages={[
      { label: t('pager.train'), icon: <WaveIcon />, render: () => training },
      { label: t('pager.degrees'), icon: <DegreeIcon />, render: active => show(1, active) ? degrees : null },
      { label: t('pager.piano'), icon: <PianoIcon />, render: active => show(2, active) ? <Piano settings={settings} active={active} replay={pianoReplay} /> : null },
      { label: t('pager.tuner'), icon: <TunerIcon />, render: active => show(3, active) ? <Tuner volume={settings.volume} active={active} /> : null },
    ]} />
  );
}
