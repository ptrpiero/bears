import { useState, type ReactNode } from 'react';
import { deferredView } from '../../shared/app/deferredViews';
import { useI18n } from '../../core/i18n';
import type { Settings } from '../../core/settings/logic/settings';
import HomePager from './HomePager';
import Segmented from '../../core/ui/components/Segmented';
import { PianoIcon, TunerIcon, WaveIcon } from '../../core/ui/components/icons';
import type { PianoReplay } from '../../features/piano';

const Piano = deferredView(() => import('../../features/piano/components/Piano'));
const Tuner = deferredView(() => import('../../features/tuner/components/Tuner'));

interface Props {
  page: number;
  onDomainChange: (domain: Settings['trainingDomain']) => void;
  onPageChange: (page: number) => void;
  training: ReactNode;
  degrees: ReactNode;
  pianoReplay: PianoReplay | null;
  settings: Settings;
  viewsReady: boolean;
}

export default function HomeScreen({ page, onDomainChange, onPageChange, training, degrees, pianoReplay, settings, viewsReady }: Props) {
  const { t } = useI18n();
  const [visited, setVisited] = useState(() => new Set([page]));
  function changePage(page: number): void {
    setVisited(previous => previous.has(page) ? previous : new Set(previous).add(page));
    onPageChange(page);
  }
  const show = (page: number, active: boolean) => active || viewsReady || visited.has(page);
  return (
    <HomePager page={page} onPageChange={changePage} pages={[
      { label: t('pager.tuner'), icon: <TunerIcon />, render: active => show(0, active) ? <Tuner volume={settings.volume} active={active} /> : null },
      {
        label: t('pager.train'),
        icon: <WaveIcon />,
        render: () => (
          // One setup column: the domain, the mode and what they ask, then Start. Sideways, three columns: the switches,
          // the choices, Start (the sections of `training` and `degrees` dissolve into this grid).
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center-safe gap-3 py-4 short-portrait:gap-2 short-portrait:py-2 short-landscape:grid short-landscape:max-w-3xl short-landscape:grid-cols-[minmax(10rem,1fr)_minmax(0,1.3fr)_auto] short-landscape:content-center-safe short-landscape:gap-x-5 short-landscape:gap-y-2 short-landscape:py-1">
            <div className="w-full short-landscape:col-start-1 short-landscape:row-start-1 short-landscape:self-end">
              <Segmented
                name="training-domain"
                label={t('pager.train')}
                options={[
                  { id: 'intervals', label: t('pager.intervals') },
                  { id: 'degrees', label: t('pager.degrees') },
                ]}
                value={settings.trainingDomain}
                onChange={onDomainChange}
              />
            </div>
            {settings.trainingDomain === 'degrees' ? degrees : training}
          </div>
        ),
      },
      { label: t('pager.piano'), icon: <PianoIcon />, render: active => show(2, active) ? <Piano settings={settings} active={active} replay={pianoReplay} /> : null },
    ]} />
  );
}
