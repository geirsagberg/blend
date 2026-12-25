// Pim's movement plays the music. Feet pluck it, catches open it up, and flight sings over it.
import { type Synth, pitch } from "./synth";

/** An eighth note lasts as long as one stride at a sprint, so the feet fall on the beat. */
const EIGHTH = 0.245;
const BAR = 16;
/** One song for the whole city, bright and weightless. Below the steam the same notes stand on another bass, which turns them wistful. */
type Chord = { above: number; below: number; notes: number[] };
const SONG: Chord[] = [
  { above: 38, below: 35, notes: [57, 64, 66, 69, 73] },
  { above: 38, below: 37, notes: [56, 59, 64, 68, 71] },
  { above: 35, below: 31, notes: [57, 62, 64, 66, 69] },
  { above: 31, below: 28, notes: [59, 62, 66, 69, 73] },
];
const mix = (above: number, below: number, depth: number) => above + (below - above) * depth;
/** Between two frequencies, as the ear hears it. */
const glide = (above: number, below: number, depth: number) => above * (below / above) ** depth;
const CLIMB = [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 7, 4, 6, 5, 3];

/** What the music needs to know about the moment: `depth` from 0 in the sun to 1 in the streets, `energy` 0–1, and in flight how high the tune should lie, 0–1. */
export type Moment = { depth: number; energy: number; flying: boolean; swinging: boolean; height: number };

export function createMusic(synth: Synth, dry: AudioNode, wet: AudioNode) {
  const veil = synth.filter("lowpass", 9000, 0.6);
  veil.connect(dry);
  veil.connect(wet);
  /** Dips under every kick, so the drums push the harmony. */
  const breath = synth.gain(1, veil);
  const warm = synth.filter("lowpass", 700, 0.8);
  warm.connect(breath);
  const pads = [0, 1, 2, 3, 4].map(() => [-7, 6].map((detune) => synth.hold("sawtooth", detune, warm)));
  const voiceTone = synth.filter("lowpass", 2400, 0.8);
  voiceTone.connect(veil);
  const voice = [synth.hold("triangle", -4, voiceTone), synth.hold("sawtooth", 5, voiceTone)];

  let next = 0;
  let beat = 0;
  let depth = 0;
  let chord: Chord | null = null;
  let pluck = 0;
  let sung = 0;
  let sungAt = 0;

  const notes = () => (chord ?? SONG[0]).notes;
  const bass = () => (chord ?? SONG[0])[depth > 0.5 ? "below" : "above"];
  const note = (i: number) => notes()[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
  /** Glass bells above and warm keys below play the same tune, and cross over in the steam. */
  const glass = (at: number, n: number, gain: number, pan = 0, length = 0.9) => {
    const [bells, keys] = [Math.cos((depth * Math.PI) / 2), Math.sin((depth * Math.PI) / 2)];
    if (bells > 0.03) synth.strike({ at, note: n + 12, ratio: 2, edge: 0.8, length, gain: gain * 0.8 * bells, pan, out: veil });
    if (keys > 0.03) synth.strike({ at, note: n, ratio: 1, edge: 1.5, length: length * 0.8, gain: gain * 1.25 * keys, pan, out: veil });
  };

  function strum(at: number) {
    pads.forEach((pair, i) => pair.forEach((p) => p.frequency.setTargetAtTime(pitch(notes()[i]), at, 0.03)));
  }

  function play(at: number, { energy, swinging, height }: Moment) {
    const place = beat % BAR;
    if (place === 0) {
      chord = SONG[Math.floor(beat / BAR) % 4];
      strum(at);
    }
    const root = pitch(bass());
    if (energy > 0.3) {
      const accent = [1, 0, 0.55, 0.7, 0, 0.6, 0.85, 0][place % 8];
      if (accent) {
        const gain = accent * 0.2 * Math.min(1, (energy - 0.3) * 3);
        const lift = place === 14 ? 1.5 : 1;
        synth.tone({ at, from: root * lift, length: 0.3, gain, out: dry });
        if (depth < 0.97) synth.tone({ at, from: root * 2 * lift, type: "triangle", length: 0.16, gain: gain * 0.4 * (1 - depth), out: warm });
        if (depth > 0.03) synth.tone({ at, from: root * 2 * lift, type: "square", length: 0.16, gain: gain * 0.12 * depth, out: warm });
      }
    } else if (place === 0) synth.tone({ at, from: root, length: 2.6, attack: 0.3, gain: 0.12, out: dry });

    if (energy > 0.42) {
      const push = Math.min(1, (energy - 0.42) * 3.2);
      if ([0, 6, 8].includes(place) || (place === 14 && energy > 0.8)) {
        synth.tone({ at, from: 150, to: 46, bend: 0.07, length: 0.26, gain: 0.42 * push, out: dry });
        breath.gain.setTargetAtTime(1 - 0.45 * push, at, 0.006);
        breath.gain.setTargetAtTime(1, at + 0.06, 0.09);
      }
      if (place === 4 || place === 12) {
        synth.burst({ at, type: "bandpass", from: glide(1900, 1100, depth), q: 0.9, length: 0.17, gain: 0.2 * push, out: veil });
        if (depth > 0.1) synth.strike({ at, note: 50, ratio: 2.76, edge: 2.2, length: 0.22, gain: 0.05 * push * depth, pan: 0.3, out: veil });
      }
      for (const half of [0, 0.5]) {
        const loud = half ? 0.35 : place % 2 ? 1 : 0.5;
        synth.burst({ at: at + half * EIGHTH, type: "highpass", from: 7500, length: 0.045, gain: 0.05 * push * loud, pan: half ? -0.25 : 0.2, out: dry });
      }
    }
    // On the line, the arc of the swing plays the notes: low at the bottom, high at the top.
    if (swinging) for (const half of [0, 1]) glass(at + (half * EIGHTH) / 2, note(Math.round(height * 7) + CLIMB[(beat * 2 + half) % 16] % 4), 0.05 + 0.045 * energy, half ? 0.45 : -0.45, 0.6);
    // Standing still, the city hums to itself.
    else if (energy < 0.3 && [0, 3, 6, 11].includes(place)) glass(at, note(CLIMB[place] + 2), 0.04, place % 2 ? 0.4 : -0.4, 1.8);
  }

  return {
    update(at: number, moment: Moment) {
      depth = moment.depth;
      // The steam muffles the song on the way through, but it never stops or starts over.
      veil.frequency.setTargetAtTime(glide(9000, 5200, depth) * (1 - 2.6 * depth * (1 - depth)), at, 0.08);
      // After a pause the beat starts again from now.
      if (next < at - 0.3) next = at;
      while (next < at + 0.06) {
        play(next, moment);
        next += EIGHTH;
        beat++;
      }
      warm.frequency.setTargetAtTime(mix(620, 380, depth) + moment.energy * mix(1900, 900, depth), at, 0.25);
      pads.forEach((pair, i) => pair.forEach((p) => p.level.setTargetAtTime(0.026 + 0.012 * moment.energy - i * 0.002, at, 0.4)));
      // Flight has a voice of its own that rises and falls with Pim.
      const singing = moment.flying && moment.energy > 0.4;
      const line = note(5 + Math.round(moment.height * 5));
      if (singing && line !== sung) {
        voice.forEach((v) => v.frequency.setTargetAtTime(pitch(line), at, 0.02));
        sungAt = at;
      }
      sung = line;
      // Each new note swells and fades, which leaves room between them.
      const fresh = singing ? Math.exp(-(at - sungAt) * 3.2) : 0;
      voice[0].level.setTargetAtTime(fresh * 0.055, at, 0.07);
      voice[1].level.setTargetAtTime(fresh * 0.006, at, 0.12);
    },
    step(at: number, speed: number) {
      glass(at, note(CLIMB[pluck++ % 16]), 0.035 + Math.min(1, speed / 11) * 0.06, pluck % 2 ? 0.25 : -0.25);
    },
    /** Every beam has its own chord spacing, and it rings when Pom bites. */
    bite(at: number, beam: number) {
      [0, 2, 4, 6, 8].forEach((n, i) => glass(at + i * 0.028, note(n + (beam % 3)), 0.1 - i * 0.01, (i - 2) * 0.35, 2.4));
    },
    letGo(at: number, speed: number) {
      const count = Math.min(7, Math.round(speed / 4.5));
      for (let i = 0; i < count; i++) glass(at + i * 0.045, note(3 + i), 0.045 + i * 0.004, (i / 3 - 1) * 0.6, 1.1);
    },
    land(at: number, impact: number) {
      const weight = Math.min(1, impact / 16);
      if (weight < 0.35) return;
      synth.tone({ at, from: pitch(bass() + 12), to: pitch(bass()), bend: 0.12, length: 1.1, attack: 0.015, gain: 0.27 * weight, out: dry });
      [0, 1, 2, 4].forEach((n, i) => glass(at + i * 0.008, note(n), 0.07 * weight, (i - 1.5) * 0.4, 1.8));
    },
  };
}
