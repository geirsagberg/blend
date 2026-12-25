// Synthesises the soundtrack from the same flight data that moves the camera. Returns a stereo WAV.
import { ANCHORS, DURATION, TIMES, TRACK, VIADUCT, flight, strideAt } from "./flight";

const RATE = 48000;
const LENGTH = DURATION * RATE;
const { vault, leap, land } = TIMES;
const [first, second] = ANCHORS;

type Track = [Float32Array, Float32Array];
const track = (): Track => [new Float32Array(LENGTH), new Float32Array(LENGTH)];

let seed = 1;
const white = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return seed / 2147483648;
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number, a: number, b: number) => {
  const s = clamp((t - a) / (b - a));
  return s * s * (3 - 2 * s);
};

/** State-variable filter. */
function filter() {
  let low = 0;
  let band = 0;
  return (x: number, hz: number, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(hz, RATE * 0.45)) / RATE);
    const k = 1 / q;
    const v1 = (band + g * (x - low)) / (1 + g * (g + k));
    const v2 = low + g * v1;
    band = 2 * v1 - band;
    low = 2 * v2 - low;
    return { low: v2, band: v1 * k, high: x - k * v1 - v2 };
  };
}

/** Adds a short sound at a time. `voice` receives seconds since its start. */
function hit(out: Track, at: number, length: number, gain: number, pan: number, voice: (s: number) => number) {
  const start = Math.round(at * RATE);
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
  for (let i = 0; i < length * RATE; i++) {
    const n = start + i;
    if (n < 0 || n >= LENGTH) continue;
    const s = i / RATE;
    const x = voice(s) * gain * Math.min(1, (length - s) * 60);
    out[0][n] += x * l;
    out[1][n] += x * r;
  }
}

const tau = Math.PI * 2;

function drum(out: Track, at: number, hz: number, gain: number, pan = 0, decay = 4.5) {
  const skin = filter();
  let phase = 0;
  hit(out, at, 1.6, gain, pan, (s) => {
    phase += (tau * hz * (1 + 0.9 * Math.exp(-s * 34))) / RATE;
    const body = Math.sin(phase) * Math.exp(-s * decay) + 0.35 * Math.sin(phase * 1.59) * Math.exp(-s * decay * 2.2);
    return Math.tanh(1.6 * body) + skin(white(), 1400, 0.8).band * Math.exp(-s * 55) * 0.8;
  });
}

/** A plucked string (Karplus-Strong) with a slight bend into the note. */
function pluck(out: Track, at: number, hz: number, gain: number, pan = 0, ring = 0.9965) {
  const size = Math.round(RATE / hz);
  const line = Float32Array.from({ length: size }, white);
  for (let k = 0; k < 2; k++) for (let i = 1; i < size; i++) line[i] = (line[i] + line[i - 1]) / 2;
  const soften = filter();
  let i = 0;
  hit(out, at, 2.4, gain * 2.4, pan, (s) => {
    const next = (i + 1) % size;
    const x = line[i];
    line[i] = (x + line[next]) * 0.5 * ring;
    i = next;
    return soften(x, 1900, 0.6).low * Math.min(1, s * 220);
  });
}

function clang(out: Track, at: number, hz: number, gain: number, pan: number, decay: number) {
  const partials = [1, 2.76, 5.4, 8.93, 1.51, 3.9];
  hit(out, at, 1.8, gain, pan, (s) => partials.reduce((sum, p, i) => sum + (Math.sin(tau * hz * p * s + i) * Math.exp(-s * decay * (1 + i * 0.55))) / (1 + i * 0.6), 0) + white() * Math.exp(-s * 160) * 0.9);
}

function whoosh(out: Track, at: number, length: number, from: number, to: number, gain: number, pan = 0) {
  const f = filter();
  hit(out, at, length, gain, pan, (s) => f(white(), from * (to / from) ** (s / length), 1.6).band * Math.sin((Math.PI * s) / length) ** 1.6);
}

/** Wind, train and market levels follow Pim's speed and distance. */
function ambience(out: Track) {
  const channels = [0, 1].map(() => ({ gust: filter(), hiss: filter(), rumble: filter(), rail: filter(), crowd: filter(), crowd2: filter(), over: filter() }));
  let clack = 0;
  for (let n = 0; n < LENGTH; n++) {
    const t = n / RATE;
    const block = n % 240 === 0;
    if (block) state = levels(t);
    const { speed, train, market, crossing } = state;
    const rush = clamp((speed - 9) / 18) ** 1.5;
    const flutter = 1 + 0.3 * Math.sin(t * 17) * Math.sin(t * 5.3);
    // Rail joints pass under the train at a steady gallop.
    const beat = (t * TRACK.speed) / 9;
    clack = Math.exp(-(beat % 1) * 26) + 0.7 * Math.exp(-((beat + 0.82) % 1) * 26);
    channels.forEach((c, side) => {
      const x = white();
      const wind = c.gust(x, 170 + 520 * rush * flutter, 0.7).low * (0.05 + 0.5 * rush) * flutter + c.hiss(x, 3200, 0.6).band * 0.05 * rush;
      const roll = c.rumble(white(), 130, 1.1).low * 1.5 + c.rail(white(), 1500, 2.2).band * clack * 1.7;
      const babble = 0.55 + 0.45 * Math.sin(t * 23 + side * 2 + 3 * Math.sin(t * 7.1)) * Math.sin(t * 13.7 + side);
      const crowd = c.crowd(white(), 520, 2.4).band * babble + c.crowd2(white(), 1150, 3.2).band * (1 - babble) * 0.7;
      const above = c.over(white(), 190, 1.2).low * 1.6;
      const lean = side ? 1 + state.side : 1 - state.side;
      out[side][n] += wind + roll * train * lean + crowd * market * 1.5 + above * crossing;
    });
  }
}

let state = levels(0);
function levels(t: number) {
  const { position: p, velocity } = flight(t);
  const near = (gap: number, reach: number) => 1 / (1 + (gap / reach) ** 2);
  const onTrain = ease(t, land - 0.05, land + 0.05);
  return {
    speed: velocity.length() * (1 - 0.45 * onTrain),
    // The train sits to Pim's right until Pim is standing on it.
    side: 0.75 * clamp((TRACK.x - p.x) / 8),
    train: 0.5 * near(Math.hypot(p.x - TRACK.x, p.y - TRACK.rail), 7) * ease(t, 0.6, 2.4) + 0.12 * onTrain,
    market: near(Math.hypot(p.y + 13, Math.max(0, Math.abs(-p.z - 58) - 20)), 6),
    crossing: 0.42 * near(Math.hypot(p.z + VIADUCT.d, p.y - VIADUCT.rail), 13) * ease(t, 1.9, 2.5) * (1 - ease(t, 5, 6)),
  };
}

function action(out: Track) {
  // Shoes meet concrete once per half stride.
  for (let k = 0; ; k++) {
    const t = (k * Math.PI) / strideAt(1);
    if (t > leap) break;
    if (t > vault + 0.02 && t < vault + 0.38) continue;
    const grit = filter();
    const heel = filter();
    hit(out, t + 0.01, 0.16, 0.5, k % 2 ? 0.2 : -0.2, (s) => heel(white(), 170, 1.4).low * Math.exp(-s * 42) * 2.4 + grit(white(), 2600, 0.8).band * Math.exp(-s * 60) * 0.5);
  }
  const palm = filter();
  hit(out, vault + 0.06, 0.2, 0.8, -0.35, (s) => palm(white(), 700, 1).low * Math.exp(-s * 48) * 1.8);
  whoosh(out, vault, 0.5, 500, 1500, 0.35);
  whoosh(out, leap - 0.05, 0.8, 260, 1300, 0.55);

  for (const [i, shot] of [first, second].entries()) {
    const pan = i ? 0.15 : 0.05;
    // Pom spits the hook: a pop, a falling zip and a whirring reel.
    const pop = filter();
    hit(out, shot.fire, 0.12, 1.5, 0.3, (s) => pop(white(), 420 + 500 * Math.exp(-s * 60), 1.3).low * Math.exp(-s * 38));
    // The ratchet ticks slow down as the line runs out.
    const line = filter();
    const pawl = filter();
    hit(out, shot.fire + 0.01, shot.hit - shot.fire, 0.75, pan, (s) => line(white(), 2600, 0.8).band * 0.35 + pawl(white(), 3400, 2.5).band * Math.exp(-((s * (74 - s * 90)) % 1) * 7));
    // Steel bites steel: a dull thud, a short ring and a rattle.
    const bite = filter();
    hit(out, shot.hit, 0.3, 0.95, pan, (s) => bite(white(), 620, 1.6).low * Math.exp(-s * 34) + Math.sin(tau * 118 * s) * Math.exp(-s * 24) * 0.5);
    clang(out, shot.hit, i ? 331 : 284, 0.075, pan, 17);
    for (const lag of [0.055, 0.1, 0.165]) clang(out, shot.hit + lag, 610 + lag * 900, 0.022, pan, 40);
    whoosh(out, shot.hit + 0.1, 0.9, 300, 900, 0.26, 0.1);
    // The line hums under load, higher at the bottom of the swing.
    let phase = 0;
    const taut = shot.hit + 0.25;
    const span = shot.release - taut;
    hit(out, taut, span, 0.05, 0.2, (s) => {
      const load = Math.sin((Math.PI * s) / span);
      phase += (tau * (92 + 46 * load)) / RATE;
      return (Math.sin(phase) + 0.5 * Math.sin(phase * 2.01) + 0.3 * Math.sin(phase * 3.02)) * load;
    });
    whoosh(out, (shot.hit + shot.release) / 2 - 0.35, 1.0, 200, 700, 0.3, -0.1);
    hit(out, shot.release, 0.35, 0.22, 0.25, (s) => Math.sin(tau * (240 * s + 260 * s * s)) * Math.exp(-s * 13));
    whoosh(out, shot.release - 0.05, 0.7, 400, 1300, 0.28);
  }

  whoosh(out, land - 0.55, 0.6, 300, 1500, 0.5);
  drum(out, land, 44, 0.8, 0, 6);
  clang(out, land, 128, 0.2, 0, 9);
}

/** Taiko and plucked strings. Footfalls set the pulse, and the leaps leave it hanging. */
function music(out: Track) {
  const step = 1 / 3.5;
  const D = 146.83;
  const scale = [1, 9 / 8, 6 / 5, 3 / 2, 8 / 5, 2, 9 / 4, 12 / 5, 3];
  const note = (at: number, degree: number, gain: number, pan = 0) => pluck(out, at, D * scale[degree], gain, pan);

  for (let k = 0; k * step < leap - 0.1; k++) drum(out, k * step, k % 4 === 0 ? 62 : 98, k % 4 === 0 ? 0.42 : 0.17, k % 2 ? 0.3 : -0.3, 8);
  [0, 3, 5].forEach((d, i) => note(step * (1 + i * 1.5), d, 0.12, -0.2 + i * 0.2));
  note(leap, 8, 0.26, 0.1);

  // Each swing opens with a deep hit and rolls forward until Pim lets go.
  [first, second].forEach((shot, i) => {
    drum(out, shot.hit, 50, 0.48, 0, 3.4);
    const start = shot.hit + step * 2;
    const pattern = [1, 0, 0.45, 0.6, 0.9, 0.4, 0.6, 0.45];
    for (let k = 0; start + k * step < shot.release - 0.05; k++) {
      const force = pattern[k % 8];
      if (force) drum(out, start + k * step, force > 0.8 ? 58 : 92, force * 0.48, k % 2 ? 0.35 : -0.35, 7);
      note(start + k * step, [[5, 7, 8, 7, 6, 5], [8, 7, 5, 6, 7, 8]][i][k % 6], 0.15, 0.3 - (k % 3) * 0.3);
      note(start + (k + 0.5) * step, [3, 5, 3, 4][k % 4], 0.07, -0.3);
    }
    note(shot.release, 8, 0.24, 0);
  });
  for (let k = 0; k < 6; k++) drum(out, land - 0.62 + k * 0.1, 105 + k * 5, 0.07 + k * 0.03, 0.2, 14);
  // The roof takes the hit alone; one quiet phrase answers Pom's wink.
  [0, 3, 5].forEach((d, i) => note(land + 0.42 + i * 0.13, d, 0.11, -0.3 + i * 0.3));
  note(9.68, 8, 0.13, 0.25);
  // A low drone holds the piece together.
  for (const [ratio, gain, pan] of [[0.5, 0.05, 0], [0.7505, 0.028, -0.5], [1.002, 0.018, 0.5]]) {
    hit(out, 0, DURATION, gain, pan, (s) => (Math.sin(tau * D * ratio * s) + 0.4 * Math.sin(tau * D * ratio * 2.003 * s)) * (0.6 + 0.4 * Math.sin(s * 0.9)) * ease(s, 0, 0.6));
  }
}

/** A short, bright canyon echo. */
function echo(input: Track, wet: number): Track {
  const out = track();
  const taps = [[0.031, 0.5], [0.053, 0.42], [0.089, 0.36], [0.137, 0.3], [0.211, 0.24], [0.327, 0.17], [0.463, 0.11]];
  for (const side of [0, 1])
    for (const [delay, gain] of taps) {
      const lag = Math.round((delay + side * 0.0063) * RATE);
      const from = input[delay > 0.1 ? 1 - side : side];
      for (let n = lag; n < LENGTH; n++) out[side][n] += from[n - lag] * gain * wet;
    }
  for (const side of [0, 1]) for (let n = 0; n < LENGTH; n++) out[side][n] += input[side][n];
  return out;
}

export function soundtrack() {
  const [air, moves, score] = [track(), track(), track()];
  ambience(air);
  action(moves);
  music(score);
  const [wetMoves, wetScore] = [echo(moves, 0.45), echo(score, 0.35)];
  const wav = new DataView(new ArrayBuffer(44 + LENGTH * 4));
  const text = (at: number, s: string) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); wav.setUint32(4, 36 + LENGTH * 4, true); text(8, "WAVEfmt ");
  wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
  wav.setUint32(24, RATE, true); wav.setUint32(28, RATE * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true);
  text(36, "data"); wav.setUint32(40, LENGTH * 4, true);
  for (let n = 0; n < LENGTH; n++) {
    const t = n / RATE;
    const fade = ease(t, 0, 0.02) * (1 - ease(t, DURATION - 0.3, DURATION));
    for (const side of [0, 1]) {
      const x = air[side][n] * 1.0 + wetMoves[side][n] * 0.8 + wetScore[side][n] * 0.85;
      wav.setInt16(44 + (n * 2 + side) * 2, Math.tanh(x * 1.35) * 0.89 * fade * 32767, true);
    }
  }
  return new Uint8Array(wav.buffer);
}
