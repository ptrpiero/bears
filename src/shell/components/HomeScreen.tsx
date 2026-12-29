import { useState, type ReactNode } from 'react';
import { deferredView } from '../../shared/app/deferredViews';
import { useI18n } from '../../core/i18n';
import type { Settings } from '../../core/settings/logic/settings';
import HomePager from './HomePager';
import HelpToggle from '../../core/ui/components/HelpToggle';
import Segmented from '../../core/ui/components/Segmented';
import { PianoIcon, TunerIcon, VoiceIcon, WaveIcon } from '../../core/ui/components/icons';
import type { PianoReplay } from '../../features/piano';

const Piano = deferredView(() => import('../../features/piano/components/Piano'));
const Tuner = deferredView(() => import('../../features/tuner/components/Tuner'));

/** The pages with rules of their own in App, by their place in the pager. */
export const TRAINING_PAGE = 0;
export const VOICE_PAGE = 1;

interface Props {
  page: number;
  onDomainChange: (domain: Settings['trainingDomain']) => void;
  onPageChange: (page: number) => void;
  /** What the chosen exercise asks, behind the "?" next to the switch. */
  help: string;
  training: ReactNode;
  degrees: ReactNode;
  voice: ReactNode;
  pianoReplay: PianoReplay | null;
  settings: Settings;
  viewsReady: boolean;
}

export default function HomeScreen({ page, onDomainChange, onPageChange, help, training, degrees, voice, pianoReplay, settings, viewsReady }: Props) {
  const { t } = useI18n();
  const [visited, setVisited] = useState(() => new Set([page]));
  function changePage(page: number): void {
    setVisited(previous => previous.has(page) ? previous : new Set(previous).add(page));
    onPageChange(page);
  }
  const show = (page: number, active: boolean) => active || viewsReady || visited.has(page);
  return (
    <HomePager page={page} onPageChange={changePage} pages={[
      {
        label: t('pager.train'),
        icon: <WaveIcon />,
        render: () => (
          // Phones: switch, Start in the free space, then the setup. Short landscape and large screens: Start fills the
          // first column, the rest the second (the Start screens place their own parts on this grid).
          <div className="flex flex-1 flex-col items-center gap-3 pt-2 short-landscape:grid short-landscape:grid-cols-[auto_minmax(0,26rem)] short-landscape:content-center short-landscape:justify-center short-landscape:gap-x-9 short-landscape:gap-y-2 short-landscape:[@media(height<23.5rem)]:gap-y-1 short-landscape:pt-0 short-landscape:max-[40rem]:gap-x-5 lg:grid lg:grid-cols-[5fr_6fr] lg:content-center lg:gap-x-10 lg:gap-y-5 lg:pt-0">
            <div className="flex w-full max-w-83.5 items-center justify-center gap-1 short-landscape:col-start-2 short-landscape:self-end short-landscape:justify-start lg:col-start-2 lg:max-w-91.5 lg:justify-start lg:self-end">
              <Segmented
                name="training-domain"
                label={t('pager.train')}
                className="min-w-0 flex-1 lg:[&>label]:min-h-12"
                options={[
                  { id: 'degrees', label: t('pager.degrees') },
                  { id: 'intervals', label: t('pager.intervals') },
                ]}
                value={settings.trainingDomain}
                onChange={onDomainChange}
              />
              <HelpToggle text={help} />
            </div>
            {settings.trainingDomain === 'degrees' ? degrees : training}
          </div>
        ),
      },
      { label: t('pager.voice'), icon: <VoiceIcon />, render: active => show(VOICE_PAGE, active) ? voice : null },
      { label: t('pager.tuner'), icon: <TunerIcon />, render: active => show(2, active) ? <Tuner volume={settings.volume} active={active} /> : null },
      { label: t('pager.piano'), icon: <PianoIcon />, render: active => show(3, active) ? <Piano settings={settings} active={active} replay={pianoReplay} /> : null },
    ]} />
  );
}
