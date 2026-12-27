// Wash Steps: a public laundry in the arches under the roof garden east of the leap. Pim swings through the hall below its floor.
import { Box3, Quaternion, Vector3 } from "three";
import { AMBER, PALE, boxAt } from "../../world/place";
import { type Box, GROUND } from "../../world/level";
import type { Tools } from "../../world/city";
import type { Place } from "../place";

/** The garden on top, as x from and to, then z from and to, and its paving. */
const GARDEN = { x0: 30, x1: 50, z0: -141, z1: -115, top: 25, thick: 2.6 };
const CEILING = GARDEN.top - GARDEN.thick;
/** The tiles of the washrooms, and the hall under them. */
export const FLOOR = 13;
const UNDER = FLOOR - 0.9;
/** The opening in the garden, over the middle of the washrooms. */
export const OPENING = { x0: 37, x1: 46.4, z0: -135.5, z1: -127 };
/** The piers of the back, by x, and of the open side, by z. The middle bay of the back is wide enough to swing through. */
const FRONT = -117.5, BACK = -140;
const PIERS = [31.6, 37.4, 46.2];
const SIDE = [-126.5, -133.3, BACK];
const PIER = 1.6;
/** The corner towards the leap is cut off, and one wide arch goes from the first pier of the side to the one by the stair.
 * `out` points away from the building. */
const FROM = new Vector3(PIERS[0], 0, SIDE[0]), TO = new Vector3(PIERS[2], 0, FRONT);
const ACROSS = TO.clone().sub(FROM);
const OUT = new Vector3(ACROSS.z, 0, -ACROSS.x).normalize().negate();
const DIAGONAL = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-ACROSS.z, ACROSS.x));
/** How far the floor of the washrooms reaches out in front of the arch. */
const GALLERY = 5.5;
/** Where the truss runs into the crown of the arch. */
const TRUSS_END = new Vector3(38.45, 19.4, -122.25);
/** The beam under the washroom floor. Pom catches the end by the open side, so that the swing goes out through the middle arch. */
export const BEAM = { z: -130.5, x0: 32, x1: 36.2, y: UNDER - 0.9 };
/** The arm that hoists the sheets out over the edge of the garden, from its mast to its tip. */
export const HOIST = { mast: [34.2, -127], tip: [25, -111], y: 31 };
/** The stair runs back and forth along the far side in two lanes. */
export const LANES = [47.75, 49.45];
export const STAIR = { wide: 1.6, front: -116.7, back: -139.3, levels: [GARDEN.top, FLOOR, 0.65, -11.7, GROUND] };
const WORKS = { x0: 20.5, x1: 37.4, z0: -130.5, z1: -113.5, top: -7.5 };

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

function flight({ build, solid, trim }: Tools, x: number, from: [y: number, z: number], to: [y: number, z: number]) {
  const [low, high] = from[0] < to[0] ? [from, to] : [to, from];
  const [rise, run] = [high[0] - low[0], high[1] - low[1]];
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(rise / run));
  const half = new Vector3(STAIR.wide / 2, 0.15, Math.hypot(rise, run) / 2);
  const middle = new Vector3(x, (low[0] + high[0]) / 2, (low[1] + high[1]) / 2);
  solid.push({ center: middle.clone().add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
  const steps = Math.round(rise / 0.18);
  for (let i = 0; i < steps; i++) trim("slab", boxAt(x, low[0] + (rise * (i + 0.5)) / steps, low[1] + (run * (i + 0.5)) / steps, STAIR.wide, 0.32, Math.abs(run / steps) + 0.02));
  for (const s of [-1, 1]) build("steel", { center: middle.clone().add(new Vector3(s * (STAIR.wide / 2 - 0.04), 1, 0)), half: new Vector3(0.035, 0.035, half.z), turn, surface: "stair" });
}

function layOut(tools: Tools) {
  const { build, trim, put, hold, lineUp, light, mark } = tools;
  const block = (surface: string, ...boxes: Box[]) => tools.solid.push(...boxes.map((box) => ({ ...box, surface })));
  put("wash-steps-hall", { x: 0, y: 0, z: 0 });
  const { x0, x1, z0, z1, top, thick } = GARDEN;
  // The garden deck, around its opening and the head of the stair.
  const slab = (a: number, b: number, c: number, d: number) => build("terrace", boxAt((a + b) / 2, top, (c + d) / 2, b - a, thick, d - c));
  const well = { x0: LANES[1] - STAIR.wide / 2, z0: STAIR.back, z1: -127 };
  const O = OPENING;
  /** A slab along the wide arch, from `near` to `far` in front of it. */
  const slant = (surface: string, y: number, high: number, near: number, far: number, long = ACROSS.length()) => {
    const { x, z } = FROM.clone().add(TO).multiplyScalar(0.5).addScaledVector(OUT, (near + far) / 2);
    build(surface, { ...boxAt(x, y, z, long, high, far - near), turn: DIAGONAL });
  };
  slab(x0, O.x0, z0, SIDE[0]);
  slab(O.x0, O.x1, z0, O.z0);
  slab(O.x0, O.x1, O.z1, SIDE[0]);
  slab(39.6, PIERS[2], SIDE[0], -121.7);
  slab(O.x1, well.x0, z0, SIDE[0]);
  slab(PIERS[2], well.x0, SIDE[0], z1);
  slant("terrace", top, thick, -4.3, 0.9);
  slant("ashlar", top + 1.05, 1.05, 0.5, 0.9);
  slab(well.x0, x1 + 0.4, z0, well.z0);
  slab(well.x0, x1 + 0.4, well.z1, z1);
  const wall = (a: number, b: number, c: number, d: number, y = top) => build("ashlar", boxAt((a + b) / 2, y + 1.05, (c + d) / 2, b - a, 1.05, d - c));
  wall(x0, x0 + 0.4, z0, SIDE[0]);
  wall(x1, x1 + 0.4, z0, z1);
  wall(x0, x1, z0, z0 + 0.4);
  wall(PIERS[2], x1, z1 - 0.4, z1);
  wall(O.x0 - 0.4, O.x0, O.z0 - 0.4, O.z1 + 0.4);
  wall(O.x1, O.x1 + 0.4, O.z0 - 0.4, O.z1 + 0.4);
  wall(O.x0, O.x1, O.z0 - 0.4, O.z0);
  wall(O.x0, O.x1, O.z1, O.z1 + 0.4);
  put("solar-fan", { x: 41.6, y: top, z: -122.28, turn: Math.atan2(-40, 120) * 0.6, scale: 0.95 });
  for (const [x, z, scale] of [[32.4, -131, 1.1], [33, -137.5, 1.2], [47.2, -118, 0.9], [36, -138.5, 0.85]]) put("tree", { x, y: top, z, turn: x * z, scale });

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
  // The wide arch towards the leap, on both floors.
  for (const [y, rise] of [[CEILING, 3.6], [UNDER, 5]]) {
    const clear = 1 - (PIER * 1.2) / ACROSS.length();
    for (let i = 0; i < 16; i++) {
      const t = (i + 0.5) / 16, low = y - rise - 1.2 + crown(t, ACROSS.length(), rise);
      const { x, z } = FROM.clone().addScaledVector(ACROSS, 0.5 + (t - 0.5) * clear);
      block("concrete", { ...boxAt(x, y, z, (ACROSS.length() * clear) / 16, y - low, 1.2), turn: DIAGONAL });
    }
  }
  for (const pier of [FROM, TO]) {
    for (const [out, y, high] of [[1.45, 9.6, 1.4], [2.25, 10.4, .8], [3.45, 11.2, .8], [5.4, 12.1, 1]]) {
      const { x, z } = pier.clone().addScaledVector(OUT, out / 2);
      block("boards", { ...boxAt(x, y, z, 1.22, high, out), turn: DIAGONAL });
    }
  }
  block("girder", { ...boxAt(TRUSS_END.x, CEILING, TRUSS_END.z, 2.1, CEILING - 19.05, 1.5), turn: DIAGONAL });
  // The far side is a wall, with the stair along it.
  build("brick", boxAt(x1 + 0.65, CEILING, (z0 + z1) / 2, 0.5, CEILING - GROUND, z1 - z0));
  // The back of the washrooms.
  for (const [a, b] of bays(PIERS)) build("brick", boxAt((a + b) / 2, FLOOR + 1.1, BACK, b - a, 1.1, 0.5));

  // The washroom floor, and the gallery in front of it.
  const inner = LANES[0] - STAIR.wide / 2;
  const tiles = (a: number, b: number, c: number, d: number) => build("tile", boxAt((a + b) / 2, FLOOR, (c + d) / 2, b - a, FLOOR - UNDER, d - c));
  tiles(x0 + 0.6, inner, z0, SIDE[0]);
  tiles(39.6, inner, SIDE[0], -121.7);
  tiles(PIERS[2], x1, -121.7, z1);
  slant("tile", FLOOR, FLOOR - UNDER, -4.3, GALLERY);
  const rail = (a: number, b: number, c: number, d: number, y: number) => {
    const long = Math.max(b - a, d - c);
    for (const up of [1.1, 0.6]) build("steel", boxAt((a + b) / 2, y + up, (c + d) / 2, Math.max(0.06, b - a), 0.06, Math.max(0.06, d - c)));
    for (let i = 0; i <= Math.round(long / 1.6); i++) {
      const t = i / Math.round(long / 1.6);
      trim("steel", boxAt(a + (b - a) * t, y + 1.1, c + (d - c) * t, 0.06, 1.1, 0.06));
    }
  };
  for (const [a, b] of bays(SIDE)) rail(x0 + 0.75, x0 + 0.75, a, b, FLOOR);
  rail(PIERS[2] + 1, x1 + 0.4, z1 - 0.1, z1 - 0.1, FLOOR);
  // Tubs stand along the edges, and the middle stays open to the sky.
  for (const z of [-138.4, -136.2, -134, -131.8]) build("glaze", boxAt(34.2, FLOOR + 0.9, z, 1.9, 0.9, 1));
  

  // The beam under the floor, and what the truss ends on.
  block("girder", boxAt((BEAM.x0 + inner) / 2, UNDER, BEAM.z, inner - BEAM.x0, 0.9, 0.5));
  hold(new Vector3(BEAM.x0 + 1, BEAM.y, BEAM.z), new Vector3(BEAM.x1 - 0.6, BEAM.y, BEAM.z));
  const [a, b] = [new Vector3(29.43, 19.4, -114.93), TRUSS_END.clone()];
  lineUp("beam-bay", a, b);
  lineUp("tray-bay", a.clone().setY(21.2), b.clone().setY(21.2));
  hold(a, b);

  const [m, t] = [HOIST.mast, HOIST.tip].map(([x, z]) => new Vector3(x, HOIST.y, z));
  build("girder", boxAt(m.x, HOIST.y + 1.6, m.z, 0.34, HOIST.y + 1.6 - top, 0.34));
  const way = t.clone().sub(m);
  build("girder", { ...boxAt((m.x + t.x) / 2, HOIST.y + 0.3, (m.z + t.z) / 2, way.length(), 0.3, 0.2), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-way.z, way.x)) });
  hold(t.clone().lerp(m, 0.03), t.clone().lerp(m, 0.3));

  // Flights from the garden through the washrooms to the lane.
  const { front, back, levels } = STAIR;
  flight(tools, LANES[1], [levels[0], back], [levels[1], front]);
  flight(tools, LANES[0], [levels[1], front], [levels[2], back]);
  flight(tools, LANES[1], [levels[2], back], [levels[3], front]);
  flight(tools, LANES[0], [levels[3], front], [levels[4], back]);
  const [left, right] = [inner, LANES[1] + STAIR.wide / 2];
  const landing = (y: number, c: number, d: number) => {
    build("slab", boxAt((left + right) / 2, y, (c + d) / 2, right - left, 0.3, d - c));
    rail(left, left, c, d, y);
  };
  landing(levels[2], z0, back);
  rail(left, right, z0 + 0.1, z0 + 0.1, levels[2]);
  landing(levels[3], front, z1);
  rail(left, right, z1 - 0.1, z1 - 0.1, levels[3]);
  build("slab", boxAt((left + right) / 2, FLOOR, (z0 + back) / 2, right - left, 0.3, back - z0));

  // The boiler house, with the coal and the way in from the lane.
  const { x0: w0, x1: w1, z0: v0, z1: v1, top: roof } = WORKS;
  build("brick", boxAt((w0 + w1) / 2, roof, (v0 + v1) / 2, w1 - w0, roof - GROUND, v1 - v0));

  light(36, 19.5, -137, 14, AMBER, 1.4);
  light(43, 19.5, -137, 14, AMBER, 1.4);
  light(40, 9.5, -122, 16, AMBER, 1.2);
  light(40, 9.5, -136, 16, AMBER, 1.2);
  light(48.5, 4, -138, 12, PALE, 1);
  light(48.5, -8, -117, 12, PALE, 1);
}

export const washSteps: Place = {
  name: "wash-steps",
  area: [20, 51, -142, -111.7],
  views: {
    hall: { stand: [19, 20, -92], yaw: -0.52, pitch: -0.05, weather: "dusk" },
    walk: { stand: [31.6, FLOOR, -123.4], yaw: -1.35, pitch: 0.05, weather: "dusk" },
    lane: { stand: [36.6, GROUND, -152], yaw: Math.PI - 0.12, pitch: 0.55, weather: "harvest" },
  },
  weather: "harvest",
  clears: new Box3(new Vector3(GARDEN.x0 - 0.1, GROUND - 1, GARDEN.z0 - 0.1), new Vector3(GARDEN.x1 + 0.1, 45, GARDEN.z1 + 0.1)),
  floors: [boxAt((WORKS.x0 + WORKS.x1) / 2, WORKS.top, (WORKS.z0 + WORKS.z1) / 2, WORKS.x1 - WORKS.x0, 16, WORKS.z1 - WORKS.z0)],
  layOut,
};
