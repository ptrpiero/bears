import { render } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { en } from '../../../test/i18n';
import SingLiveStatus from './SingLiveStatus';

it('keeps one region through permission, recording, silence and result', () => {
  const guideRef = createRef<HTMLSpanElement>();
  const view = (micStatus: 'idle' | 'requesting' | 'listening' | 'denied', recording = false, noVoice = false, result = '') => (
    <I18nProvider preference="en">
      <SingLiveStatus micStatus={micStatus} recording={recording} noVoice={noVoice} result={result} guideRef={guideRef} />
    </I18nProvider>
  );
  const { container, rerender } = render(view('idle'));
  const region = container.querySelector('[aria-live="polite"]');
  expect(region).toBeEmptyDOMElement();
  rerender(view('requesting', true, true));
  expect(region).toHaveTextContent(en['sing.micRequesting']);
  rerender(view('listening', true));
  expect(region).toHaveTextContent(en['sing.listening']);
  rerender(view('listening', true, true));
  expect(region).toHaveTextContent(en['sing.quiet']);
  rerender(view('listening', false, false, en['sing.inTune']));
  expect(region).toHaveTextContent(en['sing.inTune']);
  rerender(view('denied'));
  expect(region).toBeEmptyDOMElement();
  expect(container.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
  expect(container.querySelector('[aria-live="polite"]')).toBe(region);
});
