// The harbor at low tide: the orchard line ends on a fruit house, from where a ramp leads aboard a ship on timber cradles. The numbers
// match `models/places/harbor.py`. Apart from the ship and its cradles, the models stand where they belong on the map.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { GROUND, QUAY, WATER } from "../../world/level";
import { type Story, tell } from "../../world/past";
import { AMBER, RUST, boxAt, matrixAt, noise, random } from "../../world/place";
import { type Shape, part } from "../../world/shapes";
import type { Place } from "../place";
import { surfaces } from "./surfaces";
import { mason } from "./stones";

const ROOF = 1.2;
const QUAY_TOP = -22;
const HARD = -25;
const DECK = -4.8;
const FORE = -1.7;
/** Where the ship lies, and the turn that points its bow to the right. */
const SHIP = { x: -31.3, y: 0, z: -479.8, turn: -0.3805 };
/** The sand and the water in the basin: x from and to, then z from and to. */
export const BASIN = [-114, 75, -590, -425] as const;

const { smoothstep } = MathUtils;
/** Gentle swells without a pattern the eye can find. */
const swell = (x: number, z: number) =>
  Math.sin(x * 0.11 + 2.1 * Math.sin(z * 0.047 + 1)) * Math.sin(z * 0.17 + 1.7 * Math.sin(x * 0.061)) + 0.5 * Math.sin(x * 0.29 + z * 0.13 + 1.3 * Math.sin(z * 0.11)) * Math.sin(z * 0.37 - x * 0.09);
/** The way water runs out of the sand, as points on the map. */
const CREEKS = ([
  [[19, -428], [13, -435], [9, -444], [5.4, -460.2], [2.5, -464.2], [4, -471], [0, -482], [3, -500]],
  [[74, -428], [60, -434], [50, -431], [38, -437], [27, -433], [13, -435]],
  [[-33, -430], [-44, -436], [-40, -443], [-55, -449], [-66, -458], [-74, -470], [-78, -490], [-84, -520], [-76, -560]],
  [[-84, -431], [-72, -438], [-70, -446], [-75, -458], [-74, -470]],
] as [number, number][][]).flatMap((line) => line.slice(1).map(([bx, bz], i) => ({ i: i + 1, ax: line[i][0], az: line[i][1], dx: bx - line[i][0], dz: bz - line[i][1] })));
/** How wide a creek is at most, on each side. */
const CREEK = 4.5;
const CREEK_FAR = CREEK + 0.5;
const CREEK_SEGS = CREEKS.map(({ i, ax, az, dx, dz }) => ({
  i, ax, az, dx, dz,
  invLen2: 1 / (dx * dx + dz * dz),
  minX: Math.min(ax, ax + dx) - CREEK_FAR,
  maxX: Math.max(ax, ax + dx) + CREEK_FAR,
  minZ: Math.min(az, az + dz) - CREEK_FAR,
  maxZ: Math.max(az, az + dz) + CREEK_FAR,
}));
const CREEK_MIN_X = Math.min(...CREEK_SEGS.map((s) => s.minX));
const CREEK_MAX_X = Math.max(...CREEK_SEGS.map((s) => s.maxX));
const CREEK_MIN_Z = Math.min(...CREEK_SEGS.map((s) => s.minZ));
const CREEK_MAX_Z = Math.max(...CREEK_SEGS.map((s) => s.maxZ));
/** How far it is to the nearest creek. Beyond `CREEK` it only says that there is none. */
const nearCreek = (x: number, z: number) => {
  if (x < CREEK_MIN_X || x > CREEK_MAX_X || z < CREEK_MIN_Z || z > CREEK_MAX_Z) return CREEK;
  let best = CREEK;
  for (let k = 0; k < CREEK_SEGS.length; k++) {
    const s = CREEK_SEGS[k];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const px = x - s.ax, pz = z - s.az;
    let t = (px * s.dx + pz * s.dz) * s.invLen2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const d = Math.hypot(px - s.dx * t, pz - s.dz * t) - 0.5 * Math.sin(t * 9 + s.i);
    if (d < best) best = d;
  }
  return best;
};
const SHIP_COS = Math.cos(SHIP.turn);
const SHIP_SIN = Math.sin(SHIP.turn);
/** How far a spot lies outside the paved hard under the ship and the bridge. */
const offHard = (x: number, z: number) => {
  const dx = x - SHIP.x, dz = z - SHIP.z;
  const along = dx * SHIP_COS - dz * SHIP_SIN;
  const across = dx * SHIP_SIN + dz * SHIP_COS;
  const a1 = Math.max(0, Math.abs(along + 2.5) - 30), b1 = Math.max(0, Math.abs(across - 0.3) - 9.3);
  const a2 = Math.max(0, Math.abs(x + 9.7) - 9.1), b2 = Math.max(0, Math.abs(z + 456) - 10);
  const d1 = a1 === 0 ? b1 : b1 === 0 ? a1 : Math.hypot(a1, b1);
  const d2 = a2 === 0 ? b2 : b2 === 0 ? a2 : Math.hypot(a2, b2);
  return (d1 < d2 ? d1 : d2) + 0.35 * swell(x * 6, z * 6);
};
/** How high the sand lies. It slopes down from the hard and dips under the water in the creeks and beyond the ship. There it is shallow at first, and then falls away. In front of the fan works the swell has washed it out. */
export function sandAt(x: number, z: number) {
  // To the right the basin holds water, with banks near the houses.
  const pool = smoothstep(x, 8, 22) * smoothstep(-z, 434, 449);
  const shore = -471 + MathUtils.clamp(x + 4, -66, 0) * 0.92;
  const out = Math.max(0, shore - z);
  // The tide leaves no bank smooth: it eats into the edges and piles up small ones beside them.
  const bank = swell(x, z) + 1.5 * (noise(x * 0.19, z * 0.15) - 0.5) + 0.7 * (noise(x * 0.55, z * 0.45) - 0.5);
  let y = -26.36 + 0.24 * bank - 0.045 * out - pool * (0.75 - 0.35 * bank) - 0.5 * smoothstep(-x, 86, 100) * smoothstep(-z, 451, 465);
  const hard = offHard(x, z);
  y = MathUtils.lerp(HARD - 0.2, y, smoothstep(hard, 0.2, 11));
  if (-z < 585 && hard > 0.5) {
    const nc = nearCreek(x, z);
    if (nc < CREEK) {
      const creek = (1 - smoothstep(nc, 0.2, CREEK)) * (1 - smoothstep(-z, 545, 585)) * smoothstep(hard, 0.5, 3);
      y = MathUtils.lerp(y, Math.min(y, WATER - 0.35), creek);
    }
  }
  return Math.max(y, WATER - 1.2) - 0.012 * Math.max(0, out - 22) ** 2 - 3 * smoothstep(x, 64, 75) * smoothstep(-z, 458, 470) - 6 * smoothstep(0.6 * Math.max(0, -z - 500) - x, 70, 80) * smoothstep(-z, 480, 490);
}

/** A solid part of a model that stands where it belongs, written like `boxAt`. */
const fixed = (surface: string, x: number, top: number, z: number, wide: number, high: number, deep: number): Shape => () => boxAt(x, top, z, wide, high, deep, surface);
type Point = [x: number, y: number, z: number];
/** A solid beam from one point to another. Its top lies `up` above the line between them, and `aside` to the right of it. */
const beam = (surface: string, a: Point, b: Point, wide: number, high: number, up = 0, aside = 0): Shape => (place) => {
  const [from, to] = [new Vector3(...a).applyMatrix4(place), new Vector3(...b).applyMatrix4(place)];
  const back = from.clone().sub(to).normalize();
  const right = new Vector3(0, 1, 0).cross(back).normalize();
  const top = back.clone().cross(right);
  const center = from.clone().lerp(to, 0.5).addScaledVector(top, up - high / 2).addScaledVector(right, aside);
  return { center, half: new Vector3(wide / 2, high / 2, from.distanceTo(to) / 2), turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, top, back)), surface };
};
/** A sloping walk with a rail on both sides, `half` as wide from the middle to a rail. */
const walk = (surface: string, a: Point, b: Point, half: number) => [beam(surface, a, b, half * 2 + 0.2, 0.5), ...[-1, 1].map((s) => beam("stair", a, b, 0.3, 1.3, 1.27, s * half))];
/** The ramp is steep down to its bend, and almost level from there to the deck. */
const RAMP = { x: -14, from: -430.5, bend: -446.5, to: -466.4 };
const RAMP_LINE: Point[] = [[RAMP.x, ROOF, RAMP.from], [RAMP.x, -3.6, RAMP.bend], [RAMP.x, DECK + 0.03, RAMP.to]];
const GANGWAY: Point[] = [[-86.6, QUAY_TOP, -441], [-54.6, DECK + 0.05, -481.4]];
/** A leaning leg of a trestle or a cradle, and the stone it stands on, down to `under`. */
const leg = (foot: Point, head: Point, thick: number, pad: number, under = HARD) => [beam("harbor_timber", foot, head, thick, thick, thick / 2), part("granite", foot[0], (under + foot[1]) / 2, foot[2], pad, foot[1] - under, pad)];
const gangway = () => {
  const [a, b] = GANGWAY.map((at) => new Vector3(...at));
  const side = new Vector3(b.z - a.z, 0, a.x - b.x).normalize();
  const trestles = [0.2, 0.42, 0.64, 0.84].flatMap((t) => {
    const top = a.clone().lerp(b, t).add(new Vector3(0, -0.6, 0));
    return [-1, 1].flatMap((s) => leg(top.clone().setY(HARD + 1).addScaledVector(side, s * 1.7).toArray(), top.clone().addScaledVector(side, s * 1.05).toArray(), 0.42, 1.9, HARD - 3));
  });
  return [...walk("stair", GANGWAY[0], GANGWAY[1], 1.3), ...trestles];
};

/** The crane in the frame of the ship: how high its head turns, the drum behind it, and the jib from its heel over its middle to the wheel at its tip. */
const HEAD = DECK + 5.17;
const DRUM: Point = [8.25, DECK + 8.27, 4.9];
const HEEL: Point = [10.38, DECK + 5.27, 4.05];
const BEND: Point = [15.37, (DECK + 15.07) / 2, 2.7];
const TIP: Point = [20.35, 9.8, 1.34];
const crane = [
  part("soot", 9.5, DECK + 2.6, 4.4, 3, 5.2, 3),
  part("harbor_iron", DRUM[0], DRUM[1], DRUM[2], 1.3, 1.2, 1.8),
  beam("soot", [8.65, HEAD, 4.74], DRUM, 1.4, 0.2, 0.1),
  beam("soot", [10.05, HEAD, 4.18], DRUM, 1.4, 0.2, 0.1),
  beam("harbor_iron", HEEL, BEND, 1, 1, 0.5),
  beam("harbor_iron", BEND, TIP, 0.7, 0.7, 0.35),
];

const hull = [
  // The deck in stretches that follow the plating: from, to, half as wide.
  ...[[-34.4, -31, 3.6], [-31, -27, 6.2], [-27, 23.4, 7.45]].map(([a, b, half]) => part("plank", (a + b) / 2, DECK - 3.8, 0, b - a, 7.6, half * 2)),
  ...[[23.4, 25, 6.4], [25, 28.5, 5.2], [28.5, 31.5, 3.6], [31.5, 34.2, 1.8]].map(([a, b, half]) => part("plank", (a + b) / 2, FORE - 4.2, 0, b - a, 8.4, half * 2)),
  part("hull", -1, -12.5, 0, 52, 11.5, 13),
  part("hull", -4, -14, 0, 36, 5, 15),
  part("hull", -1, -19.2, 0, 46, 2.4, 6),
  // Rails, with the gates open.
  part("harbor_iron", -0.65, DECK + 0.6, 7.45, 39.1, 1.2, 0.12),
  part("harbor_iron", -4.05, DECK + 0.6, -7.45, 54.7, 1.2, 0.12),
  ...[-1, 1].flatMap((s) => [[24.2, 6.1, 1.8, 0.2], [26.7, 5.2, 3.6, 0.38], [30, 3.4, 3.4, 0.62]].map(([x, z, wide, turn]) => angled("harbor_iron", x, FORE + 0.6, z * s, wide, 1.2, 0.12, turn * s))),
  // Where the deck narrows, the rails follow the plating.
  ...[-1, 1].map((s) => beam("harbor_iron", [-31.5, DECK + 1.2, s * 4.9], [-27.2, DECK + 1.2, s * 6.9], 0.12, 1.2)),
  beam("harbor_iron", [19.8, DECK + 1.2, -7.05], [23.1, DECK + 1.2, -6.38], 0.12, 1.2),
  // The house, the bridge and the funnel.
  part("cream_paint", -22.4, DECK + 1.3, 0, 9.4, 2.6, 8.6),
  part("cream_paint", -20.7, DECK + 3.9, 0, 5, 2.6, 7),
  part("buff", -25.4, DECK + 5.6, 0, 2.4, 6.2, 2.4),
  part("harbor_iron", -27.2, DECK + 3.1, 0, 0.08, 0.96, 8.8),
  ...[-4.4, 4.4].map((z) => part("harbor_iron", -25.25, DECK + 3.1, z, 3.9, 0.96, 0.08)),
  ...[-23.3, -18.1].map((x) => part("harbor_iron", x, DECK + 5.6, 0, 0.08, 0.81, 7.4)),
  ...[-3.7, 3.7].map((z) => part("harbor_iron", -20.7, DECK + 5.6, z, 5.2, 0.81, 0.08)),
  // The mast, the hatch and the winches.
  part("harbor_iron", -9.6, DECK + 8.6, 0, 0.5, 17.2, 0.5),
  part("harbor_timber", -3.2, DECK + 0.47, 0, 7.6, 0.95, 5.1),
  part("soot", -12.6, DECK + 0.6, 0, 1.3, 1.2, 1.9),
  // The boat, the new planks, the lockers and the ventilators.
  part("harbor_timber", 4.6, DECK + 0.65, -5, 6, 1.3, 1.8),
  part("pine_board", 13.4, DECK + 0.22, -3.92, 4, 0.44, 1.5),
  part("pine_board", 17.4, DECK + 0.46, -3.65, 3, 0.92, 0.8),
  part("harbor_iron", 20.95, DECK + 0.58, -5.88, 0.64, 1.16, 0.56),
  part("harbor_iron", 22.88, DECK + 0.7, 3.4, 0.24, 1.4, 0.56),
  part("harbor_green", 7.3, DECK + 0.68, 4.4, 0.8, 1.36, 1.2),
  ...[[-14.6, -6.55], [17.8, -6.45]].map(([x, z]) => part("harbor_timber", x, DECK + 0.36, z, 1.8, 0.72, 0.74)),
  ...[[-14.9, 3.1], [2.2, 3.6], [2, -3.4], [21.6, -4.6]].map(([x, z]) => part("harbor_iron", x, DECK + 0.39, z, 0.4, 0.78, 0.4)),
  part("harbor_iron", 27.6, FORE + 0.6, 0, 1.4, 1.2, 3),
  ...crane,
];
function angled(surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number, turn: number): Shape {
  const own = part(surface, x, y, z, wide, high, deep);
  return (place) => {
    const box = own(place);
    return { ...box, turn: box.turn.clone().multiply(box.turn.clone().setFromAxisAngle(new Vector3(0, 1, 0), turn)) };
  };
}
/** The cradles: where along the keel, how far out their legs reach, and how high. */
const cradles = [[24, 2.2, -16.5], [13.6, 5.4, -17.7], [2.8, 6.3, -18.6], [-7.9, 6.3, -18.6], [-18.4, 6.3, -17.8], [-26.6, 3, -16.6]].flatMap(([s, w, top]) => [
  part("granite", s, (HARD - 20.8) / 2, 0, 2.6, 4.2, 2.6),
  ...[-1, 1].flatMap((side) => [
    ...[-1, 1].flatMap((d) => leg([s + d * 2.45, HARD + 1.18, side * (w + 1)], [s + d * 1.75, top, side * w], 1.05, 2.9)),
    part("harbor_timber", s, top, side * w, 6.4, 0.9, 1),
    beam("harbor_timber", [s - 2.2, HARD + 2.7, side * (w + 0.9)], [s + 2.2, HARD + 2.7, side * (w + 0.9)], 0.8, 1.1),
    beam("harbor_timber", [s - 2, (top + HARD) / 2, side * (w + 0.6)], [s + 2, (top + HARD) / 2, side * (w + 0.6)], 0.9, top - HARD - 2.4, (top - HARD - 2.4) / 2),
  ]),
  // Long beams tie both sides together under the keel.
  ...[-1.75, 1.75].map((d) => part("harbor_timber", s + d, HARD + 2.3, 0, 0.42, 0.5, 2 * w + 3)),
]);

const [x0, x1, z0, z1] = [-29.5, -6.5, -434.5, -414];
const slot = [-15.85, -12.15];
const gap = [-17.9, -10.2];
/** A leg of the gantry from its foot at 0 to its head at 1. It has to match `leg` in `models/places/harbor.py`. */
const gantryLeg = (x: number, z: number, t: number): Point => [-13 + x * (1.35 - 0.62 * t), ROOF + 0.35 + 12.35 * t, -425 + z * (1.25 - 0.6 * t)];
const house = [
  fixed("wet_flag", (x0 + x1) / 2, ROOF, (z1 + RAMP.from) / 2, x1 - x0, 25.2, z1 - RAMP.from),
  fixed("wet_flag", (x0 + slot[0]) / 2, ROOF, (z0 + RAMP.from) / 2, slot[0] - x0, 25.2, RAMP.from - z0),
  fixed("wet_flag", (slot[1] + x1) / 2, ROOF, (z0 + RAMP.from) / 2, x1 - slot[1], 25.2, RAMP.from - z0),
  fixed("harbor_brick", RAMP.x, ROOF - 2.2, (z0 + RAMP.from) / 2, 3.7, 23.6, RAMP.from - z0),
  // Parapets.
  fixed("granite", (x0 + gap[0]) / 2, ROOF + 0.72, z0 + 0.2, gap[0] - x0, 0.72, 0.5),
  fixed("granite", (gap[1] + x1) / 2, ROOF + 0.72, z0 + 0.2, x1 - gap[1], 0.72, 0.5),
  ...[x0 + 0.2, x1 - 0.2].map((x) => fixed("granite", x, ROOF + 0.72, (z0 + z1) / 2, 0.5, 0.72, z1 - z0)),
  fixed("granite", (x0 + x1) / 2, ROOF + 0.16, z1 - 0.18, x1 - x0, 0.3, 0.6),
  // The gantry over the end of the line.
  // Four legs lean together. The braces between their feet are at the height of a head, and higher up the lattice is close enough to be one block.
  ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [
    beam("harbor_green", gantryLeg(x, z, 0), gantryLeg(x, z, 1), 0.3, 0.3, 0.15),
    fixed("harbor_green", -13 + x * 1.35, ROOF + 0.58, -425 + z * 1.25, 0.9, 0.58, 0.9),
    beam("harbor_green", gantryLeg(x, z, 0.02), gantryLeg(-x, z, 0.26), 0.12, 0.12, 0.06),
    beam("harbor_green", gantryLeg(x, z, 0.02), gantryLeg(x, -z, 0.26), 0.12, 0.12, 0.06),
  ])),
  fixed("harbor_green", -13, 13.8, -425, 1.7, 9, 1.7),
  fixed("harbor_green", -14, 14.85, -425, 13.4, 1, 1.2),
  fixed("harbor_green", -7.3, 13.8, -425, 0.4, 12.6, 1.5),
  // The loading door and the pipe on the side towards the city, and the stores on the quay.
  fixed("harbor_green", -19.5, -4.7, z1 + 0.12, 7.6, 6.5, 0.24),
  fixed("ceramic", -11.4, -5.9, z1 + 0.62, 6.2, 0.8, 0.8),
  fixed("ceramic", -8.4, -5.9, z1 + 0.62, 0.8, 18.1, 0.8),
  // Towards the open quay: the sills of the open doors with the crates on them, and the drainpipe.
  ...[[-17.8, 1], [-4.12, 2]].flatMap(([y, high]) => [fixed("granite", x1 + 0.4, y, -417.7, 0.84, 0.18, 2.6), fixed("pine_board", x1 + 0.42, y + high * 0.58, -417.65, 0.6, high * 0.58, 1.85)]),
  fixed("harbor_iron", x1 + 0.4, 0.1, -421, 0.3, 24.1, 0.3),
  fixed("harbor_brick", -8.59, -13.24, -435.35, 9.1, 9.6, 17.8),
  fixed("harbor_brick", 2.72, -17.84, -440.4, 3.4, 5, 7.7),
  fixed("pine_board", 0.65, QUAY_TOP + 1.45, -442, 0.9, 1.45, 2.8),
  fixed("pine_board", -5.93, QUAY_TOP + 0.9, -445, 1, 0.9, 0.7),
];

const [near, far] = [-453.8, -459];
const ramp = [
  ...walk("stair", RAMP_LINE[0], RAMP_LINE[1], 1.8),
  ...walk("plank", RAMP_LINE[1], RAMP_LINE[2], 1.8),
  // Its trestles. The last carries it over the hard.
  ...[-1, 1].flatMap((s) => [
    fixed("harbor_timber", RAMP.x + s * 1.7, -3.2, -443, 0.8, -3.2 - QUAY_TOP, 0.6),
    fixed("granite", RAMP.x + s * 1.9, QUAY_TOP + 0.9, -443, 1.5, 0.9, 1.5),
    fixed("harbor_timber", s < 0 ? -16.1 : -12.5, -4.6, near, 1.1, -4.6 - HARD, 1.1),
    fixed("harbor_timber", s < 0 ? -16.6 : -11.1, -18.4, far, 1.1, 6.6, 1.2),
    fixed("granite", s < 0 ? -16.1 : -12.5, HARD + 1.2, near + 0.35, 2.7, 1.3, 2.7),
    fixed("granite", s < 0 ? -16.6 : -11.1, HARD + 1.2, far - 0.35, 2.6, 1.3, 2.6),
    fixed("harbor_timber", s < 0 ? -16.4 : -11.8, -19, (near + far) / 2 - 0.4, 0.8, 0.7, 8),
  ]),
];

/** The mole ends here, towards the ship, and the pier of the ferry runs out from it to the right. */
const EDGE = -447.5;
export const SKIFFS = [28, 37, 68];
const PIER = { from: 3.1, to: 75, out: -455.9 };
const SHORE = { x: -86, out: -449 };
/** The steps down to the hard: where they start, how many, and how high and deep each is. */
const STEPS = { x: -4.9, count: 15, rise: 0.2, tread: 0.36, deep: 3.2 };
/** Handcarts take freight from the stores to the ferry, the fishing boats and the gangway. */
const CARTS = [
  [[-2.95, -428.85], [-1.3, -433], [-1.7, -442], [0, -446.1], [2.2, -446.65], [4, -446.5], [8, -448], [12, -451], [22, -451.6], [SKIFFS[0], -454]],
  [[7.8, -430], [6.3, -437], [7.5, -445], [9, -449], [16, -452], [29, -450.2], [SKIFFS[1], -453.9]],
  [[16, -450.3], [28, -452.3], [46, -451], [61, -451.7], [SKIFFS[2], -454]],
  [[-100.6, -432.55], [-100, -429], [-94, -428], [-89, -431.8], [-88, -439.5]],
].map((path) => path.map(([x, z]) => new Vector3(x, QUAY_TOP, z)));

/** Bollards: x, z and size. */
const BOLLARDS = [
  [1.9, -445.5, 0.78], [5.8, -449, 0.76], [4.25, -454.9, 0.73], [3.55, -452.3, 0.65], ...[17.5, 30, 43, 57, 70].map((x) => [x, -454.8, 0.97]),
  [-22, -446.7, 0.97], [-29.8, -431, 0.97], [-29.8, -440, 0.97], [9.9, -430, 0.97], [9.9, -438, 0.97], ...[-429, -435].map((z) => [SHORE.x - 1, z, 1.1]),
  ...[-40, -51, -62, -73, 20, 32, 44, 56, 68].map((x) => [x, -424, 1.1]),
];
const quay = [
  fixed("setts", -10, QUAY_TOP, (EDGE - 425) / 2, 42, 6, -EDGE - 425),
  fixed("setts", (PIER.from + PIER.to) / 2, QUAY_TOP, (EDGE + PIER.out) / 2, PIER.to - PIER.from, 6, EDGE - PIER.out),
  fixed("setts", -100, QUAY_TOP, (SHORE.out - 425) / 2, 28, 6, -SHORE.out - 425),
  // A sea wall closes the basin towards the streets.
  fixed("granite", (SHORE.x - 29.3) / 2, QUAY_TOP + 0.03, -424.7, -29.3 - SHORE.x, 5, 0.72),
  fixed("granite", 43, QUAY_TOP + 0.03, -424.7, 64, 5, 0.72),
  // The landing and its steps, which are low enough to run up and down.
  fixed("granite", STEPS.x - 0.9, QUAY_TOP, EDGE - STEPS.deep / 2, 1.8, 4, STEPS.deep),
  ...Array.from({ length: STEPS.count }, (_, i) => fixed("granite", STEPS.x + STEPS.tread * (i + 0.5), QUAY_TOP - STEPS.rise * (i + 1), EDGE - STEPS.deep / 2, STEPS.tread, 3, STEPS.deep)),
  beam("granite", [STEPS.x, QUAY_TOP + 0.25, EDGE - STEPS.deep], [STEPS.x + STEPS.count * STEPS.tread, QUAY_TOP + 0.25 - STEPS.count * STEPS.rise, EDGE - STEPS.deep], 0.5, 0.5),
  ...BOLLARDS.map(([x, z, size]) => fixed("harbor_iron", x, QUAY_TOP + size, z, 0.7 * size, size, 0.7 * size)),
];
/** Crates of oranges: which, x, z and turn, and how much larger than built. Two stand on top of others. */
const CRATES = [[1, -18.0, -432.9, 0.04, 0.92], [1, -10.35, -431.2, -0.16, 0.92], [2, -11.0, -432.5, 0.06, 0.78], [2, -9.45, -433.4, -0.05, 1], [2, -9.5, -433.4, 0.12, 1.1, 0.6], [2, -15.3, -427.2, 0.12, 1.15], [1, -27.4, -431.4, 1.3, 1], [2, -26.6, -429.9, 1.6, 1.2]];
const crate = (wide: number, high: number, deep: number): Shape[] => [part("pine_board", 0, high / 2, 0, wide, high, deep)];
const ferry = [
  part("harbor_green", 2.05, 1.15, -2.6, 2.5, 2.3, 0.1),
  part("harbor_green", 3.3, 1.15, -1.3, 0.1, 2.3, 2.6),
  ...[[0, 0], [0.8, 0], [0, -2.6]].map(([x, z]) => part("harbor_green", x, 1.15, z, 0.16, 2.3, 0.16)),
  part("harbor_green", 1.65, 2.65, -1.3, 3.8, 0.7, 3),
  part("pine_board", 2.05, 0.24, -2, 1.6, 0.48, 0.5),
];
const shore = [
  fixed("harbor_brick", -96.5, -14.2, -440, 13, 8, 13),
  fixed("harbor_brick", -96.5, -12.7, -440, 6, 2, 13),
  ...[-1, 1].map((s) => beam("harbor_slate", [-96.5 + s * 6.9, -14.2, -440], [-96.5, -10.8, -440], 13.9, 0.3)),
  fixed("ceramic", -105, -16.6, -429.9, 18, 2, 2),
  fixed("ceramic", -96.4, -16.6, -429.9, 2, 7.4, 2),
  ...[-110.85, -104.85].map((x) => fixed("harbor_iron", x, -18.6, -429.9, 0.5, -18.6 - QUAY_TOP, 1.1)),
  // The greased ways into the creek.
  beam("harbor_timber", [3.96, -24.84, -456], [3.96, -26.93, -465.35], 2.6, 0.5),
  ...gangway(),
];

/** The worn rail under the outer half of the jib. */
const JIB_RAIL = [new Vector3(-18, 4.3, -471.6), new Vector3(-12.9, 9.2, -471)];

export const harbor: Place = {
  surfaces,
  name: "harbor",
  shadowless: ["harbor-sett-1", "harbor-sett-2", "harbor-sett-3", "harbor-flag-1", "harbor-flag-2", "harbor-flag-3", "harbor-nose-1", "harbor-nose-2", "harbor-nose-3", "harbor-tuft", "harbor-weed"],
  area: [-112, 75, -600, -410],
  dug: [-129, 75, -470, -425],
  seabed: (x, z) => (x > BASIN[0] && x < BASIN[1] && z > BASIN[2] && z < BASIN[3] ? sandAt(x, z) : undefined),
  cliff: (x, z) => Math.abs(z + 459) < 1.1 && SKIFFS.some((center) => Math.abs(center - x) < 3.4),
  tide: [-86, BASIN[1], QUAY, BASIN[3]],
  weather: "ebb",
  views: {
    landing: { stand: [-14, ROOF, -428], yaw: 0, pitch: -0.28, weather: "ebb" },
    quay: { stand: [-1.5, QUAY_TOP, -442], yaw: 0, pitch: 0.093, weather: "ebb" },
    "from-the-line": { stand: [-23, 24, -350], yaw: 0, pitch: -0.3, weather: "ebb" },
  },
  carts: CARTS,
  shore: { laps: [[12, -457], [30, -457], [48, -457], [66, -457], [-8, -480], [-40, -500], [-76, -468]], creaks: new Vector3(SHIP.x, -20, SHIP.z) },
  floors: [boxAt((x0 + x1) / 2, ROOF, (z0 + z1) / 2, x1 - x0, 25, z1 - z0)],
  shapes: {
    "harbor-ship": hull, "harbor-cradles": cradles, "harbor-ramp": ramp, "harbor-house": [...house, ...quay], "harbor-ferry": ferry, "harbor-shore": shore,
    "harbor-crate-1": crate(1.4, 0.8, 0.92), "harbor-crate-2": crate(1.05, 0.68, 0.86),
  },
  layOut(tools) {
    const { put, build, trim, hold, light, solid, vents, gather, meet, stroll } = tools;
    for (const name of ["harbor-ship", "harbor-weed", "harbor-cradles"]) put(name, SHIP);
    put("harbor-ferry", { x: 6.3, y: QUAY_TOP, z: -453.6, turn: -1.047 });
    for (const name of ["harbor-house", "harbor-ramp", "harbor-shore"]) put(name, { x: 0, y: 0, z: 0 });
    for (const [kind, x, z, turn, scale, up = 0] of CRATES) put(`harbor-crate-${kind}`, { x, y: ROOF + up, z, turn, scale });
    workHouse(tools);
    for (const [x, z, scale] of BOLLARDS) put("harbor-bollard", { x, y: QUAY_TOP, z, turn: x, scale });
    layStones(tools);
    // Setts, in between the ones that stand close enough to be stones of their own. They also fill the joints between those.
    trim("setts_far", boxAt(-10, QUAY_TOP - 0.022, (EDGE - 425) / 2, 41.4, 0.5, -EDGE - 425.4), boxAt(39.05, QUAY_TOP - 0.022, (EDGE + PIER.out) / 2, 71.3, 0.5, 7.8), boxAt(-100, QUAY_TOP - 0.022, (SHORE.out - 425) / 2, 27.4, 0.5, -SHORE.out - 425.4));
    // Broad steps lead up to the mole from the street.
    for (let i = 0; i < 4; i++) build("granite", boxAt(2.4, GROUND + 0.4 * (i + 1), -424.7 + (3 - i) * 0.55, 17, 0.4 * (i + 1), 0.6));
    // The sand is solid in patches that lean with it, smaller where it bends. Where the water is deep there are none, and Pim falls in.
    const patch = (x: number, z: number, size: number) => {
      const half = size / 2;
      const [west, east, north, south] = [sandAt(x - half, z), sandAt(x + half, z), sandAt(x, z - half), sandAt(x, z + half)];
      const y = (west + east + north + south) / 4;
      const bends = [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]].some(([a, b]) => Math.abs(sandAt(x + a * half, z + b * half) - y - (a * (east - west) + b * (south - north)) / 2) > 0.04);
      if (bends && size > 0.5) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) patch(x + (a * size) / 4, z + (b * size) / 4, half);
      else if (y > WATER - 1.3) {
        const up = new Vector3(west - east, size, north - south).normalize();
        solid.push({ center: new Vector3(x, y, z).addScaledVector(up, -1), half: new Vector3(half + 0.03, 1, half + 0.03), turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up), surface: "sand" });
      }
    };
    for (let x = BASIN[0]; x < BASIN[1]; x += 4) for (let z = BASIN[2]; z < BASIN[3]; z += 4) patch(x + 2, z + 2, 4);
    hold(JIB_RAIL[0], JIB_RAIL[1]);
    // The crosstree at the head of the mast.
    const ship = matrixAt(SHIP);
    hold(...[-0.75, 0.75].map((z) => new Vector3(-9.6, DECK + 14.5, z).applyMatrix4(ship)));
    // Under the ramp, and under the gangway from where Pim can hang clear of the sand.
    const under = (at: Point) => new Vector3(...at).add(new Vector3(0, -0.7, 0));
    hold(...RAMP_LINE.map(under));
    const [foot, head] = GANGWAY.map(under);
    hold(foot.clone().lerp(head, 0.45), head);
    vents.push({ at: new Vector3(-55.16, 4.0, -489.34), size: 4.6, rise: 13 });
    light(8.4, QUAY_TOP + 1.9, -452.6, 11, AMBER, 0.6);
    light(-95.3, -18, -432, 12, AMBER, 1);
    light(-8.6, -19.2, -445.6, 8, AMBER, 0.8);
    // Brother Halibut has pulled his eel out of the water.
    meet("halibut", new Vector3(6.4, QUAY_TOP, -447.8), new Vector3(3, QUAY_TOP, -440));
    gather(12.4, QUAY_TOP, -454.3);
    gather(-92, QUAY_TOP, -430);
    stroll(new Vector3(40, QUAY_TOP, -449.8), new Vector3(11, QUAY_TOP, -449.8));
  },
};

/** What people use on the walls of the fruit house: the door on the street, the hoists, the lamps, and the goods that wait below. `works` in the model holds the rest. */
function workHouse({ put, light, solid, hold }: Tools) {
  const [west, city, east] = [-Math.PI / 2, 0, Math.PI / 2];
  put("entry-works-1", { x: x0 - 0.16, y: GROUND, z: -419.1, turn: west });
  put("house-lamp", { x: x0, y: GROUND + 3.38, z: -419.1, turn: west });
  light(x0 - 1, GROUND + 3.05, -419.1, 13, AMBER, 1.1);
  for (const x of [-22.2, -16.8]) put("house-lamp", { x, y: GROUND + 3.5, z: z1, turn: city });
  light(-19.5, GROUND + 3.1, z1 + 1.4, 14, AMBER, 1.1);
  put("house-lamp", { x: x1, y: GROUND + 3.38, z: -415.2, turn: east });
  light(x1 + 1.4, GROUND + 3.05, -417.7, 13, AMBER, 1.1);
  // One hoist over each row of doors: under the roof towards the basin and the quay, and over the open door towards the city.
  put("mill-hoist", { x: x0, y: -4.12, z: -424.25, turn: west });
  put("mill-hoist", { x: x1, y: -4.12, z: -417.7, turn: east });
  put("market-street-upper-hoist", { x: -19.5, y: -13.2, z: z1, turn: city });
  solid.push(boxAt(-19.5, -13.04, z1 + 0.78, 0.16, 0.2, 1.56, "iron"));
  // Pom catches the hook at the tip of every arm.
  for (const [x, y, z, turn] of [[x0 - 1.78, -0.12, -424.25, west], [x1 + 1.78, -0.12, -417.7, east], [-19.5, -13.42, z1 + 1.32, city]]) {
    hold(...[-0.2, 0].map((out) => new Vector3(x + out * Math.sin(turn), y, z + out * Math.cos(turn))));
  }
  // Shoots from the orchards hang down from the boxes under the windows.
  for (const z of [-432, -429.9, -419.4, -416]) put("orchards-creeper", { x: x0 - 0.5, y: -16.1, z, turn: west });
  for (const x of [-27.3, -23, -15.5, -12.3]) put("orchards-creeper", { x, y: -16.1, z: z1 + 0.5, turn: city });
  // Crates on their way in and out, close to the wall.
  for (const [kind, x, z, turn, scale, up = 0] of [[1, -23.2, z1 + 0.75, 0.05, 1], [2, -23.3, z1 + 0.75, -0.08, 1, 0.76], [2, -24.6, z1 + 0.7, 0.1, 1.05], [1, -15.6, z1 + 0.75, -0.06, 1], [2, x0 - 0.75, -416.3, 1.5, 1.1]]) put(`harbor-crate-${kind}`, { x, y: GROUND + up, z, turn, scale });
  // And beside the door of the low store.
  for (const [kind, x, z, turn, scale, up = 0] of [[1, 4.95, -443.3, 1.54, 1], [2, 4.93, -443.4, 1.65, 0.95, 0.8], [2, 4.95, -438.1, 1.6, 1]]) put(`harbor-crate-${kind}`, { x, y: QUAY_TOP + up, z, turn, scale });
  for (const z of [-420.2, -417.4]) put("hillside-homes-potted", { x: x0 - 0.55, y: GROUND, z, turn: z, scale: 1.3 });
}

function layStones(tools: Tools) {
  const { stone, paved, wall, coping, weed, UP } = mason(tools, 12);
  // The roof: worn flags, and a parapet that stays open where the ramp leads out.
  const [inner, outer] = [ROOF + 0.58, ROOF + 0.72];
  paved("flag", "wet_flag", [x0 + 0.3, x1 - 0.3, RAMP.from + 0.02, z1 - 0.4], ROOF, 1.3, 0.92);
  for (const [a, b, c] of [[x0, slot[0], gap[0]], [slot[1], x1, gap[1]]]) {
    paved("flag", "wet_flag", [Math.max(a, x0 + 0.3), Math.min(b, x1 - 0.3), z0 + 0.3, RAMP.from + 0.02], ROOF, 1.3, 0.92);
    const [from, to] = a === x0 ? [a, c] : [c, b];
    wall("granite", [from, z0 + 0.42], [to, z0 + 0.42], inner, ROOF - 0.05, [0, 1], 1, 0.63);
    wall("granite", [from, z0], [to, z0], inner, ROOF - 0.6, [0, -1], 1, 0.6);
    coping("granite", [from, z0 + 0.2], [to, z0 + 0.2], outer, 0.54, 0.15);
    coping("granite", a === x0 ? [c, z0 + 0.2] : [b === x1 ? slot[1] : a, z0 + 0.2], a === x0 ? [slot[0], z0 + 0.2] : [c, z0 + 0.2], ROOF + 0.06, 0.5, 0.3);
    weed([from, z0 + 0.44], [to, z0 + 0.44], ROOF + 0.12, [0, 1], 16, 0.3);
  }
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    wall("granite", [x + s * 0.42, z0], [x + s * 0.42, z1], inner, ROOF - 0.05, [s, 0], 1, 0.63);
    coping("granite", [x + s * 0.2, z0], [x + s * 0.2, z1], outer, 0.54, 0.15);
  }
  coping("granite", [x0, z1 - 0.18], [x1, z1 - 0.18], ROOF + 0.16, 0.6, 0.42, 1.1);

  // The mole: setts of their own near the edge, where the eye comes close.
  paved("sett", "sett", [-9.7, 10.6, EDGE + 0.5, -435.5], QUAY_TOP, 0.5, 0.29, (x, z) => !(x < -4.1 && z > -444.3) && !(x > 1 && x < 4.5 && z > -444.3));
  paved("sett", "sett", [3.4, 16.5, PIER.out + 0.5, EDGE + 0.5], QUAY_TOP, 0.44, 0.27);
  // A course of granite holds the setts where the older paving begins.
  for (const [a, b] of [[[16.72, PIER.out + 0.6], [16.72, EDGE - 0.4]], [[-4.1, -435.28], [1, -435.28]], [[4.5, -435.28], [10.6, -435.28]]] as [number, number][][])
    coping("granite", a, b, QUAY_TOP + 0.012, 0.44, 0.2);
  const foot = -27.6;
  const runs: [number[], number[], [number, number]][] = [
    [[-31, EDGE], [-31, -425], [-1, 0]], [[STEPS.x - 1.8, EDGE], [-31, EDGE], [0, -1]], [[PIER.from, EDGE], [STEPS.x, EDGE], [0, -1]],
    [[PIER.from, PIER.out], [PIER.from, EDGE], [-1, 0]], [[PIER.to, PIER.out], [PIER.from, PIER.out], [0, -1]], [[11, EDGE], [PIER.to, EDGE], [0, 1]], [[11, -425], [11, EDGE], [1, 0]],
    [[-31, -425], [SHORE.x, -425], [0, -1]], [[SHORE.x, -425], [SHORE.x, SHORE.out], [1, 0]], [[SHORE.x, SHORE.out], [-114, SHORE.out], [0, -1]], [[75, -425], [11, -425], [0, -1]],
    [[-114, SHORE.out], [-114, -425], [-1, 0]], [[-114, -425], [SHORE.x, -425], [0, 1]],
    // The side of the sea wall that looks at the streets.
    [[SHORE.x, -424.4], [-29.6, -424.4], [0, 1]], [[11, -424.4], [75, -424.4], [0, 1]],
  ];
  for (const [[ax, az], [bx, bz], out] of runs) {
    const far = Math.max(Math.abs(ax), Math.abs(bx)) > 31;
    wall("granite", [ax, az], [bx, bz], QUAY_TOP - 0.3, az === -424.4 ? GROUND : foot, out, far ? 1.9 : 0.95, far ? 0.8 : 0.5);
    if (az === -424.4) continue;
    // Ropes run straight from the bollards over the edge. Rust follows the water from the iron to the edge and down the wall.
    const ropes = BOLLARDS.flatMap(([x, z, size]) => {
      const [along, off] = out[0] ? [z, (x - ax) * out[0]] : [x, (z - az) * out[1]];
      const [from, to] = out[0] ? [az, bz] : [ax, bx];
      if (off > 0 || off < -2.6 || along < Math.min(from, to) || along > Math.max(from, to)) return [];
      const plate = 0.5 * size, long = Math.max(0.5, -off - plate), way = plate + long / 2;
      tools.mark(RUST, x + out[0] * way, QUAY_TOP + 0.075, z + out[1] * way, 0.95, long, Math.atan2(out[0], out[1]), true);
      return [(out[0] ? [ax - out[0] * 0.3, z] : [x, az - out[1] * 0.3]) as [number, number]];
    });
    for (const [x, z] of ropes) tools.mark(RUST, x + out[0] * 0.4, QUAY_TOP - 1.3, z + out[1] * 0.4, 0.9, 2, Math.atan2(out[0], out[1]));
    coping("granite", [ax - out[0] * 0.3, az - out[1] * 0.3], [bx - out[0] * 0.3, bz - out[1] * 0.3], QUAY_TOP + 0.03, 0.72, 0.34, far ? 1.9 : 0.92, ropes);
    weed([ax, az], [bx, bz], -25.3, out, Math.hypot(bx - ax, bz - az) * (far ? 0.7 : 2.4), 1);
  }
  // The walls of the store on the shore.
  const roll = random(1903);
  const blank = (story: Story, x: number, y: number, z: number, side: number, room: number, high: number, from = 0) =>
    tell(tools, { frame: matrixAt({ x, y, z, turn: (side * Math.PI) / 2 }), room, from, high, other: "brick_tan" }, story, roll);
  blank("openings", -90, QUAY_TOP + 1.6, -442, 1, 5, 6);
  blank("ties", -96.5, QUAY_TOP + 1.6, -446.5, 2, 9, 6);
  // The landing and the steps, whose far side runs down under sloping stones.
  const { x, count, rise, tread, deep } = STEPS;
  const back = EDGE - deep;
  wall("granite", [x - 1.8, back], [x, back], QUAY_TOP - 0.3, foot, [0, -1], 0.9);
  wall("granite", [x - 1.8, EDGE], [x - 1.8, back], QUAY_TOP - 0.3, foot, [-1, 0], 0.9);
  paved("sett", "sett", [x - 1.75, x - 0.5, back + 0.05, EDGE + 0.5], QUAY_TOP, 0.6, 0.4);
  coping("granite", [x - 0.24, back + 0.1], [x - 0.24, EDGE], QUAY_TOP + 0.01, 0.5, 0.34);
  const along = new Vector3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    const [at, top] = [x + tread * (i + 0.5), QUAY_TOP - rise * (i + 1)];
    for (const [middle, wide] of i % 2 ? [[0.62, 1.24], [1.75, 1.02], [2.73, 0.94]] : [[0.45, 0.9], [1.5, 1.2], [2.65, 1.1]]) stone("flag", "granite", new Vector3(at, top - 0.2, EDGE - middle), UP, along, [wide - 0.02, tread + 0.05, 0.4], 0.006);
    tools.trim("granite_dark", boxAt(at, top + rise + 0.05, back - 0.02, tread, top + rise + 0.05 - foot, 0.36), boxAt(at, top - 0.1, (EDGE + back) / 2, tread, top - 0.1 - foot, deep));
  }
  const down = new Vector3(tread, -rise, 0).normalize();
  for (let i = 0; i < 7; i++) stone("flag", "granite", new Vector3(x - 0.1, QUAY_TOP + 0.2, back - 0.02).addScaledVector(down, ((i + 0.5) / 7) * (count * Math.hypot(rise, tread) + 0.4)), new Vector3(-down.y, down.x, 0), down, [0.92, 0.5, 0.32]);
  // Setts under the ship, so that carts and cradles do not sink into the sand.
  paved("sett", "sett", [-62, 2, -506, EDGE], HARD, 1.5, 0.95, (px, pz) => offHard(px, pz) < 0.4 && !(px > x - 1.8 && px < x + count * tread && pz > back));

  // The stores: a dark stone foot, copings, and single bricks along the corners that stand close to the eye.
  for (const [a, b, c, d, top, s] of [[-13.1, -4.07, -444.2, -426.5, -13.4, 1], [1.05, 4.4, -444.2, -436.6, -18, -1]]) {
    for (const [from, to, out] of [[[a, c], [b, c], [0, -1]], [[b, c], [b, d], [1, 0]], [[a, c], [a, d], [-1, 0]]] as [number, number][][]) {
      wall("dark_stone", from, to, QUAY_TOP + 1.18, QUAY_TOP, out, 0.85, 0.39);
      coping("granite", from, to, top + 0.16, 0.5, 0.24);
    }
    const [corner, face] = [s > 0 ? b : a, new Vector3(s, 0, 0)];
    for (let y = QUAY_TOP + 1.22, row = 0; y < -17.2; y += 0.078, row++) {
      for (let k = 0; k < 10; k++) stone("sett", "harbor_brick", new Vector3(corner - s * 0.03, y, c + 0.235 * (k + (row % 2 ? 1 : 0.5))), face, along, [0.223, 0.066, 0.1]);
      for (let k = 0; k < 2; k++) stone("sett", "harbor_brick", new Vector3(corner - s * (0.11 + 0.235 * k), y, c + 0.03), new Vector3(0, 0, -1), new Vector3(1, 0, 0), [0.222, 0.066, 0.1]);
    }
  }
}
