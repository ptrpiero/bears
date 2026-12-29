import type { ReactNode, RefObject } from 'react';

export default function OnboardingPanel({
  title,
  titleRef,
  describedBy,
  children,
}: {
  title: ReactNode;
  titleRef: RefObject<HTMLHeadingElement | null>;
  /** The element that says which step this is: read with the title, which takes the focus. */
  describedBy?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-8 text-center short-portrait:gap-3.5 short-portrait:pb-2 lg:gap-7 lg:pt-2 short-landscape:gap-2 short-landscape:pb-1">
      <h2
        id="onboarding-title"
        ref={titleRef}
        tabIndex={-1}
        aria-describedby={describedBy}
        className="text-3xl leading-tight font-extrabold tracking-tight text-balance short-portrait:text-2xl lg:text-4xl short-landscape:text-2xl short-landscape:[@media(height<21rem)]:text-xl focus:outline-none">
        {title}
      </h2>
      {children}
    </div>
  );
}
