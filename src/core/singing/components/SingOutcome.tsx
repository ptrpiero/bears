import type { ReactNode } from 'react';
import { availablePoints, type RoundProgress } from '../logic/points';
import { Stars } from './SingFeedback';

/**
 * How the last attempt went, the same in every singing exercise: the stars (earned once the round is won, else those
 * still in reach), one line and what was heard. After a miss `task` stays in view, since the round goes on.
 */
export default function SingOutcome({ progress, hit, title, task, children }: {
  progress: RoundProgress;
  hit: boolean;
  title: string;
  task: ReactNode;
  children: ReactNode;
}) {
  const earned = progress.points !== null;
  return (
    <div className="flex flex-col items-center gap-1.5 text-center motion-safe:animate-rise short-landscape:gap-1 lg:gap-3">
      {!earned && <div className="flex items-center gap-1.5 text-base text-muted">{task}</div>}
      <Stars value={availablePoints(progress)} earned={earned} className={`gap-1.5 ${earned ? 'text-[3.5rem] short-portrait:text-5xl' : 'text-4xl'} short-landscape:text-3xl lg:text-7xl`} />
      <p className={`text-[2rem] leading-tight font-extrabold tracking-tight short-portrait:text-2xl short-landscape:text-xl lg:text-4xl ${hit ? 'text-success-text' : ''}`}>{title}</p>
      <div className="text-base leading-snug text-muted short-landscape:text-sm lg:text-lg">{children}</div>
    </div>
  );
}
