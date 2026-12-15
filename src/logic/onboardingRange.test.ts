import { describe, expect, it } from 'vitest';
import { checkMeasuredRange } from './onboardingRange';

describe('measured range validation', () => {
  it('does not silently invert or accept a narrow measurement', () => {
    expect(checkMeasuredRange(60, 59, null)).toMatchObject({ message: 'onboarding.rangeInverted' });
    expect(checkMeasuredRange(60, 62, null)).toMatchObject({ message: 'onboarding.rangeNarrow' });
    expect(checkMeasuredRange(60, 67, null)).toEqual({ range: { low: 60, high: 67 } });
  });

  it('confirms a wide range or accepts the narrower octave correction', () => {
    expect(checkMeasuredRange(45, 76, null)).toEqual({ message: 'onboarding.rangeWide', confirm: 76 });
    expect(checkMeasuredRange(45, 64, 76)).toEqual({ range: { low: 45, high: 64 } });
    expect(checkMeasuredRange(45, 77.4, 76)).toEqual({ range: { low: 45, high: 77 } });
    expect(checkMeasuredRange(38, 81, 69)).toMatchObject({ message: 'onboarding.rangeWide' });
  });
});
