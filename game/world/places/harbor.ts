// The harbor at low tide: the orchard line ends on a fruit house, from where a ramp leads aboard a ship on timber cradles. The numbers
// match `models/places/harbor.py`. Apart from the ship and its cradles, the models stand where they belong on the map.
import { MathUtils, Vector3 } from "three";
import { WATER } from "../level";
import { AMBER, boxAt } from "../place";
import { type Shape, part } from "../shapes";
import type { Place } from ".";

const ROOF = 1.2;
const QUAY_TOP = -23.2;
const HARD = -26.2;
const DECK = -9.6;
const FORE = -6.6;
/** Where the ship lies, and the turn that points its bow to the right. */
const SHIP = { x: -29.8, y: 0, z: -514, turn: -0.3805 };
/** The sand and the water in the basin: x from and to, then z from and to. */
export const BASIN = [-114, 75, -590, -425] as const;

const { smoothstep } = MathUtils;
/** Gentle swells without a pattern the eye can find. */
const swell = (x: number, z: number) =>
  Math.sin(x * 0.11 + 2.1 * Math.sin(z * 0.047 + 1)) * Math.sin(z * 0.17 + 1.7 * Math.sin(x * 0.061)) + 0.5 * Math.sin(x * 0.29 + z * 0.13 + 1.3 * Math.sin(z * 0.11)) * Math.sin(z * 0.37 - x * 0.09);
/** The way water runs out of the sand, as points on the map. */
const CREEKS = [
  [[24, -470], [12, -481], [6, -488], [2.4, -491.7], [5.4, -495.2], [2.5, -499.2], [-1.6, -506], [3, -517], [-2, -535]],
  [[-33, -432], [-44, -441], [-38, -450], [-52, -458], [-47, -468], [-62, -480], [-68, -500], [-64, -522], [-78, -545], [-70, -575]],
  [[-84, -436], [-70, -441], [-66, -451], [-76, -462], [-72, -474], [-78, -486], [-90, -500], [-86, -520]],
  [[-52, -458], [-66, -451]],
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
/** How high the sand lies. Beyond the ship and in the creeks it dips under the water. */
export function sandAt(x: number, z: number) {
  // To the right the basin holds water, with banks near the houses.
  const pool = smoothstep(x, 6, 20) * smoothstep(-z, 430, 462);
  const shore = -506 + Math.min(0, x + 4) * 0.92;
  const out = Math.max(0, shore - z);
  const bank = swell(x, z);
  let y = -26.36 + 0.24 * bank - 0.045 * out - pool * (0.75 - 0.35 * bank) - 0.5 * smoothstep(-x, 86, 100) * smoothstep(-z, 486, 500);
  y -= 0.95 * (1 - smoothstep(nearCreek(x, z), 0.1, 2.2)) * (1 - smoothstep(-z, 545, 585));
  return y;
}

/** A solid part of a model that stands where it belongs, written like `boxAt`. */
const fixed = (surface: string, x: number, top: number, z: number, wide: number, high: number, deep: number): Shape => () => boxAt(x, top, z, wide, high, deep, surface);
const RAMP = { x: -14, from: -430.5, to: -500.2, flat: -461, foot: -9.57 };
const FALL = (ROOF - RAMP.foot) / (RAMP.from - RAMP.flat);
/** A long box that follows the ramp, `up` above its planks. */
const sloped = (x: number, up: number, wide: number, high: number) => {
  const run = RAMP.from - RAMP.flat;
  return part("stair", x, (ROOF + RAMP.foot) / 2 + up - high / 2, RAMP.from - run / 2, wide, high, run * Math.hypot(1, FALL), -Math.atan(FALL));
};
const GANGWAY = [new Vector3(-86.6, QUAY_TOP, -474), new Vector3(-51.4, -9.55, -514.6)];
/** The gangway climbs across the map, so its floor is a row of short steps. */
const gangway = Array.from({ length: 60 }, (_, i) => {
  const { x, y, z } = GANGWAY[0].clone().lerp(GANGWAY[1], (i + 0.5) / 60);
  return fixed("plank", x, y, z, 1.4, 0.3, 2.2);
});

const hull = [
  // The deck in stretches that follow the plating: from, to, half as wide.
  ...[[-34.4, -31, 3.6], [-31, -27, 6.2], [-27, 21.7, 7.45]].map(([a, b, half]) => part("plank", (a + b) / 2, DECK - 2, 0, b - a, 4, half * 2)),
  ...[[21.7, 25, 6.4], [25, 28.5, 5.2], [28.5, 31.5, 3.6], [31.5, 34.2, 1.8]].map(([a, b, half]) => part("plank", (a + b) / 2, FORE - 3, 0, b - a, 6, half * 2)),
  part("hull", -1, -15.5, 0, 52, 9, 13),
  part("hull", -1, -20.8, 0, 46, 2.4, 6),
  // Rails, with the gates open.
  part("iron", -1.3, DECK + 0.6, 7.45, 37.8, 1.2, 0.12),
  part("iron", -4.9, DECK + 0.6, -7.45, 53, 1.2, 0.12),
  ...[-1, 1].flatMap((s) => [[23.3, 6.3, 3.4, 0.2], [26.7, 5.2, 3.6, 0.38], [30, 3.4, 3.4, 0.62]].map(([x, z, wide, turn]) => angled("iron", x, FORE + 0.6, z * s, wide, 1.2, 0.12, turn * s))),
  // The house, the bridge and the funnel.
  part("cream_paint", -22.4, DECK + 1.3, 0, 9.4, 2.6, 8.6),
  part("cream_paint", -20.7, DECK + 3.9, 0, 5, 2.6, 7),
  part("buff", -25.4, DECK + 5.6, 0, 2.4, 6.2, 2.4),
  // The mast, the hatch, the winch and the crane on its foot.
  part("iron", -9.6, DECK + 8.6, 0, 0.5, 17.2, 0.5),
  part("timber", -3.2, DECK + 0.47, 0, 7.6, 0.95, 5.1),
  part("soot", -12.6, DECK + 0.6, 0, 1.3, 1.2, 1.9),
  part("soot", 7.1, DECK + 2.4, -0.7, 2.9, 4.8, 2.9),
  part("iron", 27.6, FORE + 0.6, 0, 1.4, 1.2, 3),
];
function angled(surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number, turn: number): Shape {
  const own = part(surface, x, y, z, wide, high, deep);
  return (place) => {
    const box = own(place);
    return { ...box, turn: box.turn.clone().multiply(box.turn.clone().setFromAxisAngle(new Vector3(0, 1, 0), turn)) };
  };
}
const cradles = [[24, 1.1], [13.6, 5.4], [2.8, 6.3], [-7.9, 6.3], [-18.4, 6.3], [-26.6, 1.1]].flatMap(([s, w]) => [
  part("granite", s, (HARD - 22.4) / 2, 0, 2.6, 3.8, 2.6),
  ...[-1, 1].map((side) => part("timber", s, (HARD - 19.5) / 2, side * (w + 0.5), 5.6, 6.7, 1.4)),
]);

const [x0, x1, z0, z1] = [-29.5, -6.5, -434.5, -414];
const slot = [-15.85, -12.15];
const house = [
  fixed("wet_flag", (x0 + x1) / 2, ROOF, (z1 + RAMP.from) / 2, x1 - x0, 25.2, z1 - RAMP.from),
  fixed("wet_flag", (x0 + slot[0]) / 2, ROOF, (z0 + RAMP.from) / 2, slot[0] - x0, 25.2, RAMP.from - z0),
  fixed("wet_flag", (slot[1] + x1) / 2, ROOF, (z0 + RAMP.from) / 2, x1 - slot[1], 25.2, RAMP.from - z0),
  fixed("brick_red", RAMP.x, ROOF - 2.2, (z0 + RAMP.from) / 2, 3.7, 23.6, RAMP.from - z0),
  // Parapets.
  fixed("granite", (x0 + slot[0]) / 2, ROOF + 0.72, z0 + 0.2, slot[0] - x0, 0.72, 0.5),
  fixed("granite", (slot[1] + x1) / 2, ROOF + 0.72, z0 + 0.2, x1 - slot[1], 0.72, 0.5),
  ...[x0 + 0.2, x1 - 0.2].map((x) => fixed("granite", x, ROOF + 0.72, (z0 + z1) / 2, 0.5, 0.72, z1 - z0)),
  fixed("granite", (x0 + x1) / 2, ROOF + 0.16, z1 - 0.18, x1 - x0, 0.3, 0.6),
  // The gantry over the end of the line.
  fixed("harbor_green", -13, 13.8, -425, 1.7, 12.6, 1.7),
  fixed("harbor_green", -14, 14.85, -425, 13.4, 1, 1.2),
  fixed("harbor_green", -7.3, 13.8, -425, 0.4, 12.6, 1.5),
  // Crates: x, z, how high, how wide, how deep.
  ...[[-18.35, -432.9, 0.68, 1.05, 0.85], [-9.95, -431.35, 0.82, 1.4, 0.95], [-10.75, -432.35, 0.54, 0.9, 0.75], [-9.42, -433.25, 0.98, 1.2, 0.85], [-15.3, -427.2, 0.82, 1.2, 0.9], [-27.4, -431.4, 0.8, 0.95, 1.3], [-26.6, -429.9, 0.8, 0.9, 1.2]]
    .map(([x, z, high, wide, deep]) => fixed("pine_board", x, ROOF + high, z, wide, high, deep)),
  // The loading door and the pipe on the side towards the city, and the stores on the quay.
  fixed("harbor_green", -19.5, -4.7, z1 + 0.12, 7.6, 6.5, 0.24),
  fixed("ceramic", -11.4, -5.9, z1 + 0.62, 6.2, 0.8, 0.8),
  fixed("ceramic", -8.4, -5.9, z1 + 0.62, 0.8, 18.1, 0.8),
  fixed("brick_red", -7.09, -14.44, -470.35, 9.1, 9.6, 17.8),
  fixed("brick_red", 4.22, -19.14, -475.4, 3.4, 4.9, 7.7),
];

const [near, far] = [-488.8, -494];
const ramp = [
  sloped(RAMP.x, 0, 3.9, 0.5),
  fixed("plank", RAMP.x, RAMP.foot, (RAMP.flat + RAMP.to) / 2, 3.6, 0.6, RAMP.flat - RAMP.to),
  ...[-1, 1].map((s) => sloped(RAMP.x + s * 1.72, 1.27, 0.3, 1.3)),
  ...[-1, 1].map((s) => fixed("iron", RAMP.x + s * 1.72, RAMP.foot + 1.25, (RAMP.flat + RAMP.to) / 2, 0.12, 1.25, RAMP.flat - RAMP.to)),
  // Its trestles. The last carries the bridge over the hard.
  ...[-1, 1].flatMap((s) => [
    ...[[-446, -4.9], [-459.5, -9.3], [-474, -9.7]].map(([z, top]) => fixed("timber", RAMP.x + s * 1.7, top, z, 0.8, top + 23.2, 0.6)),
    fixed("timber", s < 0 ? -16.1 : -12.5, -9.7, near, 1.1, 16.5, 1.1),
    fixed("timber", s < 0 ? -16.6 : -11.1, -19.6, far, 1.1, 6.6, 1.2),
    fixed("granite", s < 0 ? -16.1 : -12.5, HARD + 1.2, near + 0.35, 2.7, 1.3, 2.7),
    fixed("granite", s < 0 ? -16.6 : -11.1, HARD + 1.2, far - 0.35, 2.6, 1.3, 2.6),
    fixed("timber", s < 0 ? -16.4 : -11.8, -20.2, (near + far) / 2 - 0.4, 0.8, 0.7, 8),
  ]),
];

const EDGE = -482.5;
const quay = [
  fixed("setts", -10, QUAY_TOP, (EDGE - 425) / 2, 42, 6, -EDGE - 425),
  fixed("setts", 39.8, QUAY_TOP, (EDGE - 490.9) / 2, 70.4, 6, 8.4),
  fixed("setts", -100, QUAY_TOP, -454.5, 28, 6, 59),
  // The landing and its steps, which are low enough to run up and down.
  fixed("granite", -4.3, QUAY_TOP, EDGE - 1.6, 1.8, 4, 3.2),
  ...Array.from({ length: 15 }, (_, i) => fixed("granite", -3.4 + 0.36 * (i + 0.5), QUAY_TOP - 0.2 * (i + 1), EDGE - 1.6, 0.36, 3, 3.2)),
  part("granite", -0.8, -24.6, EDGE - 3.25, 5.4, 0.5, 0.45),
  // Bollards: x, z and size.
  ...[[3.4, -480.5, 0.72], [7.3, -484, 0.7], [5.75, -489.9, 0.68], [5.05, -487.3, 0.6], [17.5, -483.3, 0.9], [30, -489.8, 0.9], [43, -489.8, 0.9], [57, -489.8, 0.9], [70, -489.8, 0.9], [-22, -481.7, 0.9], [-29.8, -440, 0.9], [-29.8, -462, 0.9], [9.9, -436, 0.9], [9.9, -458, 0.9]]
    .map(([x, z, size]) => fixed("iron", x, QUAY_TOP + 1.1 * size, z, 0.75 * size, 1.1 * size, 0.75 * size)),
];
const ferry = [
  part("harbor_green", 2.05, 1.15, -2.6, 2.5, 2.3, 0.1),
  part("harbor_green", 3.3, 1.15, -1.3, 0.1, 2.3, 2.6),
  ...[[0, 0], [0.8, 0], [0, -2.6]].map(([x, z]) => part("harbor_green", x, 1.15, z, 0.16, 2.3, 0.16)),
  part("harbor_green", 1.65, 2.65, -1.3, 3.8, 0.7, 3),
  part("pine_board", 2.05, 0.24, -2, 1.6, 0.48, 0.5),
];
const shore = [
  fixed("brick_red", -96.5, -12.6, -462.5, 13, 11.4, 13),
  fixed("ceramic", -105, -16.6, -452.4, 18, 2, 2),
  fixed("ceramic", -96.4, -16.6, -452.4, 2, 7.4, 2),
  ...gangway,
];

/** The jib of the crane, from its heel to the wheel at its tip. */
const JIB = [new Vector3(-22, -4.8, -512), new Vector3(-12.6, 10.6, -511.6)];

export const harbor: Place = {
  name: "harbor",
  area: [-112, 75, -600, -410],
  dug: [-86, 75, -470, -425],
  weather: "ebb",
  views: {
    landing: { stand: [-14, ROOF, -428], yaw: 0, pitch: -0.27, weather: "ebb" },
    quay: { stand: [0, QUAY_TOP, -477], yaw: 0, pitch: 0.093, weather: "ebb" },
    "from-the-line": { stand: [-23, 24, -350], yaw: 0, pitch: -0.3, weather: "ebb" },
  },
  floors: [boxAt((x0 + x1) / 2, ROOF, (z0 + z1) / 2, x1 - x0, 25, z1 - z0)],
  shapes: { "harbor-ship": hull, "harbor-cradles": cradles, "harbor-ramp": ramp, "harbor-house": house, "harbor-quay": quay, "harbor-ferry": ferry, "harbor-shore": shore },
  layOut({ put, build, trim, hold, light, solid, vents, gather }) {
    put("harbor-ship", SHIP);
    put("harbor-cradles", SHIP);
    put("harbor-ferry", { x: 7.6, y: QUAY_TOP, z: -488.6, turn: -1.047 });
    for (const name of ["harbor-house", "harbor-ramp", "harbor-quay", "harbor-shore"]) put(name, { x: 0, y: 0, z: 0 });
    // Setts, in between the ones that stand close enough to be stones of their own.
    trim("setts_far", boxAt(-10, QUAY_TOP - 0.03, -453.5, 41.4, 0.5, 56.4), boxAt(45.7, QUAY_TOP - 0.03, (EDGE - 490.9) / 2, 58.3, 0.5, 7.8), boxAt(-100, QUAY_TOP - 0.03, -454.5, 27.4, 0.5, 58.4));
    build("setts_far", boxAt(-22, HARD - 0.3, -505, 48, 3, 34));
    // The sand is solid in flat pieces, small enough that no edge between them stops a foot.
    const size = 4;
    for (let x = BASIN[0]; x < BASIN[1]; x += size)
      for (let z = BASIN[2]; z < BASIN[3]; z += size) solid.push(boxAt(x + size / 2, Math.max(sandAt(x + size / 2, z + size / 2), WATER - 0.4), z + size / 2, size, 3, size, "sand"));
    hold(JIB[0].clone().lerp(JIB[1], 0.52), JIB[1]);
    vents.push({ at: new Vector3(-54.5, 0, -523.5), size: 5, rise: 14 });
    light(9.7, QUAY_TOP + 1.9, -487.6, 8, AMBER, 0.5);
    light(-95.3, -19, -454.5, 12, AMBER, 1);
    light(-7.1, -20.4, -480.6, 8, AMBER, 0.8);
    gather(20, QUAY_TOP, -486.5);
    gather(-92, QUAY_TOP, -446);
  },
};
