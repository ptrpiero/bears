import type { ReactNode, RefObject } from 'react';

export default function OnboardingPanel({
  title,
  titleRef,
  children,
}: {
  title: ReactNode;
  titleRef: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-8 text-center short-landscape:gap-3 short-landscape:pb-1">
      <h2
        id="onboarding-title"
        ref={titleRef}
        tabIndex={-1}
        className="font-display text-3xl leading-tight font-bold text-balance short-landscape:text-2xl focus:outline-none">
        {title}
      </h2>
      {children}
    </div>
  );
}
