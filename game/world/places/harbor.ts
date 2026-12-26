// The harbor at low tide: the orchard line ends on a fruit house, from where a ramp leads aboard a ship on timber cradles. The numbers
// match `models/places/harbor.py`. Apart from the ship and its cradles, the models stand where they belong on the map.
import { MathUtils, Vector3 } from "three";
import type { Tools } from "../city";
import { GROUND, WATER } from "../level";
import { AMBER, boxAt } from "../place";
import { type Shape, part } from "../shapes";
import type { Place } from ".";
import { mason } from "./harbor.stones";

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
const CREEKS = [
  [[19, -428], [13, -435], [9, -444], [5.4, -460.2], [2.5, -464.2], [4, -471], [0, -482], [3, -500]],
  [[74, -428], [60, -434], [50, -431], [38, -437], [27, -433], [13, -435]],
  [[-33, -430], [-44, -436], [-40, -443], [-55, -449], [-66, -458], [-74, -470], [-78, -490], [-84, -520], [-76, -560]],
  [[-84, -431], [-72, -438], [-70, -446], [-75, -458], [-74, -470]],
];
const nearCreek = (x: number, z: number) => {
  let best = 1e9;
  for (const line of CREEKS)
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      const [dx, dz] = [bx - ax, bz - az];
      const t = MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - 0.5 * Math.sin(t * 9 + i));
    }
  return best;
};
/** How far a spot lies outside the paved hard under the ship and the bridge. */
const offHard = (x: number, z: number) => {
  const [dx, dz] = [x - SHIP.x, z - SHIP.z];
  const [along, across] = [dx * Math.cos(SHIP.turn) - dz * Math.sin(SHIP.turn), dx * Math.sin(SHIP.turn) + dz * Math.cos(SHIP.turn)];
  const outside = (a: number, b: number) => Math.hypot(Math.max(0, a), Math.max(0, b));
  return Math.min(outside(Math.abs(along + 2.5) - 30, Math.abs(across - 0.3) - 9.3), outside(Math.abs(x + 9.7) - 9.1, Math.abs(z + 456) - 10)) + 0.35 * swell(x * 6, z * 6);
};
/** How high the sand lies. It slopes down from the hard, and beyond the ship and in the creeks it dips under the water. */
export function sandAt(x: number, z: number) {
  // To the right the basin holds water, with banks near the houses.
  const pool = smoothstep(x, 8, 22) * smoothstep(-z, 434, 449);
  const shore = -471 + Math.min(0, x + 4) * 0.92;
  const out = Math.max(0, shore - z);
  const bank = swell(x, z);
  let y = -26.36 + 0.24 * bank - 0.045 * out - pool * (0.75 - 0.35 * bank) - 0.5 * smoothstep(-x, 86, 100) * smoothstep(-z, 451, 465);
  y = MathUtils.lerp(HARD - 0.2, y, smoothstep(offHard(x, z), 0.2, 11));
  const creek = (1 - smoothstep(nearCreek(x, z), 0.2, 4.5)) * (1 - smoothstep(-z, 545, 585)) * smoothstep(offHard(x, z), 0.5, 3);
  return MathUtils.lerp(y, Math.min(y, WATER - 0.35), creek);
}

/** A solid part of a model that stands where it belongs, written like `boxAt`. */
const fixed = (surface: string, x: number, top: number, z: number, wide: number, high: number, deep: number): Shape => () => boxAt(x, top, z, wide, high, deep, surface);
/** The ramp is steep down to its bend, and almost level from there to the deck: z and y. */
const RAMP = { x: -14, from: -430.5, line: [[-430.5, ROOF], [-446.5, -3.6], [-466.4, DECK + 0.03]] };
/** A long box that follows one stretch of the ramp, `up` above its planks. */
const sloped = (stretch: number, surface: string, x: number, up: number, wide: number, high: number) => {
  const [[z0, y0], [z1, y1]] = [RAMP.line[stretch], RAMP.line[stretch + 1]];
  return part(surface, x, (y0 + y1) / 2 + up - high / 2, (z0 + z1) / 2, wide, high, Math.hypot(z0 - z1, y0 - y1), -Math.atan2(y0 - y1, z0 - z1));
};
const GANGWAY = [new Vector3(-86.6, QUAY_TOP, -441), new Vector3(-51.6, DECK + 0.05, -480.2)];
/** The gangway climbs across the map, so its floor is a row of short steps. */
const gangway = Array.from({ length: 90 }, (_, i) => {
  const { x, y, z } = GANGWAY[0].clone().lerp(GANGWAY[1], (i + 0.5) / 90);
  return fixed("plank", x, y, z, 1.4, 0.3, 2.2);
});

const hull = [
  // The deck in stretches that follow the plating: from, to, half as wide.
  ...[[-34.4, -31, 3.6], [-31, -27, 6.2], [-27, 23.4, 7.45]].map(([a, b, half]) => part("plank", (a + b) / 2, DECK - 2, 0, b - a, 4, half * 2)),
  ...[[23.4, 25, 6.4], [25, 28.5, 5.2], [28.5, 31.5, 3.6], [31.5, 34.2, 1.8]].map(([a, b, half]) => part("plank", (a + b) / 2, FORE - 3, 0, b - a, 6, half * 2)),
  part("hull", -1, -12.5, 0, 52, 11.5, 13),
  part("hull", -1, -19.2, 0, 46, 2.4, 6),
  // Rails, with the gates open.
  part("harbor_iron", -0.65, DECK + 0.6, 7.45, 39.1, 1.2, 0.12),
  part("harbor_iron", -4.05, DECK + 0.6, -7.45, 54.7, 1.2, 0.12),
  ...[-1, 1].flatMap((s) => [[24.2, 6.1, 1.8, 0.2], [26.7, 5.2, 3.6, 0.38], [30, 3.4, 3.4, 0.62]].map(([x, z, wide, turn]) => angled("harbor_iron", x, FORE + 0.6, z * s, wide, 1.2, 0.12, turn * s))),
  // The house, the bridge and the funnel.
  part("cream_paint", -22.4, DECK + 1.3, 0, 9.4, 2.6, 8.6),
  part("cream_paint", -20.7, DECK + 3.9, 0, 5, 2.6, 7),
  part("buff", -25.4, DECK + 5.6, 0, 2.4, 6.2, 2.4),
  // The mast, the hatch, the winch and the crane on its foot.
  part("harbor_iron", -9.6, DECK + 8.6, 0, 0.5, 17.2, 0.5),
  part("harbor_timber", -3.2, DECK + 0.47, 0, 7.6, 0.95, 5.1),
  part("soot", -12.6, DECK + 0.6, 0, 1.3, 1.2, 1.9),
  part("soot", 9.5, DECK + 2.6, 4.4, 3, 5.2, 3),
  part("harbor_iron", 27.6, FORE + 0.6, 0, 1.4, 1.2, 3),
];
function angled(surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number, turn: number): Shape {
  const own = part(surface, x, y, z, wide, high, deep);
  return (place) => {
    const box = own(place);
    return { ...box, turn: box.turn.clone().multiply(box.turn.clone().setFromAxisAngle(new Vector3(0, 1, 0), turn)) };
  };
}
const cradles = [[24, 1.1], [13.6, 5.4], [2.8, 6.3], [-7.9, 6.3], [-18.4, 6.3], [-26.6, 1.1]].flatMap(([s, w]) => [
  part("granite", s, (HARD - 20.8) / 2, 0, 2.6, 4.2, 2.6),
  ...[-1, 1].map((side) => part("harbor_timber", s, (HARD - 17) / 2, side * (w + 0.5), 5.6, 8, 1.4)),
]);

const [x0, x1, z0, z1] = [-29.5, -6.5, -434.5, -414];
const slot = [-15.85, -12.15];
const gap = [-17.9, -10.2];
const house = [
  fixed("wet_flag", (x0 + x1) / 2, ROOF, (z1 + RAMP.from) / 2, x1 - x0, 25.2, z1 - RAMP.from),
  fixed("wet_flag", (x0 + slot[0]) / 2, ROOF, (z0 + RAMP.from) / 2, slot[0] - x0, 25.2, RAMP.from - z0),
  fixed("wet_flag", (slot[1] + x1) / 2, ROOF, (z0 + RAMP.from) / 2, x1 - slot[1], 25.2, RAMP.from - z0),
  fixed("brick_red", RAMP.x, ROOF - 2.2, (z0 + RAMP.from) / 2, 3.7, 23.6, RAMP.from - z0),
  // Parapets.
  fixed("granite", (x0 + gap[0]) / 2, ROOF + 0.72, z0 + 0.2, gap[0] - x0, 0.72, 0.5),
  fixed("granite", (gap[1] + x1) / 2, ROOF + 0.72, z0 + 0.2, x1 - gap[1], 0.72, 0.5),
  ...[x0 + 0.2, x1 - 0.2].map((x) => fixed("granite", x, ROOF + 0.72, (z0 + z1) / 2, 0.5, 0.72, z1 - z0)),
  fixed("granite", (x0 + x1) / 2, ROOF + 0.16, z1 - 0.18, x1 - x0, 0.3, 0.6),
  // The gantry over the end of the line.
  fixed("harbor_green", -13, 13.8, -425, 1.7, 12.6, 1.7),
  fixed("harbor_green", -14, 14.85, -425, 13.4, 1, 1.2),
  fixed("harbor_green", -7.3, 13.8, -425, 0.4, 12.6, 1.5),
  // The loading door and the pipe on the side towards the city, and the stores on the quay.
  fixed("harbor_green", -19.5, -4.7, z1 + 0.12, 7.6, 6.5, 0.24),
  fixed("ceramic", -11.4, -5.9, z1 + 0.62, 6.2, 0.8, 0.8),
  fixed("ceramic", -8.4, -5.9, z1 + 0.62, 0.8, 18.1, 0.8),
  fixed("brick_red", -8.59, -13.24, -435.35, 9.1, 9.6, 17.8),
  fixed("brick_red", 2.72, -17.84, -440.4, 3.4, 5, 7.7),
];

const [near, far] = [-453.8, -459];
const ramp = [
  ...[0, 1].flatMap((k) => [sloped(k, "plank", RAMP.x, 0, 3.8, 0.5), ...[-1, 1].map((s) => sloped(k, "harbor_iron", RAMP.x + s * 1.8, 1.27, 0.3, 1.3))]),
  // Its trestles. The last carries it over the hard.
  ...[-1, 1].flatMap((s) => [
    fixed("harbor_timber", RAMP.x + s * 1.7, -3.2, -443, 0.8, -3.2 - QUAY_TOP, 0.6),
    fixed("harbor_timber", s < 0 ? -16.1 : -12.5, -4.6, near, 1.1, -4.6 - HARD, 1.1),
    fixed("harbor_timber", s < 0 ? -16.6 : -11.1, -18.4, far, 1.1, 6.6, 1.2),
    fixed("granite", s < 0 ? -16.1 : -12.5, HARD + 1.2, near + 0.35, 2.7, 1.3, 2.7),
    fixed("granite", s < 0 ? -16.6 : -11.1, HARD + 1.2, far - 0.35, 2.6, 1.3, 2.6),
    fixed("harbor_timber", s < 0 ? -16.4 : -11.8, -19, (near + far) / 2 - 0.4, 0.8, 0.7, 8),
  ]),
];

/** The mole ends here, towards the ship, and the pier of the ferry runs out from it to the right. */
const EDGE = -447.5;
const PIER = { from: 3.1, to: 75, out: -455.9 };
const SHORE = { x: -86, out: -449 };
/** The steps down to the hard: where they start, how many, and how high and deep each is. */
const STEPS = { x: -4.9, count: 15, rise: 0.2, tread: 0.36, deep: 3.2 };
/** Bollards: x, z and size. */
const BOLLARDS = [
  [1.9, -445.5, 0.78], [5.8, -449, 0.76], [4.25, -454.9, 0.73], [3.55, -452.3, 0.65], ...[17.5, 30, 43, 57, 70].map((x) => [x, -454.8, 0.97]),
  [-22, -446.7, 0.97], [-29.8, -431, 0.97], [-29.8, -440, 0.97], [9.9, -430, 0.97], [9.9, -438, 0.97], ...[-430, -439].map((z) => [SHORE.x - 1, z, 1.1]),
  ...[-40, -51, -62, -73, 20, 32, 44, 56, 68].map((x) => [x, -424, 1.1]),
];
const quay = [
  fixed("setts", -10, QUAY_TOP, (EDGE - 425) / 2, 42, 6, -EDGE - 425),
  fixed("setts", (PIER.from + PIER.to) / 2, QUAY_TOP, (EDGE + PIER.out) / 2, PIER.to - PIER.from, 6, EDGE - PIER.out),
  fixed("setts", -100, QUAY_TOP, (SHORE.out - 425) / 2, 28, 6, -SHORE.out - 425),
  // A sea wall closes the basin towards the streets.
  fixed("granite", (SHORE.x - 31) / 2, QUAY_TOP + 0.03, -424.7, -31 - SHORE.x, 5, 0.72),
  fixed("granite", 43, QUAY_TOP + 0.03, -424.7, 64, 5, 0.72),
  // The landing and its steps, which are low enough to run up and down.
  fixed("granite", STEPS.x - 0.9, QUAY_TOP, EDGE - STEPS.deep / 2, 1.8, 4, STEPS.deep),
  ...Array.from({ length: STEPS.count }, (_, i) => fixed("granite", STEPS.x + STEPS.tread * (i + 0.5), QUAY_TOP - STEPS.rise * (i + 1), EDGE - STEPS.deep / 2, STEPS.tread, 3, STEPS.deep)),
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
  fixed("brick_red", -96.5, -11.5, -440, 13, 11.4, 13),
  fixed("ceramic", -105, -16.6, -429.9, 18, 2, 2),
  fixed("ceramic", -96.4, -16.6, -429.9, 2, 7.4, 2),
  ...gangway,
];

/** The jib of the crane, from its heel to the wheel at its tip. */
const JIB = [new Vector3(-23.2, 1.9, -472.5), new Vector3(-12.9, 9.8, -471)];

export const harbor: Place = {
  name: "harbor",
  area: [-112, 75, -600, -410],
  dug: [-129, 75, -470, -425],
  weather: "ebb",
  views: {
    landing: { stand: [-14, ROOF, -428], yaw: 0, pitch: -0.28, weather: "ebb" },
    quay: { stand: [-1.5, QUAY_TOP, -442], yaw: 0, pitch: 0.093, weather: "ebb" },
    "from-the-line": { stand: [-23, 24, -350], yaw: 0, pitch: -0.3, weather: "ebb" },
  },
  floors: [boxAt((x0 + x1) / 2, ROOF, (z0 + z1) / 2, x1 - x0, 25, z1 - z0)],
  shapes: {
    "harbor-ship": hull, "harbor-cradles": cradles, "harbor-ramp": ramp, "harbor-house": [...house, ...quay], "harbor-ferry": ferry, "harbor-shore": shore,
    "harbor-crate-1": crate(1.4, 0.8, 0.92), "harbor-crate-2": crate(1.05, 0.68, 0.86),
  },
  layOut(tools) {
    const { put, build, trim, hold, light, solid, vents, gather } = tools;
    for (const name of ["harbor-ship", "harbor-weed", "harbor-cradles"]) put(name, SHIP);
    put("harbor-ferry", { x: 6.3, y: QUAY_TOP, z: -453.6, turn: -1.047 });
    for (const name of ["harbor-house", "harbor-ramp", "harbor-shore"]) put(name, { x: 0, y: 0, z: 0 });
    for (const [kind, x, z, turn, scale, up = 0] of CRATES) put(`harbor-crate-${kind}`, { x, y: ROOF + up, z, turn, scale });
    for (const [x, z, scale] of BOLLARDS) put("harbor-bollard", { x, y: QUAY_TOP, z, turn: x, scale });
    layStones(tools);
    // Setts, in between the ones that stand close enough to be stones of their own.
    trim("setts_far", boxAt(-10, QUAY_TOP - 0.05, (EDGE - 425) / 2, 41.4, 0.5, -EDGE - 425.4), boxAt(39.05, QUAY_TOP - 0.05, (EDGE + PIER.out) / 2, 71.3, 0.5, 7.8), boxAt(-100, QUAY_TOP - 0.05, (SHORE.out - 425) / 2, 27.4, 0.5, -SHORE.out - 425.4));
    // Broad steps lead up to the mole from the street.
    for (let i = 0; i < 4; i++) build("granite", boxAt(2.4, GROUND + 0.4 * (i + 1), -424.7 + (3 - i) * 0.55, 17, 0.4 * (i + 1), 0.6));
    // The sand is solid in flat pieces, small enough that no edge between them stops a foot.
    const flat = (x: number, z: number, size: number) => solid.push(boxAt(x + size / 2, Math.max(sandAt(x + size / 2, z + size / 2), WATER - 0.4), z + size / 2, size, 3, size, "sand"));
    for (let x = BASIN[0]; x < BASIN[1]; x += 4)
      for (let z = BASIN[2]; z < BASIN[3]; z += 4) {
        const sloping = offHard(x + 2, z + 2) < 13;
        for (let i = 0; i < 4; i += sloping ? 1 : 4) for (let k = 0; k < 4; k += sloping ? 1 : 4) flat(x + i, z + k, sloping ? 1 : 4);
      }
    hold(JIB[0].clone().lerp(JIB[1], 0.45), JIB[1]);
    vents.push({ at: new Vector3(-53.2, 5, -489), size: 5, rise: 14 });
    light(8.4, QUAY_TOP + 1.9, -452.6, 11, AMBER, 1.3);
    light(-95.3, -18, -432, 12, AMBER, 1);
    light(-8.6, -19.2, -445.6, 8, AMBER, 0.8);
    gather(20, QUAY_TOP, -451.5);
    gather(-92, QUAY_TOP, -430);
  },
};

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
  paved("sett", "sett", [3.4, 16.5, PIER.out + 0.5, EDGE + 0.5], QUAY_TOP, 0.62, 0.36);
  const foot = -27.6;
  const runs: [number[], number[], [number, number]][] = [
    [[-31, EDGE], [-31, -425], [-1, 0]], [[STEPS.x - 1.8, EDGE], [-31, EDGE], [0, -1]], [[PIER.from, EDGE], [STEPS.x, EDGE], [0, -1]],
    [[PIER.from, PIER.out], [PIER.from, EDGE], [-1, 0]], [[PIER.to, PIER.out], [PIER.from, PIER.out], [0, -1]], [[11, EDGE], [PIER.to, EDGE], [0, 1]], [[11, -425], [11, EDGE], [1, 0]],
    [[-31, -425], [SHORE.x, -425], [0, -1]], [[SHORE.x, -425], [SHORE.x, SHORE.out], [1, 0]], [[SHORE.x, SHORE.out], [-114, SHORE.out], [0, -1]], [[75, -425], [11, -425], [0, -1]],
    // The side of the sea wall that looks at the streets.
    [[SHORE.x, -424.4], [-31, -424.4], [0, 1]], [[11, -424.4], [75, -424.4], [0, 1]],
  ];
  for (const [[ax, az], [bx, bz], out] of runs) {
    const far = Math.max(Math.abs(ax), Math.abs(bx)) > 31;
    wall("granite", [ax, az], [bx, bz], QUAY_TOP - 0.3, az === -424.4 ? GROUND : foot, out, far ? 1.9 : 0.95, far ? 0.8 : 0.5);
    if (az === -424.4) continue;
    coping("granite", [ax - out[0] * 0.3, az - out[1] * 0.3], [bx - out[0] * 0.3, bz - out[1] * 0.3], QUAY_TOP + 0.03, 0.72, 0.34, far ? 1.9 : 0.92);
    weed([ax, az], [bx, bz], -25.3, out, Math.hypot(bx - ax, bz - az) * (far ? 0.7 : 2.4), 1);
  }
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
      for (let k = 0; k < 10; k++) stone("sett", "brick_red", new Vector3(corner - s * 0.03, y, c + 0.235 * (k + (row % 2 ? 1 : 0.5))), face, along, [0.223, 0.066, 0.1]);
      for (let k = 0; k < 2; k++) stone("sett", "brick_red", new Vector3(corner - s * (0.11 + 0.235 * k), y, c + 0.03), new Vector3(0, 0, -1), new Vector3(1, 0, 0), [0.222, 0.066, 0.1]);
    }
  }
}
