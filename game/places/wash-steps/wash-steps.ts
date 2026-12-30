// Wash Steps: a public laundry in the arches under the roof garden east of the leap. A porch opens onto a hall under the garden, with the washroom at its back. Pim swings through the hall below its floor.
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import { AMBER, PALE, GRATE, CITRUS, boxAt, matrixAt, random } from "../../world/place";
import { type Box, GROUND } from "../../world/level";
import type { Tools } from "../../world/city";
import type { Place } from "../place";
import { surfaces } from "./surfaces";
import { type Shape, part } from "../../world/shapes";
import { ringHolds } from "../../world/rings";
import { RIBS, SAIL_SHAPES, holdRib } from "../../world/sails";

/** The garden on top, as x from and to, then z from and to, and its paving. */
const GARDEN = { x0: 30, x1: 50, z0: -141, z1: -115, top: 25, thick: 2.6 };
const CEILING = GARDEN.top - GARDEN.thick;
/** The tiles of the washrooms, and the hall under them. */
export const FLOOR = 13;
const UNDER = FLOOR - 0.9;
/** The opening in the garden, over the hall and the roof of the washroom. */
export const OPENING = { x0: 35.1, x1: 48.4, z0: -136.9, z1: -127 };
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
/** A pier divides the corner under the washing floor into a narrow arch and a wide one, given in meters along it. Pim swings through the wide one.
 * Above the floor only the narrow one stands, and the covered walk takes the place of the other. */
const MID = 4.1;
const ARCHES = [[0.96, 3.5], [4.7, 16.19]];
/** Where the arches of both floors spring, and how high the wide and the narrow ones rise. */
const SPRINGS = [{ top: CEILING, spring: 16.4, bays: ARCHES.slice(0, 1) }, { top: UNDER, spring: 5.9, bays: ARCHES }], RISE = { wide: 5, narrow: 1.9 };
/** The floors of two small washrooms between the stair and the outer corner. */
const ALCOVES = [0.65, 6.3];
/** The arcade between the porch and the hall. Its piers stand on a beam under the floor. */
const ARCADE = -126.5;
/** The edges of the porch and of the landing that runs from it over the city. */
const PORCH = { x0: 40.5, z1: -115 }, LANDING = { x0: 30.6, z1: -121.9 };
/** The front of the washroom, and the top of its roof. */
export const WASHROOM = { front: -133.02, back: -139.55, east: 46.6, roof: 18.4 };
/** The open bay in the front of the washroom and the gate at its back, by the middle and the width. */
export const BAY = { x: 39.5, wide: 3.5 }, GATE = { x: 40.2, wide: 3.4 };
/** The windows of the washing area. Pim sees through all of them. `along` is the way the wall runs and `at` where the glass is in it.
 * wash_steps.py has the same numbers. */
export type Window = { along: "x" | "z"; at: number; middle: number; wide: number; sill: number; spring: number; rise: number };
const pane = (along: "x" | "z", at: number, rise = .95) => ([middle, wide, up = rise]: number[]): Window => ({ along, at, middle, wide, sill: 14.15, spring: 16.2, rise: up });
export const WINDOWS: Window[] = [
  ...[[33.95, 2.1, 1.05], [36.35, 1.4, .7]].map(pane("x", -133.17)),
  ...[[34.5, 2.6, 1.3], [43.7, 1.9]].map(pane("x", -139.7)),
  ...[[-128.65, 1.9], [-131.15, 1.9], [-136.65, 2.9, 1.45]].map(pane("z", 31.73)),
];
/** The railings of the washing floor, from and to on the map. wash_steps.py draws them. */
const RAILS = [[30.75, -125.6, 30.75, -122.05], [30.75, -122.05, 40.65, -122.05], [40.65, -122.05, 40.65, -115.14], [40.65, -115.14, 50.4, -115.14], [46.87, -118.35, 46.87, -125.65], [48.7, -116.75, 50.3, -116.75], [42, -140.8, 45.5, -140.8]];
/** The covered walk in front of the porch: its pier, its roof, and the two arches by the middle, the width and the rise. One opens to the city and one to the leap.
 * wash_steps.py has the same numbers. */
export const WALK = { x: 35.1, z: -117.1, under: 21.7, roof: 22.4, spring: 16.4, city: { middle: -120.625, wide: 5.65, rise: 3.6 }, leap: { middle: 40.6, wide: 9.6, rise: 4.3 } };
/** The middle of the hot water in each tub: two in the hall under the windows, and four along the sides of the washroom. */
export const HALL_TUBS = [33.6, 36.35].map((x) => new Vector3(x, FLOOR + 0.72, -132.45));
export const ROOM_TUBS = [32.98, 46.05].flatMap((x) => [-135.4, -137.8].map((z) => new Vector3(x, FLOOR + 0.72, z)));
/** The beam under the washroom floor. Pom catches the end by the open side, so that the swing goes out through the middle arch. */
export const BEAM = { z: -130.5, x0: 32, x1: 36.2, y: UNDER - 0.9 };
/** The arm that hoists the sheets out over the edge of the garden, from its mast to its tip. */
export const HOIST = { mast: [34.2, -127], tip: [25, -111], y: 31 };
/** The stair down to the lane runs back and forth along the far side in two lanes. */
export const LANES = [47.75, 49.45];
export const STAIR = { wide: 1.6, front: -116.7, back: -139.3, levels: [FLOOR, 0.65, -11.7, GROUND] };
/** The way up to the garden: a broad flight from the hall to a landing, and one back along the wall. */
export const UP = { x: 43, wide: 2.8, foot: -126.5, turn: -131.95, landing: 16.2, back: WASHROOM.front, head: -117.3 };
/** The mechanic's deck lies level with the garden, so the rail around it is within Pim's reach. */
const DECK_RAIL = Array.from({ length: 12 }, (_, i): Shape => {
  const own = new Matrix4().makeTranslation(0, 0, -1.5).multiply(new Matrix4().makeRotationY(i * Math.PI / 6)), side = part("rail", 0, 11.25, 1.82, 1, 1.1, .08);
  return (place) => side(place.clone().multiply(own));
});
/** The sail over the garden. Its mast goes down through the deck to a plinth in the washroom. */
const FAN = { x: 36.3, y: FLOOR + 1.8, z: -137.1, turn: Math.atan2(-40, 120) * 0.6, scale: 0.95 };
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

function flight({ solid }: Tools, x: number, from: [y: number, z: number], to: [y: number, z: number], wide = STAIR.wide) {
  const [low, high] = from[0] < to[0] ? [from, to] : [to, from];
  const [rise, run] = [high[0] - low[0], high[1] - low[1]];
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(rise / run));
  const half = new Vector3(wide / 2, 0.15, Math.hypot(rise, run) / 2);
  const middle = new Vector3(x, (low[0] + high[0]) / 2, (low[1] + high[1]) / 2);
  solid.push({ center: middle.clone().add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
  for (const s of [-1, 1]) solid.push({ center: middle.clone().add(new Vector3(s * (wide / 2 - 0.04), 0.55, 0)), half: new Vector3(0.035, 0.52, half.z), turn, surface: "steel" });
}

function coveredWalk(tools: Tools) {
  const { x, z, under, roof, spring, city, leap } = WALK;
  const block = (surface: string, ...boxes: Box[]) => tools.solid.push(...boxes.map((box) => ({ ...box, surface })));
  block("boards", boxAt(x, under, z, 1.4, under - WORKS.top, 1.4), boxAt(x, WORKS.top + .5, z, 2.2, .5, 2.2), boxAt(x, under, -124, 1.2, under - FLOOR, 1.1));
  arcade(tools, "z", x, city.middle - city.wide / 2, city.middle + city.wide / 2, spring, city.rise, under, 1);
  arcade(tools, "x", z, leap.middle - leap.wide / 2, leap.middle + leap.wide / 2, spring, leap.rise, under, .8);
  // The roof is a triangle between the two arches and the front of the garden.
  const west = 34.3, south = -116.4, deep = 8.1, rows = 9;
  for (let i = 0; i < rows; i++) {
    const at = south - deep * (i + .5) / rows, east = Math.min(47, FROM.x + (at - FROM.z) * ACROSS.x / ACROSS.z + .4);
    block("terrace", boxAt((west + east) / 2, roof, at, east - west, roof - under, deep / rows));
  }
  block("coping", boxAt(40.62, roof + .24, -116.5, 12.85, .28, .4), boxAt(34.4, roof + .24, -120.6, .4, .28, 7.8));
  // Pom holds on to the rail along the edge of the arch that faces the city.
  tools.hold(...Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (.15 + .7 * i / 8);
    return new Vector3(34.72, spring + Math.sin(a) * (city.rise - .16), city.middle - Math.cos(a) * (city.wide / 2 - .16));
  }));
}

function layOut(tools: Tools) {
  const { put, hold, light, mark } = tools;
  const block = (surface: string, ...boxes: Box[]) => tools.solid.push(...boxes.map((box) => ({ ...box, surface })));
  put("wash-steps-rooms", { x: 0, y: 0, z: 0 });
  put("wash-steps-hall", { x: 0, y: 0, z: 0 });
  const { x0, x1, z0, z1, top, thick } = GARDEN;
  // The garden deck, around its opening and the head of the stair.
  const slab = (a: number, b: number, c: number, d: number) => block("terrace", boxAt((a + b) / 2, top, (c + d) / 2, b - a, thick, d - c));
  const well = { x0: LANES[1] - STAIR.wide / 2, z0: -126, z1: UP.head };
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
  for (const x of [O.x0 - .13, O.x1 + .13]) guard(x, (O.z0 + O.z1) / 2, .08, O.z1 - O.z0 + .28, top);
  for (const z of [O.z0 - .14, O.z1 + .14]) guard((O.x0 + O.x1) / 2, z, O.x1 - O.x0 + .26, .08, top);
  for (const x of [48.52, 50.54]) guard(x, -121.76, .08, 8.72, top);
  guard(49.53, -126.12, 2.02, .08, top);
  put("wash-steps-fan", FAN);
  // The ribs hang low over the garden, so Pom takes only the end that reaches out over the street.
  holdRib(tools, RIBS[1].map((at) => at.clone().applyMatrix4(matrixAt(FAN))).filter(({ x }) => x < x0 - 1));
  const roll = random(341);
  for (const [x, z, scale] of [[31.7, -131, 1.1], [31.8, -128.9, 1.2], [47.45, -120, 1.5]]) put("tree", { x, y: top + .34, z, turn: x * z, scale });
  for (const [x, z, w, d] of [[31.65, -133, 2.15, 9.8], [33.6, -139.28, 1.7, 2.16], [44.1, -139.28, 3.7, 2.16], [47.45, -120, 1.84, 4.14]]) {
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
        put("baths-trail", { x: lip.x, z: lip.z, y: top + .2, scale: .5 + roll()*.3, turn: -.55 });
      }
    }
  }
  // The oldest creepers hang over the landing and from the roof of the covered walk.
  for (const [d, scale] of [[.7, 1.15], [3.2, .95]]) {
    const { x, z } = FROM.clone().addScaledVector(ACROSS, d / ACROSS.length()).addScaledVector(OUT, .97);
    put("baths-trail", { x, z, y: top + .15, scale, turn: -.55 });
  }
  for (const [x, scale] of [[35.6, 1.1], [36.7, .7], [44.3, .8], [45.6, 1.2]]) put("baths-trail", { x, z: -116.25, y: WALK.roof + .3, scale });
  for (const [z, scale] of [[-118.2, .8], [-123.3, 1.1]]) put("baths-trail", { x: 34.15, z, y: WALK.roof + .3, scale, turn: -Math.PI / 2 });
  for (const [x, scale] of [[47.6, .9], [50.3, 1.2]]) put("baths-trail", { x, z: -114.95, y: top + .15, scale });
  for (const z of [-128.1, -129.4, -132.76, -133.7]) put("baths-trail", { x: O.x1, y: top, z, turn: -Math.PI / 2, scale: .7 + roll()*.49 });
  for (const [x, z, high] of [[31.4, -139.45, 1.86], [51.02, -119.7, 2.76], [51.02, -123.6, 2.76]]) {
    block("glazed", boxAt(x, top + high, z, 1.12, high, 1.12));
    tools.vents.push({ at: new Vector3(x, top + high - .25, z), size: x > 50 ? 2.9 : 2.1, rise: x > 50 ? 9 : 5 });
  }
  put("bench", { x: 49.6, y: top, z: -139.9 });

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
  for (const { top: y, spring, bays } of SPRINGS) for (const [a, b] of bays) {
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
    for (const [out, y, high] of [[1.1, 9.2, 1.2], [1.8, 10.2, 1], [2.4, 11.2, 1], [2.9, 12.1, .9]]) {
      const { x, z } = pier.clone().addScaledVector(OUT, out / 2);
      block("boards", { ...boxAt(x, y, z, 1.22, high, out), turn: DIAGONAL });
    }
  }
  coveredWalk(tools);
  // The far side is a wall, with the stair along it.
  put("wash-steps-stair", { x: 0, y: 0, z: 0 });
  block("brick", boxAt(51.18, top, -128, 1.56, top - GROUND, 26));
  for (const [z, y] of [[-140, 3.18], [-116, -9.24], [-140, 15.74], [-116, 15.74], [-140, -21.27]]) light(49.92, y, z, 8, AMBER, 1.85);
  for (const [z, y] of [[-121.3, 16], [-130.25, 16], [-134.7, 16], [-125.75, 6], [-130.25, -6], [-121.3, -15]]) tools.pool(50, y, z, 8, AMBER, 2.4);
  // The arcade: its beam, the pier with the green door, the pier by the stair, and the two arches between them.
  block("boards", boxAt(38.9, 12.1, ARCADE, 13, 1.1, .8), boxAt(35.1, CEILING, -125.8, 1.8, CEILING - FLOOR, 3), boxAt(45.75, CEILING, ARCADE, 2.5, CEILING - FLOOR, PIER), boxAt(PIERS[2], 12.1, ARCADE, PIER, 12.1 - GROUND, PIER), boxAt(PIERS[2], GROUND + .5, ARCADE, 2.4, .5, 2.4));
  arcade(tools, "x", ARCADE, 32.4, 34.2, 15.6, .9, CEILING, 1);
  arcade(tools, "x", ARCADE, 36, 44.5, 16.6, 4.25, CEILING, 1.2);
  block("girder", boxAt(40.7, 12.1, -120.8, .4, .7, 11.4), boxAt(35.65, 12.1, -122.1, 9.9, .7, .4), boxAt(43, 12.1, FRONT, 4.9, .8, .5),
    { ...boxAt(43.2, 10.17, FRONT, 5.2, .34, .34), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.atan2(2.8, 4.4)) });
  // The washroom. Its windows are as solid as the brick around them, and its bay and its gate are open.
  const R = WASHROOM;
  /** A wall along x with one arched opening. */
  const pierced = (z: number, from: number, to: number, high: number, { x, wide }: typeof BAY, spring: number, rise: number) => {
    const [a, b] = [x - wide / 2, x + wide / 2];
    block("brick", boxAt((from + a) / 2, high, z, a - from, high - FLOOR, .56), boxAt((b + to) / 2, high, z, to - b, high - FLOOR, .56));
    arcade(tools, "x", z, a, b, spring, rise, high, .56);
  };
  pierced(R.front - .28, 32.4, 46.95, R.roof, BAY, 15.9, 1.7);
  pierced(R.back - .28, 38.2, 45.4, 18.4, GATE, 16, 1.6);
  arcade(tools, "x", R.back - .28, 38.2, 45.4, 18.4, 3.24, CEILING, .56);
  block("amber_dim", boxAt(41.8, 21.6, R.back - .28, 7.2, 3.2, .1));
  block("terrace", boxAt(39.65, R.roof, -136.2, 14.5, .3, 6.9));
  block("brick", boxAt(46.75, R.roof - .3, -136.4, .3, R.roof - .3 - FLOOR, 5.7), boxAt(34.5, CEILING, R.back - .28, 4.2, CEILING - FLOOR, .56),
    boxAt(31.6, 18.35, -129.9, .56, 18.35 - FLOOR, 5.2), boxAt(31.6, CEILING, -136.65, .56, CEILING - FLOOR, 5.1),
    // The drying closet between the stair and the stairwell.
    boxAt(45.72, 19.5, -129.6, 2.45, 6.5, 4.6), boxAt(45.72, 15.8, -132.45, 2.45, 2.8, 1.15));
  block("boards", boxAt(36.57, FAN.y, -138.45, 2.2, 1.8, 2.1));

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
  tiles(LANDING.x0, inner, z0, ARCADE);
  tiles(PORCH.x0, inner, ARCADE, PORCH.z1);
  tiles(LANDING.x0, PORCH.x0, ARCADE, LANDING.z1);
  tiles(inner, x1 + .4, STAIR.front, PORCH.z1);
  put("wash-steps-paving", { x: 0, y: 0, z: 0 });
  for (const [a, c, b, d] of RAILS) guard((a + b) / 2, (c + d) / 2, Math.abs(b - a) + .08, Math.abs(d - c) + .08);
  for (const [x, z] of [[41.8, -122.4], [38.2, -136.3]]) mark(GRATE, x, FLOOR, z, .44, .45, 0, true);
  // Tubs stand along the walls, and the way from the porch to the gate stays open.
  put("wash-steps-laundry", { x: 0, y: 0, z: 0 });
  for (const { x, z } of HALL_TUBS) block("glaze", boxAt(x, FLOOR + .9, z, 1.9, .9, 1));
  for (const { x, z } of ROOM_TUBS) block("glaze", boxAt(x, FLOOR + .9, z, 1, .9, 1.9));
  block("wood", boxAt(46.28, 13.9, -123.4, .8, .9, 2.78));
  block("girder", boxAt(43.9, 14.3, -134.4, 1.48, 1.3, .74), boxAt(42.4, 14.3, -116.1, 1.48, 1.3, .74));
  for (const [x, y, z, h] of [[32.5, 13, -129.9, .5], [43.9, 13, -116.4, .45], [43, 13, -138.9, .5], [50, .65, -140.58, .7], [50, -11.7, -115.39, .5], [46.33, GROUND, -138.65, .5]]) block("wood", boxAt(x, y + h, z, .75, h, .58));
  // The mop bucket, the rinse tub with its stool, and the drying horse out on the floor.
  block("wood", boxAt(33.6, FLOOR + .44, -130.6, .5, .44, .42), boxAt(40.9, FLOOR + .42, -127.6, .9, .42, .9), boxAt(40.15, FLOOR + .36, -127, .3, .36, .3),
    { ...boxAt(34.2, FLOOR + 1.22, -128.8, 1.5, 1.22, .6), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), .35) });
  put("baths-hamper", { x: 36.5, y: FLOOR, z: -134, turn: -.3 });
  put("baths-hamper", { x: 42.6, y: FLOOR, z: -136.4, turn: .43 });
  mark(CITRUS, 36.14, 14.54, -125.4, .42, .51, Math.PI / 2);
  tools.meet("bather", new Vector3(40.3, FLOOR, -128.3), new Vector3(41, FLOOR, -127.6));
  tools.meet("docker", new Vector3(34.2, FLOOR, -135.4), new Vector3(33, FLOOR, -135.4));
  tools.stroll(new Vector3(39.4, FLOOR, -138), new Vector3(39.4, FLOOR, -129), .32);


  // The beam under the floor.
  block("girder", boxAt((BEAM.x0 + inner) / 2, UNDER, BEAM.z, inner - BEAM.x0, 0.9, 0.5));
  hold(new Vector3(BEAM.x0 + 1, BEAM.y, BEAM.z), new Vector3(BEAM.x1 - 0.6, BEAM.y, BEAM.z));

  const [m, t] = [HOIST.mast, HOIST.tip].map(([x, z]) => new Vector3(x, HOIST.y, z));
  put("wash-steps-hoist", { x: 0, y: 0, z: 0 });
  block("girder", boxAt(30.86, 15.4, -124.84, .15, 2.4, .15));
  block("girder", boxAt(m.x, HOIST.y + 1.6, m.z, 0.34, HOIST.y + 1.6 - top, 0.34));
  const way = t.clone().sub(m);
  block("girder", { ...boxAt((m.x + t.x) / 2, HOIST.y + 0.3, (m.z + t.z) / 2, way.length(), 0.3, 0.2), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-way.z, way.x)) });
  hold(t.clone().lerp(m, 0.03), t.clone().lerp(m, 0.3));
  // The two stays that hold the mast up from behind.
  for (const side of [-1, 1]) {
    const back = way.clone().setY(0).normalize(), across = new Vector3(-back.z, 0, back.x);
    const foot = m.clone().addScaledVector(back, -2.68).addScaledVector(across, side * 1.14).setY(top + .15), head = m.clone().addScaledVector(across, side * .2).setY(top + 7.58);
    const middle = foot.clone().lerp(head, .5), up = head.clone().sub(foot);
    block("steel", { ...boxAt(middle.x, middle.y + up.length() / 2, middle.z, .08, up.length(), .08), turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up.normalize()) });
    block("iron", boxAt(foot.x, top + .24, foot.z, .44, .24, .44));
  }

  // Two flights from the hall to the garden, with a landing between them that crosses the stairwell.
  const { front, back, levels } = STAIR;
  flight(tools, UP.x, [FLOOR, UP.foot], [UP.landing, UP.turn], UP.wide);
  flight(tools, LANES[1], [UP.landing, UP.turn], [top, UP.head]);
  for (let i = 1; i < 6; i++) block("brick", boxAt(UP.x, FLOOR + i * .52 - .1, UP.foot - .9 * i - .85, UP.wide - .24, i * .52 - .1, 1));
  block("brick", boxAt(UP.x, UP.landing - .3, (UP.turn + UP.back) / 2, UP.wide - .24, UP.landing - .3 - FLOOR, UP.turn - UP.back));
  block("slab", boxAt(46, UP.landing, (UP.turn + UP.back) / 2 + .03, 8.8, .3, 1.12));
  guard(41.68, -132.5, .08, 1, UP.landing);
  guard(47.78, -131.95, 1.7, .08, UP.landing);
  guard(48.63, -132.98, 3.4, .08, UP.landing);
  // Three more go from the washing floor down to the lane.
  flight(tools, LANES[0], [levels[0], front], [levels[1], back]);
  flight(tools, LANES[1], [levels[1], back], [levels[2], front]);
  flight(tools, LANES[0], [levels[2], front], [levels[3], back]);
  for (const [y, z] of [[levels[1], z0 + .85], [levels[2], z1 - .85]]) {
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

  put("entry-home-1", { x: 36.01, y: FLOOR, z: -125.4, turn: Math.PI / 2, scale: .94 });
  for (const [x, y, z] of [[36.56, 15.74, -126.85], [37.4, 16.15, -138.64], [32.44, 15.94, -129.9], [31.6, 16.32, -125.14], [44.84, 16.2, BACK], [44.84, 7.24, FRONT], [32.96, 7.12, -133.3], [37.4, 7.1, -138.64], [44.84, -20.6, BACK]]) light(x, y, z, 10, AMBER, x < 38 ? 1.25 : 2.3);
  // The hanging lamps of the porch and the landing, and those under the roof of the washroom.
  for (const [x, z] of [[33.3, -124.2], [38.5, -124.4], [43.4, -121.6]]) light(x, 18.3, z, 13, AMBER, 2.4);
  for (const x of [35.2, 40.2, 44.4]) light(x, 16.5, -136.3, 11, AMBER, 2.6);
  light(48.7, 17.9, -117.2, 9, AMBER, 2.2);
  // The lanterns on the front of the piers.
  light(33.6, 15.7, -124, 10, AMBER, 1.8);
  for (const [d, y] of [[0, 15.7], [MID, 3.6], [ACROSS.length(), 3.6]]) {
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
    walk: { stand: [44.8, FLOOR, -119.6], yaw: 0.925, pitch: 0.2, weather: "dusk" },
    hall: { stand: [19, 20, -92], yaw: -0.52, pitch: -0.05, weather: "dusk" },
  },
  weather: "harvest",
  washing: { tubs: [...HALL_TUBS, ...ROOM_TUBS], sheets: [new Vector3(29, 18, -122), new Vector3(29.4, 24, -125.2)] },
  shapes: { "wash-steps-fan": [...SAIL_SHAPES["solar-fan"], ...DECK_RAIL] },
  clears: new Box3(new Vector3(GARDEN.x0 - 0.1, GROUND - 4, GARDEN.z0 - 0.1), new Vector3(GARDEN.x1 + 0.1, 45, GARDEN.z1 + 0.1)),
  floors: [boxAt((WORKS.x0 + WORKS.x1) / 2, WORKS.top, (WORKS.z0 + WORKS.z1) / 2, WORKS.x1 - WORKS.x0, 16, WORKS.z1 - WORKS.z0)],
  layOut,
};
