import { vi } from 'vitest';

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn<(value: number, time: number) => void>();
  exponentialRampToValueAtTime = vi.fn<(value: number, time: number) => void>();
  setTargetAtTime = vi.fn<(value: number, time: number, timeConstant: number) => void>();
  cancelScheduledValues = vi.fn<(time: number) => void>();
}

class FakeNode {
  connect = vi.fn<(destination: FakeNode) => void>();
  disconnect = vi.fn();
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeSource extends FakeNode {
  onended: (() => void) | null = null;
  start = vi.fn<(time: number) => void>();
  stop = vi.fn<(time: number) => void>();
}

class FakeOscillator extends FakeSource {
  type: OscillatorType = 'sine';
  frequency = new FakeParam();
  detune = new FakeParam();
}

class FakeBufferSource extends FakeSource {
  buffer: ReturnType<FakeAudioContext['createBuffer']> | null = null;
}

/** The Web Audio boundary for helper, engine and useMicPitch tests. */
export class FakeAudioContext extends EventTarget {
  static instances: FakeAudioContext[] = [];

  state: AudioContextState = 'running';
  readonly sampleRate = 48000;
  currentTime = 0;
  outputLatency = 0;
  destination = new FakeNode();
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  bufferSources: FakeBufferSource[] = [];

  constructor() {
    super();
    FakeAudioContext.instances.push(this);
  }

  asContext(): AudioContext {
    return this as unknown as AudioContext;
  }

  setState(state: FakeAudioContext['state']): void {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }

  advance(seconds: number): void {
    this.currentTime += seconds;
  }

  resume = vi.fn(async () => this.setState('running'));
  suspend = vi.fn(async () => this.setState('suspended'));
  close = vi.fn(async () => this.setState('closed'));

  holdResume(): void {
    this.resume.mockImplementationOnce(() => new Promise(() => undefined));
  }

  rejectResume(): void {
    this.resume.mockRejectedValueOnce(new Error('AudioContext.resume rejected'));
  }

  createGain(): FakeGain {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }

  createOscillator(): FakeOscillator {
    const node = new FakeOscillator();
    this.oscillators.push(node);
    return node;
  }

  createBufferSource(): FakeBufferSource {
    const node = new FakeBufferSource();
    this.bufferSources.push(node);
    return node;
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { sampleRate, getChannelData: (channel: number) => data[channel] };
  }

  createDynamicsCompressor() {
    return Object.assign(new FakeNode(), {
      threshold: new FakeParam(),
      knee: new FakeParam(),
      ratio: new FakeParam(),
      attack: new FakeParam(),
      release: new FakeParam(),
    });
  }

  createBiquadFilter() {
    return Object.assign(new FakeNode(), { type: 'lowpass', frequency: new FakeParam(), Q: new FakeParam() });
  }

  createAnalyser() {
    return Object.assign(new FakeNode(), { fftSize: 0, smoothingTimeConstant: 0, getFloatTimeDomainData: vi.fn() });
  }

  createMediaStreamSource(): FakeNode {
    return new FakeNode();
  }
}
