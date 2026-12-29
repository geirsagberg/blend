// Wash Steps: a public laundry in the arches under the roof garden east of the leap. Pim swings through the hall below its floor.
import { Box3, Quaternion, Vector3 } from "three";
import { AMBER, PALE, GRATE, CITRUS, boxAt, matrixAt, random } from "../../world/place";
import { type Box, GROUND } from "../../world/level";
import { remember } from "../../world/past";
import type { Tools } from "../../world/city";
import type { Place } from "../place";
import { surfaces } from "./surfaces";
import { ringHolds } from "../../world/rings";

/** The garden on top, as x from and to, then z from and to, and its paving. */
const GARDEN = { x0: 30, x1: 50, z0: -141, z1: -115, top: 25, thick: 2.6 };
const CEILING = GARDEN.top - GARDEN.thick;
/** The tiles of the washrooms, and the hall under them. */
export const FLOOR = 13;
const UNDER = FLOOR - 0.9;
/** The opening in the garden, over the middle of the washrooms. */
export const OPENING = { x0: 35.1, x1: 46.4, z0: -137.6, z1: -127 };
/** The piers of the back, by x, and of the open side, by z. The middle bay of the back is wide enough to swing through. */
const FRONT = -117.5, BACK = -140;
const PIERS = [31.6, 37.4, 46.2];
const SIDE = [-126.5, -133.3, BACK];
const PIER = 1.6;
/** The corner towards the leap is cut off, from the first pier of the side to the one by the stair.
 * `out` points away from the building. */
const FROM = new Vector3(PIERS[0], 0, SIDE[0]), TO = new Vector3(PIERS[2], 0, FRONT);
const ACROSS = TO.clone().sub(FROM);
const OUT = new Vector3(ACROSS.z, 0, -ACROSS.x).normalize().negate();
const DIAGONAL = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-ACROSS.z, ACROSS.x));
/** A pier divides the corner into a narrow arch and a wide one, given in meters along it. A third arch stands in front of the stair. Pim swings through the wide one. */
const MID = 4.1;
const ARCHES = [[0.96, 3.5], [4.7, 16.19]];
/** Where the arches of both floors spring, and how high the wide and the narrow ones rise. */
const SPRINGS = [[CEILING, 16.4], [UNDER, 5.9]], RISE = { wide: 5, narrow: 1.9 };
/** The floors of two small washrooms between the stair and the outer corner. */
const ALCOVES = [0.65, 6.3];
/** How far the floor of the washrooms reaches out in front of the arch. */
const GALLERY = 5.5;
/** Where the truss runs into the crown of the arch. */
const TRUSS_END = new Vector3(38.45, 19.4, -122.25);
/** The middle of the hot water in each tub. */
export const TUBS = [-138.4, -136.2, -134, -131.8].map((z) => new Vector3(34.2, FLOOR + 0.72, z));
/** Three more tubs stand along the rail by the stair. */
export const RAIL_TUBS = [-127.5, -130.3, -133.1].map((z) => new Vector3(46.02, FLOOR + 0.72, z));
/** The beam under the washroom floor. Pom catches the end by the open side, so that the swing goes out through the middle arch. */
export const BEAM = { z: -130.5, x0: 32, x1: 36.2, y: UNDER - 0.9 };
/** The arm that hoists the sheets out over the edge of the garden, from its mast to its tip. */
export const HOIST = { mast: [34.2, -127], tip: [25, -111], y: 31 };
/** The stair runs back and forth along the far side in two lanes. */
export const LANES = [47.75, 49.45];
export const STAIR = { wide: 1.6, front: -116.7, back: -139.3, levels: [GARDEN.top, FLOOR, 0.65, -11.7, GROUND] };
/** The boiler house and the way in from the lane: fronts on the two sides of a house on the market street that nobody saw. */
const WORKS = { x0: 21, x1: 38.8, z0: -131.75, z1: -113.1, top: -7.5 };

/** The curve of an arch over a bay: how high it is above its spring, `t` from 0 to 1 across the bay. */
const crown = (t: number, wide: number, rise: number) => rise * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * Math.min(1, wide);

function arcade({ solid }: Tools, along: "x" | "z", at: number, from: number, to: number, spring: number, rise: number, top: number, thick: number) {
  const STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    const t = (i + 0.5) / STEPS;
    const low = spring + crown(t, to - from, rise);
    const middle = from + (to - from) * t, wide = (to - from) / STEPS;
    solid.push(along === "x" ? boxAt(middle, top, at, wide, top - low, thick) : boxAt(at, top, middle, thick, top - low, wide));
  }
}

function flight({ solid }: Tools, x: number, from: [y: number, z: number], to: [y: number, z: number]) {
  const [low, high] = from[0] < to[0] ? [from, to] : [to, from];
  const [rise, run] = [high[0] - low[0], high[1] - low[1]];
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(rise / run));
  const half = new Vector3(STAIR.wide / 2, 0.15, Math.hypot(rise, run) / 2);
  const middle = new Vector3(x, (low[0] + high[0]) / 2, (low[1] + high[1]) / 2);
  solid.push({ center: middle.clone().add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
  for (const s of [-1, 1]) solid.push({ center: middle.clone().add(new Vector3(s * (STAIR.wide / 2 - 0.04), 0.55, 0)), half: new Vector3(0.035, 0.52, half.z), turn, surface: "steel" });
}

function layOut(tools: Tools) {
  const { put, hold, lineUp, light, mark } = tools;
  const block = (surface: string, ...boxes: Box[]) => tools.solid.push(...boxes.map((box) => ({ ...box, surface })));
  put("wash-steps-rooms", { x: 0, y: 0, z: 0 });
  put("wash-steps-hall", { x: 0, y: 0, z: 0 });
  const { x0, x1, z0, z1, top, thick } = GARDEN;
  // The garden deck, around its opening and the head of the stair.
  const slab = (a: number, b: number, c: number, d: number) => block("terrace", boxAt((a + b) / 2, top, (c + d) / 2, b - a, thick, d - c));
  const well = { x0: LANES[1] - STAIR.wide / 2, z0: STAIR.back, z1: -127 };
  const O = OPENING;
  /** A slab along the wide arch, from `near` to `far` in front of it. */
  const slant = (surface: string, y: number, high: number, near: number, far: number, long = ACROSS.length()) => {
    const { x, z } = FROM.clone().addScaledVector(ACROSS, .5 * long / ACROSS.length()).addScaledVector(OUT, (near + far) / 2);
    block(surface, { ...boxAt(x, y, z, long, high, far - near), turn: DIAGONAL });
  };
  slab(x0, O.x0, z0, SIDE[0]);
  slab(O.x0, O.x1, z0, O.z0);
  slab(O.x0, O.x1, O.z1, SIDE[0]);
  slab(39.6, PIERS[2], SIDE[0], -121.7);
  slab(O.x1, well.x0, z0, SIDE[0]);
  slab(PIERS[2], well.x0, SIDE[0], z1);
  slant("terrace", top, thick, -4.3, 0.9);
  put("wash-steps-garden", { x: 0, y: 0, z: 0 });

  slab(well.x0, x1 + 0.4, z0, well.z0);
  slab(well.x0, x1 + 0.4, well.z1, z1);
  const guard = (x: number, z: number, w: number, d: number, y = FLOOR) => {
    for (const up of [.62, 1.1]) block("steel", boxAt(x, y + up, z, w, .075, d));
  };
  const diagonalGuard = (along: number, out: number, w: number, d: number, y = FLOOR) => {
    const { x, z } = FROM.clone().addScaledVector(ACROSS, along / ACROSS.length()).addScaledVector(OUT, out);
    block("steel", { ...boxAt(x, y + 1.1, z, w, 1.1, d), turn: DIAGONAL });
  };
  guard(30.13, -133.7, .09, 14.3, top);
  guard(51.82, -128, .09, 25.8, top);
  guard(41, -140.85, 21.7, .09, top);
  guard(49.1, -115.13, 5.6, .09, top);
  diagonalGuard(ACROSS.length() / 2, .8, ACROSS.length(), .09, top);
  for (const x of [34.97, 46.53]) guard(x, -132.3, .08, 10.9, top);
  for (const z of [-126.86, -137.74]) guard(40.75, z, 11.56, .08, top);
  for (const x of [48.52, 50.54]) guard(x, -133.06, .08, 12.36, top);
  guard(49.53, -126.88, 2.02, .08, top);
  put("solar-fan", { x: 41.6, y: top, z: -122.28, turn: Math.atan2(-40, 120) * 0.6, scale: 0.95 });
  const roll = random(341);
  for (const [x, z, scale] of [[31.7, -131, 1.1], [31.9, -136.5, 1.2], [48.4, -118, .9], [36, -139.1, .85], [44.1, -139.3, 1.75]]) put("tree", { x, y: top + .34, z, turn: x * z, scale });
  for (const [x, z, w, d] of [[31.65, -133, 2.15, 9.8], [35.6, -139.28, 5.7, 2.16], [44.1, -139.28, 3.7, 2.16], [48.44, -118, 2.9, 4.14], [47.03, -130.9, .56, 6]]) {
    block("soil", boxAt(x, top + .42, z, w, .42, d));
    for (let t = .5; t < Math.max(w, d); t += .63 + roll()*.46) {
      put(roll() < .3 ? "baths-bloom" : "bush", { x: x + (w > d ? t - w/2 : 0), y: top + .32, z: z + (w < d ? t - d/2 : 0), scale: .52 + roll()*.36, turn: roll()*6 });
    }
  }
  for (const [a, b] of [[2.7, 6.7], [8.8, 13.45]]) {
    const at = (along: number, out: number) => FROM.clone().addScaledVector(ACROSS, along / ACROSS.length()).addScaledVector(OUT, out);
    const { x, z } = at((a + b) / 2, -.04);
    block("soil", { ...boxAt(x, top + .42, z, b - a, .42, .98), turn: DIAGONAL });
    for (let t = a; t < b; t += .58) {
      const { x, z } = at(t, 0);
      put(roll() < .4 ? "baths-bloom" : "baths-shrub", { x, y: top + .34, z, scale: .78 + roll()*.33, turn: t });
      if (roll() > .49) {
        const lip = at(t, .97);
        put("baths-trail", { x: lip.x, z: lip.z, y: top + .2, scale: .57 + roll()*.6, turn: -.55 });
      }
    }
  }
  // The oldest creepers hang over the edge on both sides of the wide arch.
  for (const [d, scale] of [[.7, 1.15], [3.2, .95], [4.6, 1.3], [12.6, .9], [15.3, 1.35], [16.7, 1.1]]) {
    const { x, z } = FROM.clone().addScaledVector(ACROSS, d / ACROSS.length()).addScaledVector(OUT, .97);
    put("baths-trail", { x, z, y: top + .15, scale, turn: -.55 });
  }
  for (const [x, scale] of [[47.6, .9], [50.3, 1.2]]) put("baths-trail", { x, z: -114.95, y: top + .15, scale });
  for (const z of [-128.1, -129.4, -132.76, -133.7]) put("baths-trail", { x: O.x1, y: top, z, turn: -Math.PI / 2, scale: .7 + roll()*.49 });
  for (const [x, z, high] of [[31.4, -139.45, 1.86], [51.02, -119.7, 2.76], [51.02, -123.6, 2.76]]) {
    block("glazed", boxAt(x, top + high, z, 1.12, high, 1.12));
    tools.vents.push({ at: new Vector3(x, top + high - .25, z), size: x > 50 ? 2.9 : 2.1, rise: x > 50 ? 9 : 5 });
  }
  put("bench", { x: 40.74, y: top, z: -140.45 });

  // Piers from the ground up to the garden, with arches between them on two floors.
  const piers = [[PIERS[2], FRONT], ...PIERS.map((x) => [x, BACK]), ...SIDE.slice(0, 2).map((z) => [PIERS[0], z])];
  for (const [x, z] of piers) {
    const foot = x < WORKS.x1 && z > WORKS.z0 ? WORKS.top : GROUND;
    block("boards", boxAt(x, CEILING, z, PIER, CEILING - foot, PIER), boxAt(x, foot + 0.5, z, PIER + 0.8, 0.5, PIER + 0.8));
  }
  const bays = (list: number[]) => list.slice(1).map((b, i) => [Math.min(list[i], b) + PIER / 2, Math.max(list[i], b) - PIER / 2]);
  for (const [z, list] of [[BACK, PIERS]] as const) for (const [a, b] of bays(list)) {
    arcade(tools, "x", z, a, b, CEILING - 4.2, 3.4, CEILING, 1);
    arcade(tools, "x", z, a, b, UNDER - 4.6, 3.6, UNDER, 1);
  }
  for (const [a, b] of bays(SIDE)) {
    arcade(tools, "z", PIERS[0], a, b, CEILING - 4.2, 3.4, CEILING, 1);
    arcade(tools, "z", PIERS[0], a, b, UNDER - 4.6, 3.6, UNDER, 1);
  }
  // The arches towards the leap, on both floors.
  const along = (d: number, out = 0) => FROM.clone().addScaledVector(ACROSS, d / ACROSS.length()).addScaledVector(OUT, out);
  for (const [y, spring] of SPRINGS) for (const [a, b] of ARCHES) {
    const steps = b - a > 5 ? 16 : 6, rise = b - a > 5 ? RISE.wide : RISE.narrow;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps, low = spring + crown(t, b - a, rise);
      const { x, z } = along(a + t * (b - a));
      block("concrete", { ...boxAt(x, y, z, (b - a) / steps, y - low, 1.2), turn: DIAGONAL });
    }
  }
  arcade(tools, "x", -115.5, 47, 50.36, 16.4, RISE.narrow, CEILING, .84);
  const middle = along(MID);
  block("boards", { ...boxAt(middle.x, CEILING, middle.z, 1.2, CEILING - WORKS.top, 1.5), turn: DIAGONAL }, { ...boxAt(middle.x, WORKS.top + .5, middle.z, 1.9, .5, 2.2), turn: DIAGONAL },
    boxAt(51.16, CEILING, -115.36, 1.62, CEILING - GROUND, 1.32), boxAt(51.08, GROUND + 1.2, -115.33, 1.84, 1.2, 1.66));
  for (const pier of [FROM, middle, TO]) {
    for (const [out, y, high] of [[1.45, 9.6, 1.4], [2.25, 10.4, .8], [3.45, 11.2, .8], [5.4, 12.1, 1]]) {
      const { x, z } = pier.clone().addScaledVector(OUT, out / 2);
      block("boards", { ...boxAt(x, y, z, 1.22, high, out), turn: DIAGONAL });
    }
  }
  block("girder", { ...boxAt(TRUSS_END.x, CEILING, TRUSS_END.z, 2.1, CEILING - 19.05, 1.5), turn: DIAGONAL });
  // The far side is a wall, with the stair along it.
  put("wash-steps-stair", { x: 0, y: 0, z: 0 });
  block("brick", boxAt(51.18, top, -128, 1.56, top - GROUND, 26));
  for (const [i, y] of [GROUND, -11.7, .65, FLOOR].entries()) {
    for (let k = (3 - i) % 3; k < 6; k += 3) {
      const z = -[117.1, 121.3, 125.75, 130.25, 134.7, 138.9][k];
      remember(tools, { frame: matrixAt({ x: 51.96, y, z, turn: Math.PI / 2 }), room: 3.2, from: .45, high: 9, other: "brick" }, roll);
    }
  }
  for (const [z, y] of [[-140, 3.18], [-116, -9.24], [-140, 15.74], [-116, 15.74], [-140, -21.27]]) light(49.92, y, z, 8, AMBER, 1.85);
  for (const [z, y] of [[-121.3, 16], [-130.25, 16], [-134.7, 16], [-125.75, 6], [-130.25, -6], [-121.3, -15]]) tools.pool(50, y, z, 8, AMBER, 2.4);
  // The back of the washrooms.
  block("brick", boxAt(34.5, CEILING, BACK, 4.2, CEILING - FLOOR, 1.3), boxAt(31.6, CEILING, -136.65, 1.3, CEILING - FLOOR, 5.1));

  // The brick screen in the wide bay, around the door.
  block("brick", ...[39.3, 44.3].map((x) => boxAt(x < 42 ? (38.2 + x) / 2 : (x + 45.4) / 2, CEILING, -139.83, 1.1, CEILING - FLOOR, .56)));
  arcade(tools, "x", -139.83, 39.3, 44.3, 15.9, 1.6, CEILING, .56);

  // The two small washrooms beside the stair, each with a balcony and a door in the wall.
  put("wash-steps-alcoves", { x: 0, y: 0, z: 0 });
  for (const y of ALCOVES) {
    block("terrace", boxAt(48.7, y, -117.55, 3.5, .3, 4.9));
    block("boards", boxAt(48.68, y + 4.28, -119, 3.5, .2, 2.1));
    block("brick", boxAt(47.06, y + 4.1, -119.15, .24, 4.1, 1.5), boxAt(48.68, y + 4.1, -119.96, 3.44, 4.1, .24), ...[47.2, 50.17].map((x) => boxAt(x, y + 4.1, -118.2, .47, 4.1, .4)));
    arcade(tools, "x", -118.2, 47.43, 49.93, y + 1.9, 1.25, y + 4.1, .4);
    block("glaze", boxAt(48.35, y + .9, -119.28, 1.9, .9, 1));
    block("wood", boxAt(47.5, y + .5, -116.98, .75, .5, .58));
    guard(48.67, -115.2, 3.34, .08, y);
    guard(47, -115.93, .08, 1.46, y);
    light(48.7, y + 2.5, -117.9, 8, AMBER, 2.2);
  }

  // The washroom floor, and the gallery in front of it.
  const inner = LANES[0] - STAIR.wide / 2;
  const tiles = (a: number, b: number, c: number, d: number) => block("terrace", boxAt((a + b) / 2, FLOOR, (c + d) / 2, b - a, FLOOR - UNDER, d - c));
  tiles(x0 + 0.6, inner, z0, SIDE[0]);
  tiles(39.6, inner, SIDE[0], -121.7);
  tiles(43.5, inner, -121.7, -117.5);
  tiles(44.7, x1 + .4, STAIR.front, z1);
  // Stop the slab at the first descending tread, including the buried end of the diagonal.
  slant("terrace", FLOOR, FLOOR - UNDER, -4.3, 0, ACROSS.length() - 1.8);
  slant("terrace", FLOOR, FLOOR - UNDER, 0, GALLERY);
  put("wash-steps-paving", { x: 0, y: 0, z: 0 });
  guard(30.75, -129.9, .08, 5.2);
  guard(46.87, -128.75, .08, 21);
  guard(47.55, -115.14, 5.7, .08);
  guard(38.77, -140.8, 1.14, .08);
  guard(44.85, -140.8, 1.3, .08);
  for (const x of [39.39, 44.15]) guard(x, -140.08, .1, 1.45);
  diagonalGuard(1.25, 5.38, 2.5, .08);
  diagonalGuard((8 + ACROSS.length()) / 2, 5.38, ACROSS.length() - 8, .08);
  for (const along of [2.33, 8.17]) diagonalGuard(along, 4.64, .34, 1.5);
  diagonalGuard(.08, 3.1, .08, 4.55);
  diagonalGuard(ACROSS.length() - .08, 4.2, .08, 2.35);
  for (const [x, z] of [[35.7, -137.3], [35.7, -132.9], [43.5, -118], [38.1, -121.7]]) mark(GRATE, x, FLOOR, z, .44, .45, 0, true);
  // Tubs stand along the edges, and the middle stays open to the sky.
  put("wash-steps-laundry", { x: 0, y: 0, z: 0 });
  for (const { x, z } of TUBS) block("glaze", boxAt(x, FLOOR + .9, z, 1.9, .9, 1));
  for (const { x, z } of RAIL_TUBS) block("glaze", boxAt(x, FLOOR + .9, z, 1, .9, 1.9));
  block("wood", boxAt(46.28, 13.9, -123.4, .8, .9, 2.78));
  block("girder", boxAt(33, 14.3, -128.4, .74, 1.3, 1.48), { ...boxAt(42.1, 14.3, -115.64, 1.48, 1.3, .74), turn: DIAGONAL });
  for (const [x, y, z, h] of [[32.2, 13, -130, .5], [43.52, 13, -116.7, .45], [36.3, 13, -138.5, .5], [50, .65, -140.58, .7], [50, -11.7, -115.39, .5], [46.33, GROUND, -138.65, .5]]) block("wood", boxAt(x, y + h, z, .75, h, .58));
  // The mop bucket, the rinse tub with its stool, and the drying horse out on the floor.
  block("wood", boxAt(36.75, FLOOR + .44, -134.2, .5, .44, .42), boxAt(44.3, FLOOR + .42, -133.9, .9, .42, .9), boxAt(43.55, FLOOR + .36, -133.3, .3, .36, .3),
    { ...boxAt(42.9, FLOOR + 1.22, -127.6, 1.5, 1.22, .6), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), .35) });
  put("baths-hamper", { x: 44, y: FLOOR, z: -119.2, turn: -.83 });
  put("baths-hamper", { x: 36.7, y: FLOOR, z: -130.1, turn: .43 });
  mark(CITRUS, 45.26, 14.54, FRONT, .42, .51, -Math.PI / 2);
  tools.meet("bather", new Vector3(45, FLOOR, -127.1), new Vector3(43, FLOOR, -120));
  tools.meet("docker", new Vector3(44.95, FLOOR, -132.4), new Vector3(46, FLOOR, -130.3));
  tools.stroll(new Vector3(36.5, FLOOR, -136.7), new Vector3(41.6, FLOOR, -123), .32);


  // The beam under the floor, and what the truss ends on.
  block("girder", boxAt((BEAM.x0 + inner) / 2, UNDER, BEAM.z, inner - BEAM.x0, 0.9, 0.5));
  hold(new Vector3(BEAM.x0 + 1, BEAM.y, BEAM.z), new Vector3(BEAM.x1 - 0.6, BEAM.y, BEAM.z));
  const [a, b] = [new Vector3(29.43, 19.4, -114.93), TRUSS_END.clone()];
  lineUp("beam-bay", a, b);
  lineUp("tray-bay", a.clone().setY(21.2), b.clone().setY(21.2));
  hold(a, b);

  const [m, t] = [HOIST.mast, HOIST.tip].map(([x, z]) => new Vector3(x, HOIST.y, z));
  put("wash-steps-hoist", { x: 0, y: 0, z: 0 });
  block("girder", boxAt(30.86, 15.4, -124.84, .15, 2.4, .15));
  block("girder", boxAt(m.x, HOIST.y + 1.6, m.z, 0.34, HOIST.y + 1.6 - top, 0.34));
  const way = t.clone().sub(m);
  block("girder", { ...boxAt((m.x + t.x) / 2, HOIST.y + 0.3, (m.z + t.z) / 2, way.length(), 0.3, 0.2), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-way.z, way.x)) });
  hold(t.clone().lerp(m, 0.03), t.clone().lerp(m, 0.3));

  // Flights from the garden through the washrooms to the lane.
  const { front, back, levels } = STAIR;
  flight(tools, LANES[1], [levels[0], back], [levels[1], front]);
  flight(tools, LANES[0], [levels[1], front], [levels[2], back]);
  flight(tools, LANES[1], [levels[2], back], [levels[3], front]);
  flight(tools, LANES[0], [levels[3], front], [levels[4], back]);
  for (const [y, z] of [[levels[2], z0 + .85], [levels[3], z1 - .85]]) {
    block("slab", boxAt((inner + 50.4) / 2, y, z, 50.4 - inner, .3, 1.7));
    guard(47, z, .08, 1.6, y);
    guard(48.7, z + (z < -128 ? -.75 : .75), 3.4, .08, y);
  }

  // The boiler house, with the coal and the way in from the lane.
  const { x0: w0, x1: w1, z0: v0, z1: v1, top: roof } = WORKS;
  put("wash-steps-works", { x: 0, y: 0, z: 0 });
  put("wash-steps-mains", { x: 0, y: 0, z: 0 });
  block("brick", boxAt((w0 + w1) / 2, roof, (v0 + v1) / 2, w1 - w0, roof - GROUND, v1 - v0),
    // The corner of the south front stands past the face of the house behind it.
    boxAt(20.75, roof, -131.4, 0.5, roof - GROUND, 0.7),
    boxAt(22.53, 5.85, -126.68, 1.98, 13.35, 1.98), boxAt(22.53, roof + .64, -126.68, 2.73, .64, 2.73));
  block("steel", boxAt(25.4, GROUND + .96, -132.5, 2.92, .96, 1.32));
  // The wide main from the boilers, with its bend, and the one at the outer corner.
  block("glazed", boxAt(31.25, 1.6, -123.95, 1.2, 1.6 - roof, 1.2), boxAt(29.72, 24.3, -125.5, 1.2, 21.2, 1.2), boxAt(51.1, 15.1, -113.85, .96, 15.1 - GROUND, .96),
    { ...boxAt(30.48, 3.3, -124.72, 2.4, 1.9, 1.2), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4) });
  block("glazed", boxAt(29.6, GARDEN.top - 1, -133.3, .82, GARDEN.top - 1 - GROUND, .82), boxAt(30.6, GARDEN.top - 1, -133.3, 1.6, .82, .82));
  tools.vents.push({ at: new Vector3(22.53, 5.85, -126.68), size: 2.2, rise: 7 });
  // Its ring, which `works` in the model draws. It runs into the corner pier, where there is nothing to hold.
  tools.holds.push(...ringHolds({ x: 22.53, z: -126.68, top: 5.85, radius: .99 }, 4.4, 1.9, tools.nextBeam()).filter(({ point }) => point.x < 22.95 || point.z > -126.95));
  put("baths-hamper", { x: 34.3, y: GROUND, z: -132.45, turn: .1 });
  put("baths-shrub", { x: 39.55, y: GROUND + .62, z: -132.5, scale: .62, turn: 1.2 });
  put("baths-bloom", { x: 39.55, y: GROUND + .66, z: -132.5, scale: .6 });
  block("wood", boxAt(39.55, GROUND + .74, -132.5, 1, .74, 1));
  for (const [x, z] of [[39.4, -114.3], [39.4, -126.8], [34.7, -132.35], [27, -132.35]]) light(x, GROUND + 2.63, z, 11, AMBER, 2.3);
  for (const z of [-116.36, -127.7]) mark(GRATE, 39.3, GROUND + .01, z, .54, .54, 0, true);

  put("entry-home-1", { x: 45.39, y: FLOOR, z: FRONT, turn: -Math.PI / 2, scale: .94 });
  for (const [x, y, z] of [[44.84, 15.74, FRONT], [37.4, 16.15, -138.64], [32.96, 15.94, -133.3], [31.6, 16.32, -125.14], [44.84, 16.2, BACK], [44.84, 7.24, FRONT], [32.96, 7.12, -133.3], [37.4, 7.1, -138.64], [44.84, -20.6, BACK]]) light(x, y, z, 10, AMBER, x < 38 ? 1.25 : 2.3);
  tools.pool(34.7, 16, -137.8, 8, AMBER, 2);
  // The hanging lamps inside the arches.
  for (const d of [2.3, 7.4, 13.6]) {
    const { x, z } = along(d, -1.5);
    light(x, 18.3, z, 13, AMBER, 2.4);
  }
  light(48.7, 17.9, -117.2, 9, AMBER, 2.2);
  // The lanterns on the front of the piers.
  for (const [d, y] of [[0, 15.7], [MID, 15.7], [MID, 3.6], [ACROSS.length(), 3.6]]) {
    const { x, z } = along(d, 1.5);
    light(x, y, z, 10, AMBER, 1.8);
  }
  light(40, 9.5, -122, 16, AMBER, 1.2);
  light(40, 9.5, -136, 16, AMBER, 1.2);
  light(48.5, 4, -138, 12, PALE, 1);
  light(48.5, -8, -117, 12, PALE, 1);
}

export const washSteps: Place = {
  name: "wash-steps",
  surfaces,
  area: [20, 51, -142, -111.7],
  views: {
    walk: { stand: [42, FLOOR, -120], yaw: -0.25, pitch: 0.2, weather: "dusk", painting: "wash-steps/walk.webp" },
    hall: { stand: [19, 20, -92], yaw: -0.52, pitch: -0.05, weather: "dusk", painting: "wash-steps/hall.webp" },
    lane: { stand: [42.6, GROUND, -145.5], yaw: 2.65, pitch: 0.5, weather: "harvest", painting: "wash-steps/lane.webp" },
  },
  weather: "harvest",
  washing: { tubs: [...TUBS, ...RAIL_TUBS], sheets: [new Vector3(29, 18, -122), new Vector3(29.4, 24, -125.2)] },
  clears: new Box3(new Vector3(GARDEN.x0 - 0.1, GROUND - 4, GARDEN.z0 - 0.1), new Vector3(GARDEN.x1 + 0.1, 45, GARDEN.z1 + 0.1)),
  floors: [boxAt((WORKS.x0 + WORKS.x1) / 2, WORKS.top, (WORKS.z0 + WORKS.z1) / 2, WORKS.x1 - WORKS.x0, 16, WORKS.z1 - WORKS.z0)],
  layOut,
};
