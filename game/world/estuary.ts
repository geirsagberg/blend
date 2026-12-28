// How the water moves in the estuary: how the swell gets to every spot, and which way the current runs there.
import * as THREE from "three";
import { CHART } from "../look/sea";
import { PLACES } from "../places";
import { crest } from "../places/weir/weir";
import { city } from "./city";
import { groundAt } from "./hills";
import { QUAY, WATER, bearing, shaft } from "./level";
import { random } from "./place";

const { lerp, smoothstep } = THREE.MathUtils;
const [X0, Z0, WIDE, DEEP] = CHART;

/** How high the ground under the water lies. Where places meet, the highest covers the rest. */
export function bedAt(x: number, z: number) {
  const beds = PLACES.flatMap((place) => place.seabed?.(x, z) ?? []);
  return beds.length ? Math.max(...beds) : groundAt(x, z);
}

/** The depth of every square meter of the chart, and whether something solid stands there. */
export function survey() {
  const depth = new Float32Array(WIDE * DEEP);
  const land = new Uint8Array(WIDE * DEEP);
  for (let i = 0; i < depth.length; i++) {
    const [x, z] = [X0 + (i % WIDE) + 0.5, Z0 + Math.floor(i / WIDE) + 0.5];
    depth[i] = WATER - bedAt(x, z);
    land[i] = Number(depth[i] < 0 || PLACES.some((place) => place.cliff?.(x, z)));
  }
  // Mark the footprints of walls and piers where they cross still water.
  const point = new THREE.Vector3();
  for (const { center, half, turn, surface } of city.solid) {
    if (surface === "sand" || center.y - half.y > WATER || center.y + half.y < WATER) continue;
    const radius = Math.ceil(Math.hypot(half.x, half.z));
    const local = turn.clone().invert();
    for (let b = Math.max(0, Math.floor(center.z - Z0) - radius); b <= Math.min(DEEP - 1, center.z - Z0 + radius); b++) {
      for (let a = Math.max(0, Math.floor(center.x - X0) - radius); a <= Math.min(WIDE - 1, center.x - X0 + radius); a++) {
        point.set(X0 + a + 0.5, WATER, Z0 + b + 0.5).sub(center).applyQuaternion(local);
        if (Math.abs(point.x) <= half.x && Math.abs(point.z) <= half.z && Math.abs(point.y) <= half.y) land[b * WIDE + a] = 1;
      }
    }
  }
  return { depth, land };
}
export type Survey = ReturnType<typeof survey>;

/** A grid over the chart with a cell every so many meters. */
const grid = (cell: number) => {
  const [wide, deep] = [WIDE / cell, DEEP / cell];
  return {
    wide, deep,
    each: <T>(make: (x: number, z: number, i: number) => T) => Array.from({ length: wide * deep }, (_, i) => make(X0 + ((i % wide) + 0.5) * cell, Z0 + (Math.floor(i / wide) + 0.5) * cell, i)),
    at: (x: number, z: number) => Math.floor((z - Z0) / cell) * wide + Math.floor((x - X0) / cell),
    isRim: (i: number) => i < wide || i >= wide * (deep - 1) || i % wide === 0 || i % wide === wide - 1,
  };
};
const meters = grid(1);
export const WAVES = grid(2);
export const DRIFT = grid(4);

/** A spot measured from the shaft of the fan works, with `out` running out of the duct. */
const fromShaft = (x: number, z: number) => {
  const [dx, dz] = [x - shaft.x, z - shaft.z];
  return { side: dx * Math.cos(bearing) - dz * Math.sin(bearing), out: dx * Math.sin(bearing) + dz * Math.cos(bearing) };
};
/** The duct of the fan works is open water, whatever stands in it. */
const inDuct = (x: number, z: number) => {
  const { side, out } = fromShaft(x, z);
  return Math.abs(side) < 32 && out > -100 && out < 34;
};
const solidAt = ({ land }: Survey) => (x: number, z: number) => land[meters.at(x, z)] === 1 && !inDuct(x, z);

const NEVER = 1e6;
/** Lets a front spread from the cells that have a time already, by visiting them all from each corner in turn. It takes `slow` for a meter, and never enters a cell where that is 0. */
function spread(time: Float32Array, slow: number[]) {
  const { wide, deep } = WAVES;
  for (let n = 0; n < 12; n++) for (let b = 1; b < deep - 1; b++) for (let a = 1; a < wide - 1; a++) {
    const i = (n & 1 ? deep - 1 - b : b) * wide + (n & 2 ? wide - 1 - a : a);
    const cost = slow[i] * 2;
    if (!cost) continue;
    const p = Math.min(time[i - 1], time[i + 1]);
    const q = Math.min(time[i - wide], time[i + wide]);
    const meet = Math.abs(p - q) < cost ? (p + q + Math.sqrt(2 * cost * cost - (p - q) ** 2)) / 2 : Math.min(p, q) + cost;
    if (meet < time[i]) time[i] = meet;
  }
  return time;
}

/** Softens a field where two fronts meet. */
function soften(field: Float32Array) {
  const { wide } = WAVES;
  for (let n = 0; n < 6; n++) field = field.map((v, i) => (WAVES.isRim(i) ? v : v / 2 + (field[i - 1] + field[i + 1] + field[i - wide] + field[i + wide]) / 8));
  return field;
}

/** The swell comes in from the open sea as two trains of waves, this far to each side of straight in. */
const SPLAY = 0.35;

/**
 * Where every cell lies in the swell, in meters of open sea: `across` runs along the crests, and `along` the way they travel.
 * Waves slow down where it is shallow and close to land. That turns them towards every shore, and they reach around whatever stands in their way.
 * `open` is how much of them gets there.
 */
export function swell(chart: Survey) {
  const solid = WAVES.each(solidAt(chart));
  const free = solid.map((s) => (s ? 0 : 1));
  const shore = spread(Float32Array.from(solid, (s) => (s ? 0 : NEVER)), free);
  // The sea bed falls off too steeply to turn the waves, so close to land they feel a gentler one.
  const slow = WAVES.each((x, z, i) => free[i] / Math.sqrt(Math.tanh(0.23 * Math.max(1, Math.min(chart.depth[meters.at(x, z)], 1 + 0.08 * shore[i])))));
  const sea = WAVES.each((x, z, i) => WAVES.isRim(i) && z < QUAY);
  const arrive = (turn: number, slow: number[]) => {
    const straight = Float32Array.from(WAVES.each((x, z) => x * Math.sin(turn) + z * Math.cos(turn)));
    const time = spread(straight.map((t, i) => (sea[i] ? t : NEVER)), slow);
    // The land takes its times from the water beside it, so that they can be read right up to the shore.
    return { straight, time: spread(time, Array.from(time, (t) => (t < NEVER ? 0 : 2))) };
  };
  const [left, right] = [arrive(SPLAY, slow), arrive(-SPLAY, slow)];
  const across = soften(left.time.map((t, i) => (t - right.time[i]) / (2 * Math.sin(SPLAY))));
  const along = soften(left.time.map((t, i) => (t + right.time[i]) / (2 * Math.cos(SPLAY))));
  // Inside the estuary the crests come at uneven distances.
  WAVES.each((x, z, i) => (along[i] += 9 * smoothstep(z, -890, -810) * Math.sin(along[i] * 0.03)));
  // The draft of the fan works straightens the waves on their way in.
  const mouth = WAVES.at(shaft.x + 25 * Math.sin(bearing), shaft.z + 25 * Math.cos(bearing));
  const [side0, out0] = [across[mouth], along[mouth] + 25];
  WAVES.each((x, z, i) => {
    const { side, out } = fromShaft(x, z);
    const drawn = smoothstep(-out, -42, -8) * smoothstep(-Math.abs(side), -44, -32);
    across[i] = lerp(across[i], side0 - side, drawn);
    along[i] = lerp(along[i], out0 - out, drawn);
  });
  // A wave loses height on its way around something, and where it breaks over shallow sand. Pools it cannot reach lie still.
  const deep = WAVES.each((x, z) => chart.depth[meters.at(x, z)]);
  const worn = spread(Float32Array.from(WAVES.each((x, z, i) => (sea[i] ? z : NEVER))), free.map((f, i) => f * (1 + 1.5 * (1 - smoothstep(deep[i], 1, 4)))));
  // The land takes it from the water beside it, but not from the far side of a pier.
  spread(worn, solid.map((s) => (s ? 4 : 0)));
  const open = Float32Array.from(WAVES.each((x, z, i) => (worn[i] < NEVER ? 1 / Math.sqrt(1 + 0.15 * Math.max(0, worn[i] - z)) : 0)));
  return {
    across, along, open,
    // Shallow sand, where the waves line up and break, and steep rock and walls, which throw them back.
    beach: soften(open.map((o, i) => smoothstep(o, 0.2, 0.5) * (1 - smoothstep(deep[i], 1, 5)))).map((b, i) => (open[i] ? b : 0)),
    wall: soften(Float32Array.from(WAVES.each((x, z, i) => (inDuct(x, z) ? 0 : smoothstep(-shore[i], -26, -3) * smoothstep(deep[i], 1, 4) * open[i])))),
  };
}

/** Spots along steep rock and walls where the swell breaks into spray, a few uneven meters apart. */
export function breaks(chart: Survey, wall: Float32Array) {
  const next = random(41);
  const spots: { x: number; z: number; steep: number }[] = [];
  const near = new Map<string, { x: number; z: number }[]>();
  const box = (x: number, z: number) => `${Math.floor(x / 8)} ${Math.floor(z / 8)}`;
  const solid = solidAt(chart);
  meters.each((x, z, i) => {
    if (z > QUAY || meters.isRim(i) || chart.depth[i] < 1 || solid(x, z)) return;
    const steep = wall[WAVES.at(x, z)];
    if (steep < 0.4 || ![-1, 1, -WIDE, WIDE].some((step) => chart.land[i + step])) return;
    const apart = 2 + 3.5 * next();
    for (const a of [-8, 0, 8]) for (const b of [-8, 0, 8]) if (near.get(box(x + a, z + b))?.some((spot) => Math.hypot(spot.x - x, spot.z - z) < apart)) return;
    const spot = { x, z, steep };
    spots.push(spot);
    near.set(box(x, z), [...(near.get(box(x, z)) ?? []), spot]);
  });
  return spots;
}

/** The current in every cell in meters a second, eastwards and southwards, when so much wells up in each. It follows the shores, and the open sea takes up what is left over. */
function current(solid: boolean[], well: Float32Array) {
  const { wide } = DRIFT;
  const push = new Float32Array(solid.length);
  const wet = [...push.keys()].filter((i) => !solid[i] && !DRIFT.isRim(i));
  const beside = wet.map((i) => [i - 1, i + 1, i - wide, i + wide].filter((n) => !solid[n]));
  for (let n = 0; n < 300; n++) for (let k = 0; k < wet.length; k++) {
    let sum = well[wet[k]];
    for (const n of beside[k]) sum += push[n];
    push[wet[k]] += 1.96 * (sum / Math.max(1, beside[k].length) - push[wet[k]]);
  }
  const fall = (i: number, step: number) => ((solid[i - step] ? 0 : push[i - step] - push[i]) + (solid[i + step] ? 0 : push[i] - push[i + step])) / 2;
  const flow = new Float32Array(solid.length * 2);
  for (const i of wet) flow.set([fall(i, 1), fall(i, wide)], i * 2);
  return flow;
}

/** The fan works drink the sea and the weir fills it at any time. The flood tide fills the whole estuary, and the ebb drains it again. */
export function currents(chart: Survey) {
  const solid = DRIFT.each(solidAt(chart));
  const steady = Float32Array.from(DRIFT.each((x, z) => (inDuct(x, z) && fromShaft(x, z).out < -60 ? -0.25 : 0)));
  for (let t = 0; t <= 1; t += 0.01) steady[DRIFT.at(crest(t, 102).x, crest(t, 102).z)] = 0.8;
  return { steady: current(solid, steady), flood: current(solid, steady.map(() => -0.03)) };
}
