// Everything Pim hears, made from the state and events of the movement.
import { MathUtils, Vector3 } from "three";
import { EYE, type Event, type Player } from "../movement/player";
import { overlap } from "../movement/overlap";
import { raycast } from "../movement/solid";
import { type FloatKind, GAP, floats } from "../world/floats";
import { STEAM, TRAIN_SPEED, WATER, branchBy } from "../world/level";
import { PLACES } from "../places";
import { movers, poses } from "../world/movers";
import { FIRST_CAR, velocityOn, near as around, solids } from "../world/solids";
import { createMusic } from "./music";
import { type Context, Synth, wav } from "./synth";

const { clamp, smoothstep } = MathUtils;
const SAMPLE_RATE = 48000;
/** What rings when rain hits it, and how far off that is heard. */
const METAL = new Set(["train", "steel", "steel_stair", "zinc", "grating", "corrugated", "deck_steel", "girder", "iron"]);
const RINGS = 9;
const WOOD = new Set(["plank", "pine_board", "harbor_timber", "wood", "stall_wood", "deck_green", "stage_boards"]);
const UP = new Vector3(0, 1, 0);
const ear = new Vector3();
const aside = new Vector3();
const laps = PLACES.flatMap(({ shore }) => shore?.laps?.map(([x, z]) => new Vector3(x, WATER, z)) ?? []);
/** Where the airships are. These spots move along with them. */
const ships = movers.flatMap(({ propelled }, i) => (propelled ? [poses[i].position] : []));
/** How far off an airship can be heard, in meters. */
const EARSHOT = 45;
/** The gears whose teeth are heard while they turn, by their number in `movers`. */
const geared = movers.flatMap(({ geared }, i) => (geared ? [i] : []));
const creaks = [...PLACES.flatMap(({ shore }) => shore?.creaks ?? []), ...ships];
const falls = PLACES.flatMap(({ shore }) => shore?.falls ?? []);
const tubs = PLACES.flatMap(({ washing }) => washing?.tubs ?? []);
const sheets = PLACES.flatMap(({ washing }) => washing?.sheets ?? []);
/** The mouths of the chimneys that hold the lids up. */
const mouths = floats.flatMap(({ kind, at }) => (kind === "lid" ? [at.clone().setY(at.y - GAP)] : []));
const market = solids.filter((s) => s.surface === "stall").map((s) => s.center);

export function createSound<C extends Context>(context: C) {
  const synth = new Synth(context);
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  // The limiter lifts what it has held down, so a little room is left above it.
  limiter.connect(synth.gain(0.88, context.destination));
  const master = synth.gain(1.15, limiter);
  // Open air above, wet stone below. Each has its own echo.
  const rooms = { above: synth.room(3.4, 7000, master), below: synth.room(2.2, 2600, master) };
  const air = synth.gain(0.4, rooms.above);
  const stone = synth.gain(0, rooms.below);
  const echo = synth.gain(1, air, stone);
  const near = synth.gain(1, master, synth.gain(0.22, echo));
  // The walls of a tunnel throw everything back at once.
  const tube = synth.gain(0, synth.room(1.3, 3400, master));
  near.connect(tube);
  const score = synth.gain(1, synth.gain(1.05, master));
  const scoreEcho = synth.gain(0.6, echo);
  const music = createMusic(synth, score, scoreEcho);
  let musical = true;

  const wind = synth.stream("bandpass", 400, 0.5, master);
  const rush = synth.stream("bandpass", 1600, 1.4, master);
  const sea = synth.stream("lowpass", 420, 0.4, master);
  // Falling water: the weight of it, and the froth where it lands.
  const roar = synth.stream("lowpass", 200, 0.5, master);
  const froth = synth.stream("bandpass", 1400, 0.6, master);
  // Water that runs from the taps into the tubs.
  const taps = synth.stream("bandpass", 1900, 1.1, near);
  const city = synth.stream("lowpass", 95, 1.1, master);
  const crowd = synth.stream("bandpass", 520, 1.6, near);
  const rumble = synth.stream("lowpass", 150, 1.2, near);
  const rails = synth.stream("bandpass", 2300, 3, near);
  const hum = synth.hold("triangle", 0, near);
  // The weight of the train, felt more than heard.
  const weight = synth.hold("sine", 0, near);
  const rainfall = synth.stream("bandpass", 3200, 0.4, master);
  const drumming = synth.stream("bandpass", 780, 1.8, near);
  // Pom's wheel on the orchard line.
  const whirr = synth.stream("bandpass", 700, 5, near);

  // The steam that the lids dance on.
  const vapor = synth.stream("bandpass", 2400, 0.7, near);

  // The propellers of an airship: slow blades in the air, and the note of the motor behind them.
  // Both come from where the ship is, and the air between takes off their edge.
  const bearing = context.createStereoPanner();
  bearing.connect(near);
  const haze = synth.filter("lowpass", 200, 0.5);
  haze.connect(bearing);
  const blades = synth.stream("bandpass", 150, 0.7, haze);
  const motor = synth.hold("triangle", 0, haze);

  let energy = 0;
  let last = -1;
  let below: boolean | null = null;
  let depth = -1;
  /** Whether Pim is in a tunnel, and how much of it can be heard. */
  let inBore = false;
  let bore = 0;
  let reeled = 0;
  let length = 0;
  let clack = 0;
  let nextDrop = 0;
  let nextRing = 0;
  let nextHiss = 1.5;
  let nextLap = 0;
  let nextCreak = 1.5;
  /** How each gear stood when its last tooth clicked. */
  const teeth = geared.map((i) => poses[i].turn.clone());
  let nextSlosh = 0;
  let nextSnap = 0.8;

  const foot = (surface: string, at: number, weight: number, pan: number) => {
    if (METAL.has(surface)) {
      // The sole slaps the plate, and is heard over the wheels of a train.
      synth.burst({ at, type: "bandpass", from: 3100, to: 2300, q: 0.9, length: 0.03, attack: 0.001, gain: 0.34 * weight, pan, out: near });
      synth.strike({ at, note: 45, ratio: 2.37, edge: 2, length: 0.13, gain: 0.07 * weight, pan, out: near });
      synth.burst({ at, type: "bandpass", from: 900, q: 1, length: 0.06, gain: 0.16 * weight, pan, out: near });
    } else if (WOOD.has(surface)) {
      // A board knocks, with the hollow under it.
      synth.burst({ at, type: "bandpass", from: 800, q: 1.8, length: 0.045, gain: 0.26 * weight, pan, out: near });
      synth.tone({ at, from: 215, to: 125, length: 0.12, gain: 0.26 * weight, pan, out: near });
      synth.tone({ at, type: "triangle", from: 410, to: 330, length: 0.05, gain: 0.06 * weight, pan, out: near });
    } else if (surface === "sand") {
      // Wet sand gives way, then sucks at the sole.
      synth.burst({ at, type: "lowpass", from: 1300, to: 320, length: 0.16, attack: 0.02, gain: 0.34 * weight, pan, out: near });
      synth.burst({ at: at + 0.09, type: "bandpass", from: 900, to: 2300, q: 2, length: 0.09, attack: 0.03, gain: 0.07 * weight, pan, out: near });
    } else if (["street", "stop", "stair", "bridge", "stall"].includes(surface)) {
      synth.burst({ at, type: "bandpass", from: 1500, to: 3400, q: 0.8, length: 0.14, gain: 0.14 * weight, pan, out: near });
      synth.tone({ at, from: 105, to: 60, length: 0.08, gain: 0.2 * weight, pan, out: near });
    } else {
      synth.burst({ at, type: "bandpass", from: 2100, q: 1.1, length: 0.035, gain: 0.17 * weight, pan, out: near });
      synth.tone({ at, from: 130, to: 70, length: 0.07, gain: 0.24 * weight, pan, out: near });
    }
  };
  /** A gloved palm on stone. */
  const palm = (at: number) => {
    synth.burst({ at, type: "bandpass", from: 1300, to: 600, q: 0.9, length: 0.07, gain: 0.42, pan: -0.2, out: near });
    synth.tone({ at, from: 170, to: 80, length: 0.09, gain: 0.26, pan: -0.2, out: near });
  };
  const cloth = (at: number, gain: number, seconds: number) => synth.burst({ at, type: "bandpass", from: 700, to: 1700, q: 0.7, length: seconds, attack: seconds * 0.35, gain, out: near });

  /** What floats sounds hollow when the hook bites: a lid like a cracked bell, a lamp like a drum, a comb like a gutter, a mirror like glass. */
  function answer(kind: FloatKind, at: number, pan: number) {
    if (kind === "lid") {
      synth.strike({ at, note: 38, ratio: 2.76, edge: 2.2, length: 1.5, gain: 0.3, pan, out: near });
      synth.strike({ at: at + 0.01, note: 45, ratio: 1.51, edge: 1.4, length: 0.9, gain: 0.16, pan, out: near });
    }
    if (kind === "lamp") {
      synth.tone({ at, from: 130, to: 62, bend: 0.1, length: 0.35, gain: 0.4, pan, out: near });
      synth.burst({ at, type: "lowpass", from: 700, to: 200, length: 0.2, gain: 0.3, pan, out: near });
    }
    if (kind === "mirror") {
      synth.strike({ at, note: 62, ratio: 2.41, edge: 2.4, length: 0.5, gain: 0.22, pan, out: near });
      synth.strike({ at: at + 0.04, note: 86, ratio: 2, edge: 0.4, length: 1.6, gain: 0.07, pan, out: near });
    }
    if (kind === "comb") {
      synth.strike({ at, note: 57, ratio: 1.41, edge: 1.6, length: 0.8, gain: 0.2, pan, out: near });
      // The wires over the gutter ring after it.
      for (let i = 0; i < 5; i++) synth.strike({ at: at + 0.03 + i * 0.035, note: 81 + i * 2, ratio: 2, edge: 0.6, length: 0.9, gain: 0.05, pan, out: near });
    }
  }
  /** What is heard when it gives under the weight of Pim. */
  function give(kind: FloatKind, at: number, pan: number) {
    if (kind === "lid") {
      // The steam is squeezed out, the iron groans, and the chains rattle as they fall slack.
      synth.burst({ at, type: "bandpass", from: 1500, to: 3300, q: 0.6, length: 0.95, attack: 0.09, gain: 0.4, pan, out: near });
      synth.tone({ at: at + 0.04, type: "triangle", from: 92, to: 66, bend: 0.4, length: 0.7, attack: 0.08, gain: 0.26, pan, out: near });
      let late = 0.06;
      for (let i = 0; i < 9; i++) {
        synth.strike({ at: at + late, note: 74 + synth.random() * 12, ratio: 1.83, edge: 2, length: 0.09, gain: 0.17 * (1 - i / 11), pan, out: near });
        late += 0.03 + synth.random() * 0.07;
      }
    } else {
      // Rope and canvas, a yoke, or wet copper take the load in a few creaks.
      const [from, q] = kind === "lamp" ? [420, 4] : [760, 4];
      for (let i = 0; i < 4; i++) synth.burst({ at: at + 0.05 + i * (0.09 + synth.random() * 0.07), type: "bandpass", from: from * (1 + i * 0.12), to: from * (1.25 + i * 0.12), q, length: 0.1, attack: 0.03, gain: 0.75 - i * 0.12, pan, out: near });
      if (kind === "lamp") synth.burst({ at: at + 0.1, type: "highpass", from: 2200, to: 3600, length: 0.6, attack: 0.08, gain: 0.2, pan, out: near });
      if (kind === "comb")
        for (let i = 0; i < 12; i++) {
          const drop = 700 + synth.random() * 1100;
          synth.tone({ at: at + 0.25 + synth.random() * 1.2, from: drop, to: drop * 1.6, length: 0.04, attack: 0.006, gain: 0.1, pan, out: near });
        }
    }
  }

  function hear(p: Player, event: Event, at: number) {
    if (event.kind === "step") {
      foot(event.surface, at, 0.45 + event.speed * 0.045, event.foot ? -0.16 : 0.16);
      music.step(at, event.speed);
    }
    if (event.kind === "jump") {
      foot(p.surface, at, 0.9, 0);
      cloth(at, 0.1, 0.24);
    }
    if (event.kind === "land") {
      const weight = clamp(event.impact / 14, 0.25, 1.2);
      foot(event.surface, at, weight * 1.1, -0.12);
      foot(event.surface, at + 0.035, weight * 0.9, 0.12);
      synth.tone({ at, from: 95, to: 38, bend: 0.12, length: 0.28, attack: 0.012, gain: 0.3 * weight, out: near });
      cloth(at + 0.02, 0.08 * weight, 0.2);
      music.land(at, event.impact);
    }
    if (event.kind === "vault") {
      // The palm, then the sweep of the legs. On a climb the palm waits for the grip.
      if (!event.high) palm(at + 0.05);
      cloth(at + 0.08, 0.17, event.high ? 0.42 : 0.28);
    }
    if (event.kind === "grip") palm(at);
    if (event.kind === "hook") {
      const flight = event.arrives;
      const side = pan(p, event.point);
      synth.burst({ at, type: "lowpass", from: 5200, to: 300, length: 0.09, gain: 0.5, pan: 0.2, out: near });
      synth.tone({ at, from: 420, to: 90, bend: 0.06, length: 0.1, gain: 0.34, pan: 0.2, out: near });
      synth.burst({ at: at + 0.02, type: "bandpass", from: 1500, to: 5200, q: 6, length: flight, attack: 0.02, gain: 0.3, pan: side * 0.5, out: near });
      // The bite, out where the beam is.
      synth.strike({ at: at + flight, note: 66, ratio: 2.76, edge: 3, length: 0.34, gain: 0.13, pan: side, out: near });
      synth.strike({ at: at + flight + 0.018, note: 74, ratio: 1.83, edge: 2, length: 0.2, gain: 0.07, pan: side, out: near });
      if (p.rope?.float) answer(floats[p.rope.float.index].kind, at + flight, side);
      music.bite(at + flight, event.beam);
    }
    if (event.kind === "taut") {
      // What floats gives way, so the line lands on it softer.
      const hard = p.rope?.float ? 0.45 : 1;
      synth.strike({ at, note: 53, ratio: 1.41, edge: 3.5, length: 0.11, gain: 0.26 * hard, pan: 0.2, out: near });
      synth.tone({ at, type: "sawtooth", from: 196, to: 98, bend: 0.08, length: 0.42, gain: 0.07 * hard, out: near });
      synth.tone({ at, from: 72, to: 40, bend: 0.2, length: 0.5, gain: 0.4 * hard, out: near });
      synth.burst({ at, type: "bandpass", from: 480, to: 260, q: 5, length: 0.2, gain: 0.35 * hard, pan: 0.2, out: near });
    }
    if (event.kind === "taut" && p.rope?.float) give(floats[p.rope.float.index].kind, at + 0.05, pan(p, p.rope.point) * 0.6);
    if (event.kind === "pylon") {
      synth.strike({ at, note: 50, ratio: 2.41, edge: 3, length: 0.22, gain: 0.2, pan: 0.15, out: near });
      synth.tone({ at, from: 120, to: 55, length: 0.12, gain: 0.4, out: near });
    }
    if (event.kind === "release") {
      synth.burst({ at, type: "bandpass", from: 3200, to: 700, q: 2, length: 0.16, gain: 0.3, pan: 0.25, out: near });
      cloth(at + 0.02, 0.16, 0.4);
      music.letGo(at, event.speed);
    }
  }

  /** `rain` goes from 0, dry, to 1, a downpour. */
  function update(p: Player, events: Event[], at: number, rain: number) {
    for (const event of events) hear(p, event, at);
    // The steady sounds only need to follow the movement about as fast as the ear does.
    if (at - last < 0.025) return;
    const passed = last < 0 ? 0 : Math.min(0.1, at - last);
    last = at;
    const ease = (param: AudioParam, value: number, seconds = 0.07) => param.setTargetAtTime(value, at, seconds);

    const eye = p.position.y + EYE;
    const deep = eye < STEAM;
    const speed = p.velocity.length();
    const own = Math.hypot(p.velocity.x - p.ground.x, p.velocity.z - p.ground.z);
    const riding = p.car >= FIRST_CAR;
    if (below !== null && below !== deep) {
      synth.burst({ at, type: "lowpass", from: 300, to: 3800, length: 0.95, attack: 0.2, gain: 0.32, out: near });
      synth.burst({ at: at + 0.05, type: "highpass", from: 5200, length: 0.8, attack: 0.1, gain: 0.1, out: near });
    }
    below = deep;
    // How far the sound of the streets has taken over. A fast fall is through the steam in a moment, so this follows a little behind.
    const sunk = smoothstep(STEAM - eye, -10, 10);
    depth = depth < 0 ? sunk : depth + (sunk - depth) * (1 - Math.exp(-passed * 2.4));
    const boxed = branchBy(p.position.x, p.position.z).some(({ at: spot, inside }) => inside && Math.abs(eye - spot.y - 4) < 5 && Math.hypot(spot.x - p.position.x, spot.z - p.position.z) < 4);
    // The air in the bore gives way with a thump.
    if (boxed !== inBore && speed > 10) {
      synth.burst({ at, type: "lowpass", from: boxed ? 260 : 700, to: 90, length: 0.5, attack: 0.03, gain: 0.75, out: near });
      synth.burst({ at, type: "bandpass", from: boxed ? 2200 : 700, to: boxed ? 600 : 2600, q: 0.7, length: 0.6, attack: 0.08, gain: 0.22, out: near });
    }
    inBore = boxed;
    bore += (Number(boxed) - bore) * (1 - Math.exp(-passed * 7));
    ease(tube.gain, 0.75 * bore);
    ease(air.gain, 0.4 * (1 - depth) * (1 - bore));
    ease(stone.gain, 0.5 * depth);

    // Energy comes with speed and lingers a little after it.
    const wanted = riding ? 0.16 + smoothstep(own, 2, 10) * 0.5 : smoothstep(speed, 1, 18);
    energy += (wanted - energy) * (1 - Math.exp(-passed * (wanted > energy ? 2.6 : 0.8)));
    const line = p.rope ? smoothstep(p.velocity.y, -20, 20) * 0.4 + 0.6 * smoothstep(p.position.y - p.rope.point.y, -p.rope.length - 1, -p.rope.length * 0.55) : smoothstep(p.velocity.y, -26, 9);
    music.update(at, { depth, energy, flying: !p.grounded && !p.vault && p.sinceGround > 0.3, swinging: !!p.rope?.taut, height: line });

    // Falling through the steam, the wind holds its breath and the song leans back a little.
    const open = riding || p.velocity.y > -8 ? 1 : 0.15 + 0.85 * smoothstep(Math.abs(eye - STEAM), 1, 7);
    ease(score.gain, musical ? (0.7 + 0.3 * open) * (1 - 0.45 * bore) : 0, 0.12);
    ease(scoreEcho.gain, musical ? 0.6 : 0, 0.12);
    const breeze = riding ? 13 : speed;
    const gust = 0.85 + 0.15 * Math.sin(at * 2.3) * Math.sin(at * 0.9 + 1);
    ease(wind.level, 0.02 + smoothstep(breeze, 3, 38) * 0.25 * gust * open);
    ease(wind.frequency, (260 + breeze * 21) * (1 - 0.35 * bore));
    ease(rush.level, smoothstep(breeze, 16, 40) * 0.07 * gust * open);
    ease(rush.frequency, 1100 + breeze * 42);
    // By the shore the swell breathes in and out.
    const [lap, lapped] = nearestOf(laps, p.position, 20);
    const breath = 0.5 + 0.5 * Math.sin(at * 0.8 + Math.sin(at * 0.31));
    ease(sea.level, 0.02 * depth + (0.05 + 0.1 * smoothstep(eye - STEAM, 30, 0)) * (1 - depth) + 0.75 * lapped * (0.3 + 0.7 * breath * breath), 0.3);
    // Falling water roars up close. From afar only the low part of it carries.
    const [fall, falling] = nearestOf(falls, p.position, 24);
    ease(roar.level, 0.5 * falling * (0.92 + 0.08 * Math.sin(at * 1.3) * Math.sin(at * 0.47)), 0.2);
    ease(roar.frequency, 160 + 260 * falling, 0.2);
    ease(froth.level, 0.15 * falling * falling * (0.85 + 0.15 * Math.sin(at * 2.1 + 1) * Math.sin(at * 0.73)), 0.2);
    ease(froth.frequency, 900 + 1100 * falling, 0.2);
    for (const water of [roar, froth]) ease(water.pan, pan(p, fall) * 0.6, 0.2);
    const [tub, washed] = nearestOf(tubs, p.position, 18);
    ease(taps.level, 0.34 * washed ** 1.5 * (0.8 + 0.2 * Math.sin(at * 5.7) * Math.sin(at * 2.9)), 0.2);
    ease(taps.frequency, 1900 + 250 * Math.sin(at * 3.7) * Math.sin(at * 1.3), 0.1);
    ease(taps.pan, pan(p, tub) * 0.7, 0.2);
    const [craft] = nearestOf(ships, p.position, 1);
    /** From 1 beside the ship to 0 where it is out of earshot. */
    const flown = Math.max(0, 1 - craft.distanceTo(p.position) / EARSHOT) ** 2;
    const chop = Math.max(0, Math.sin(at * 19)) ** 2;
    ease(blades.level, 0.75 * flown * (0.45 + 0.55 * chop), 0.04);
    ease(blades.frequency, 120 + 70 * flown, 0.2);
    ease(motor.level, 0.05 * flown * (0.8 + 0.2 * chop), 0.04);
    ease(motor.frequency, 82.4 + 0.8 * Math.sin(at * 1.1), 0.2);
    ease(haze.frequency, 200 + 500 * flown, 0.2);
    ease(bearing.pan, pan(p, craft) * 0.9, 0.1);
    ease(city.level, 0.03 + 0.37 * depth, 0.3);
    // The steam under the lids hisses softly, and harder while one is pulled down.
    const [mouth, blowing] = nearestOf(mouths, p.position, 18);
    const pulled = Math.max(0, ...p.buoys.map(({ shift }, i) => (floats[i].kind === "lid" ? -shift.y : 0)));
    ease(vapor.level, blowing ** 1.5 * (0.2 + 0.25 * Math.min(1, pulled)) * (0.85 + 0.15 * Math.sin(at * 7.3) * Math.sin(at * 4.1)), 0.1);
    ease(vapor.frequency, 2100 + 1500 * Math.min(1, pulled), 0.1);
    ease(vapor.pan, pan(p, mouth) * 0.7, 0.1);

    const stalls = Math.min(...market.map((m) => m.distanceTo(p.position)));
    ease(crowd.level, (0.2 * (0.7 + 0.3 * Math.sin(at * 5.1) * Math.sin(at * 3.3))) / (1 + (stalls / 14) ** 2), 0.1);

    let distance = 1e9;
    let car = FIRST_CAR;
    for (let i = FIRST_CAR; i < solids.length; i++) {
      const d = solids[i].center.distanceTo(p.position);
      if (d < distance) [distance, car] = [d, i];
    }
    const nearest = solids[car].center;
    /** From 0 for a train that stands in the station to 1 at full speed. */
    const roll = Math.min(1, velocityOn(car, nearest, aside).length() / TRAIN_SPEED);
    const close = riding ? 1 : 1 / (1 + (Math.max(0, distance - 6) / 11) ** 2);
    const side = riding ? 0 : pan(p, nearest) * 0.8;
    const heavy = 0.85 + 0.15 * Math.sin(at * 8.6) * Math.sin(at * 3.1);
    ease(rumble.level, close * 0.62 * heavy * (0.1 + 0.9 * roll) * (1 + 0.5 * bore));
    ease(rumble.frequency, 65 + 30 * roll + 70 * close * roll);
    ease(weight.level, close * 0.075 * heavy * (0.25 + 0.75 * roll));
    ease(weight.frequency, 48 + 3 * Math.sin(at * 1.7));
    ease(rumble.pan, side);
    ease(rails.level, close * 0.08 * roll * (1 + 1.5 * bore));
    ease(rails.pan, side);
    // Wheels cross a joint in the rail in pairs.
    if (close > 0.06 && roll > 0.05 && at > clack) {
      clack = Math.max(clack, at - 0.1) + Math.min(3, 0.73 / roll);
      const heft = 0.35 + 0.65 * roll;
      for (const [late, loud] of [[0, 1], [Math.min(0.5, 0.095 / roll), 0.8]]) {
        synth.burst({ at: at + late, type: "bandpass", from: 340, q: 3, length: 0.07, gain: 0.8 * close * loud * heft, pan: side, out: near });
        synth.tone({ at: at + late, from: 80, to: 40, bend: 0.1, length: 0.22, gain: 0.55 * close * loud * heft, pan: side, out: near });
        synth.strike({ at: at + late, note: 41, ratio: 1.73, edge: 2.5, length: 0.3, gain: 0.09 * close * loud * heft, pan: side, out: near });
      }
    }

    // Rain hisses in the open, and rings on whatever metal is near.
    ear.copy(p.position).setY(eye);
    const covered = rain > 0 && raycast(ear, UP, 40) < 40;
    let metal = 0;
    if (rain > 0) for (const index of around(ear.x, ear.z, ear.x, ear.z, RINGS)) if (METAL.has(solids[index].surface)) metal = Math.max(metal, overlap(solids[index], ear, RINGS, aside) / RINGS);
    metal = Math.min(1, metal) ** 2;
    ease(rainfall.level, rain * (covered ? 0.03 : 0.055), 0.25);
    ease(rainfall.frequency, covered ? 1500 : 3200, 0.25);
    ease(drumming.level, rain * metal * 0.11, 0.12);
    // Now and then a heavy drop finds a gutter or a hollow pipe.
    if (rain * metal > 0.1 && at > nextRing) {
      nextRing = at + (0.2 + 0.9 * synth.random()) / (rain * metal);
      synth.strike({ at, note: 64 + Math.floor(synth.random() * 5) * 5, ratio: 2.76, edge: 0.9, length: 0.3 + 0.3 * synth.random(), gain: 0.05 + 0.04 * synth.random(), pan: synth.random() * 1.6 - 0.8, out: near });
    }
    const drops = rain * metal * 26;
    nextDrop = Math.max(nextDrop, at);
    while (drops > 0.5 && nextDrop < at + 0.025) {
      synth.strike({ at: nextDrop, note: 70 + synth.random() * 22, ratio: 1.5 + synth.random() * 1.5, edge: 1.6, length: 0.05 + synth.random() * 0.09, gain: 0.008 + 0.022 * synth.random() ** 2, pan: synth.random() * 1.6 - 0.8, out: near });
      nextDrop += (0.3 + 1.4 * synth.random()) / drops;
    }

    // On the orchard line the wheel sings higher the faster it goes.
    const run = p.rope?.taut ? p.rope.run : null;
    ease(whirr.level, run ? smoothstep(run.speed, 2, 60) * 0.34 : 0);
    ease(whirr.frequency, 500 + (run?.speed ?? 0) * 42);

    // The line hums with its load, and the reel clicks as it takes up slack.
    const load = p.rope?.taut ? smoothstep(speed, 6, 34) : 0;
    ease(hum.level, load * (run ? 0.055 : 0.035));
    ease(hum.frequency, run ? 80 + run.speed * 7 : 70 + 900 / Math.max(6, p.rope?.length ?? 20) + speed * 1.6);
    if (p.rope) {
      if (length) reeled += Math.max(0, length - p.rope.length);
      length = p.rope.length;
      if (reeled > 0.62) {
        reeled = 0;
        synth.strike({ at, note: 88, ratio: 1.41, edge: 2, length: 0.03, gain: 0.05, pan: 0.25, out: near });
      }
    } else length = reeled = 0;

    // Waves lap against the stone, and old wood ticks under its load.
    if (lapped > 0.05 && at > nextLap) {
      nextLap = at + 1.1 + synth.random() * 2.2;
      const side = pan(p, lap) * 0.7 + synth.random() * 0.4 - 0.2;
      const loud = lapped * (0.4 + 0.6 * synth.random());
      const long = 0.8 + synth.random() * 0.9;
      // The wave slaps the stone, runs back over it and leaves a few drops.
      synth.burst({ at, type: "lowpass", from: 260, to: 900, length: 0.45, attack: 0.16, gain: 0.9 * loud, pan: side, out: near });
      synth.burst({ at: at + 0.15, type: "bandpass", from: 1500, to: 480, q: 0.8, length: long, attack: long * 0.3, gain: 0.42 * loud, pan: side, out: near });
      for (let i = Math.floor(synth.random() * 5); i > 0; i--) {
        const drop = 420 + synth.random() * 700;
        synth.tone({ at: at + 0.2 + synth.random() * long, from: drop, to: drop * 1.7, length: 0.05, attack: 0.008, gain: 0.05 * loud, pan: side, out: near });
      }
    }
    geared.forEach((gear, i) => {
      if (teeth[i].angleTo(poses[gear].turn) < 0.07) return;
      teeth[i].copy(poses[gear].turn);
      const close = 1 / (1 + (poses[gear].position.distanceTo(p.position) / 22) ** 2);
      const side = pan(p, poses[gear].position) * 0.8;
      // The pawl drops into the next tooth, and the thin glass rattles in its frame.
      synth.burst({ at, type: "bandpass", from: 1500, to: 900, q: 6, length: 0.06, attack: 0.002, gain: 2.4 * close, pan: side, out: near });
      synth.burst({ at: at + 0.02, type: "bandpass", from: 3800, q: 3, length: 0.12, attack: 0.01, gain: 0.7 * close, pan: side, out: near });
    });
    const [wood, creaky] = nearestOf(creaks, p.position, 24);
    if (creaky > 0.05 && at > nextCreak) {
      nextCreak = at + 2.5 + synth.random() * 5;
      const side = pan(p, wood);
      // It gives way in a few soft ticks, never evenly.
      let late = 0;
      for (let i = 2 + Math.floor(synth.random() * 4); i > 0; i--) {
        synth.burst({ at: at + late, type: "bandpass", from: 500 + synth.random() * 500, q: 5, length: 0.07, attack: 0.008, gain: 0.35 * creaky, pan: side, out: near });
        late += 0.12 + synth.random() * 0.5;
      }
    }

    // Somebody pushes a sheet down in the tub, and the water comes back up around it.
    if (washed > 0.1 && at > nextSlosh) {
      nextSlosh = at + 1.3 + synth.random() * 2.2;
      const side = pan(p, tub) * 0.8;
      synth.burst({ at, type: "bandpass", from: 380, to: 1150, q: 1.1, length: 0.34, attack: 0.09, gain: 0.8 * washed, pan: side, out: near });
      synth.burst({ at: at + 0.24, type: "bandpass", from: 1300, to: 520, q: 1.3, length: 0.4, attack: 0.07, gain: 0.55 * washed, pan: side, out: near });
    }
    // Wet cloth fills with wind and snaps.
    const [sheet, blown] = nearestOf(sheets, p.position, 22);
    if (blown > 0.12 && at > nextSnap) {
      nextSnap = at + 0.5 + synth.random() * 1.7;
      const side = pan(p, sheet) * 0.8;
      const hard = blown * (0.5 + 0.5 * synth.random());
      synth.burst({ at, type: "lowpass", from: 240, to: 620, length: 0.2, attack: 0.08, gain: 0.95 * hard, pan: side, out: near });
      synth.burst({ at: at + 0.12, type: "bandpass", from: 1500, to: 700, q: 0.8, length: 0.07, attack: 0.004, gain: 0.85 * hard, pan: side, out: near });
    }

    // Valves let go of steam somewhere down the street.
    if (deep && at > nextHiss) {
      nextHiss = at + 1.4 + synth.random() * 2.6;
      synth.burst({ at, type: "highpass", from: 2600, to: 4200, length: 0.5 + synth.random() * 0.9, attack: 0.05, gain: 0.05, pan: synth.random() * 1.6 - 0.8, out: near });
    }
  }

  return {
    context,
    update,
    /** Without music only the world is heard. The song plays on in silence, so it comes back in time. */
    toggleMusic: () => (musical = !musical),
  };
}

/** The nearest of some points, and how loud it is from 0 to 1. It is half as loud from `half` meters away. */
/** Too far away to be heard, for when no place has any. */
const NOWHERE = new Vector3(0, 1e6, 0);
function nearestOf(points: Vector3[], from: Vector3, half: number): [Vector3, number] {
  const point = points.reduce((a, b) => (a.distanceToSquared(from) < b.distanceToSquared(from) ? a : b), NOWHERE);
  return [point, 1 / (1 + (point.distanceTo(from) / half) ** 2)];
}

/** Where a point lies between the left ear (-1) and the right (1). */
function pan(p: Player, point: { x: number; z: number }) {
  const [x, z] = [point.x - p.position.x, point.z - p.position.z];
  return clamp((x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) / (Math.hypot(x, z) + 4), -1, 1);
}

/** Records the sound of a game from one moment to another. `play` moves the game on to the given time. */
export async function soundtrack(from: number, to: number, play: (update: ReturnType<typeof createSound>["update"], until: number) => void) {
  const context = new OfflineAudioContext(2, Math.ceil(to * SAMPLE_RATE), SAMPLE_RATE);
  const { update } = createSound(context);
  // The game plays just ahead of the recording, because thousands of waiting notes would slow it to a crawl.
  play(update, 1);
  for (let t = 0.5; t < to; t += 0.5)
    context.suspend(t).then(() => {
      play(update, Math.min(to, t + 1));
      context.resume();
    });
  return wav(await context.startRendering(), from);
}
