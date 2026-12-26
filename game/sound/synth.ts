// The few voices everything is made of: tones, struck glass, bursts of air and steady streams of it.
export type Context = AudioContext | OfflineAudioContext;
type Voice = { at: number; length: number; gain: number; attack?: number; pan?: number; out: AudioNode };

export const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Repeatable noise, so a capture sounds the same every time. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

export class Synth {
  readonly random = dice(5);
  private noise: AudioBuffer;

  constructor(readonly context: Context) {
    this.noise = this.fill(4, () => 1);
  }

  private fill(seconds: number, shape: (t: number) => number) {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(2, seconds * sampleRate, sampleRate);
    for (const channel of [0, 1]) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (this.random() * 2 - 1) * shape(i / sampleRate);
    }
    return buffer;
  }

  /** A room that rings for some seconds, darker with a lower `tone`. */
  room(seconds: number, tone: number, out: AudioNode) {
    const input = this.context.createGain();
    const convolver = this.context.createConvolver();
    convolver.buffer = this.fill(seconds, (t) => Math.min(1, t / 0.012) * Math.exp((-6 * t) / seconds));
    input.connect(this.filter("lowpass", tone, 0.3)).connect(convolver).connect(out);
    return input;
  }

  filter(type: BiquadFilterType, frequency: number, q = 0.7) {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  gain(value: number, ...out: AudioNode[]) {
    const node = this.context.createGain();
    node.gain.value = value;
    out.forEach((o) => node.connect(o));
    return node;
  }

  private shape({ at, length, gain, attack = 0.003, pan = 0, out }: Voice) {
    const level = this.context.createGain();
    // A gain starts at 1, and the first sample can fall just before `at`.
    level.gain.value = 0;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(gain, at + attack);
    level.gain.exponentialRampToValueAtTime(gain * 0.001, at + Math.max(length, attack + 0.01));
    const side = this.context.createStereoPanner();
    side.pan.value = Math.max(-1, Math.min(1, pan));
    level.connect(side).connect(out);
    return level;
  }

  tone(voice: Voice & { from: number; to?: number; bend?: number; type?: OscillatorType }) {
    const { at, length, from, to = from, bend = length, type = "sine" } = voice;
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    if (to !== from) source.frequency.exponentialRampToValueAtTime(to, at + bend);
    source.connect(this.shape(voice));
    source.start(at);
    source.stop(at + length + 0.05);
  }

  /** Struck glass or metal: `ratio` sets how far from a plain note it rings, `edge` how hard it is hit. */
  strike(voice: Voice & { note: number; ratio: number; edge: number }) {
    const { at, length, note, ratio, edge } = voice;
    const frequency = pitch(note);
    const carrier = this.context.createOscillator();
    const modulator = this.context.createOscillator();
    const depth = this.context.createGain();
    carrier.frequency.value = frequency;
    modulator.frequency.value = frequency * ratio;
    depth.gain.setValueAtTime(frequency * edge, at);
    depth.gain.exponentialRampToValueAtTime(frequency * 0.01, at + length * 0.35);
    modulator.connect(depth).connect(carrier.frequency);
    carrier.connect(this.shape(voice));
    for (const source of [carrier, modulator]) {
      source.start(at);
      source.stop(at + length + 0.05);
    }
  }

  burst(voice: Voice & { type: BiquadFilterType; from: number; to?: number; q?: number }) {
    const { at, length, type, from, to = from, q } = voice;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.filter(type, from, q);
    filter.frequency.setValueAtTime(from, at);
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(this.shape(voice));
    source.start(at, this.random() * 3);
    source.stop(at + length + 0.05);
  }

  /** Air that never stops. Its level and colour are moved from outside. */
  stream(type: BiquadFilterType, frequency: number, q: number, out: AudioNode) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.filter(type, frequency, q);
    const level = this.gain(0);
    const side = this.context.createStereoPanner();
    source.connect(filter).connect(level).connect(side).connect(out);
    source.start(0, this.random() * 3);
    return { level: level.gain, frequency: filter.frequency, pan: side.pan };
  }

  /** A held note, moved from outside. */
  hold(type: OscillatorType, detune: number, out: AudioNode) {
    const source = this.context.createOscillator();
    source.type = type;
    source.detune.value = detune;
    const level = this.gain(0, out);
    source.connect(level);
    source.start(0);
    return { level: level.gain, frequency: source.frequency };
  }
}

/** Sixteen-bit stereo, from a moment in the recording to its end. */
export function wav(buffer: AudioBuffer, from: number) {
  const first = Math.floor(from * buffer.sampleRate);
  const count = buffer.length - first;
  const bytes = new DataView(new ArrayBuffer(44 + count * 4));
  const text = (at: number, value: string) => [...value].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  bytes.setUint32(4, 36 + count * 4, true);
  text(8, "WAVEfmt ");
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, 2, true);
  bytes.setUint32(24, buffer.sampleRate, true);
  bytes.setUint32(28, buffer.sampleRate * 4, true);
  bytes.setUint16(32, 4, true);
  bytes.setUint16(34, 16, true);
  text(36, "data");
  bytes.setUint32(40, count * 4, true);
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)];
  for (let i = 0; i < count; i++) for (const side of [0, 1]) bytes.setInt16(44 + (i * 2 + side) * 2, Math.max(-1, Math.min(1, sides[side][first + i])) * 32767, true);
  return new Uint8Array(bytes.buffer);
}
