import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { bearing, shaft } from "../../world/level";
import { woodsAt } from "../../world/hills";
import { boxAt, lower as lowest, random } from "../../world/place";
import type { Place } from "../place";
import { surfaces } from "./surfaces";
import type { Tools } from "../../world/city";

const { lerp, smoothstep } = MathUtils;
const up = new Vector3(0, 1, 0);
const turn = new Quaternion().setFromAxisAngle(up, bearing);
/** Coordinates from the shaft, with z running out of the duct towards the harbor. The sea lies at y −29. */
export const at = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(turn).add(shaft);
const back = turn.clone().invert();
const area: Place["area"] = [-250, -76, -704, -484];
export const SEA = -29;

// ---------------------------------------------------------------- the headland
/** How far the cliff comes forward at a spot along it. On the left it eases out into the hillside with slanting spurs, and on the right it draws back into the sea. */
export const cliffAt = (x: number) => 28 + 22 * smoothstep(-x, 30, 74) + 3.4 * smoothstep(-x, 28, 70) * Math.sin(x * 0.13 + 0.5) - 0.33 * Math.max(0, x - 46);
const wave = (a: number, b: number) => Math.sin(a) * Math.cos(b);
/** A sharp sawtooth-like ridge value from -1 to 1, for angular dipping rock faces instead of soft sine folds. */
const facet = (t: number) => 1 - 2 * Math.abs(((t % 1) + 1) % 1 - 0.5);
const slab = (t: number) => {
  const f = ((t % 1) + 1) % 1;
  return f < 0.72 ? f / 0.72 : 1 - (f - 0.72) / 0.28;
};
/** Angular buttresses, fault planes and dipping ledges, from about -1 to 1. */
const crags = (x: number, y: number) => {
  const dip = x * 0.042 + y * 0.022;
  const strata = slab(y * 0.095 + x * 0.036 + 0.18 * facet(x * 0.055)) * 2 - 1;
  const ribs = facet(dip * 1.15 + 0.3 * Math.sin(y * 0.06)) * 2 - 1;
  const cross = facet(x * 0.075 - y * 0.048 + 0.25) * 2 - 1;
  const grit = facet(x * 0.23 + y * 0.15) * 2 - 1;
  return 0.55 * ribs + 0.48 * strata + 0.30 * cross + 0.18 * grit;
};
/** Rows of the headland: up the cliff first, and then inland over the top. */
const FACE = 34;
const INLAND = [2.5, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78, 91, 105, 120, 136, 152, 170];
export const HEADLAND = { from: -102, to: 184, step: 1.6, rows: FACE + 1 + INLAND.length };
/** The land around the headland: the plain slope of the hill, up to a ridge that comes down towards the open sea like the hills behind it. */
const ground = (x: number, z: number) => lowest(-25.5 + 0.8 * (Math.abs(x) - 116), lerp(16, 74, MathUtils.clamp((z - area[2]) / (area[3] - area[2]), 0, 1)), 20);
export const inside = (x: number, z: number) => Math.min(x - area[0], area[1] - x, z - area[2], area[3] - z);

/** A point on the headland, measured from the shaft: `x` along the cliff and `row` up and over it. */
export function headland(x: number, row: number) {
  // One sweeping ridge up from the left hillside, peaking cleanly over the mouth, and descending toward the sea.
  const crown = Math.exp(-((x - 2) * (x - 2)) / (2 * 30 * 30));
  const leftDrop = 12 * smoothstep(-x, 26, 86);
  const rightDrop = 36 * smoothstep(x, 28, 158);
  const cragTop = 1.9 * (facet(x * 0.042 + 0.2) * 2 - 1) * (1 - 0.5 * smoothstep(-x, 20, 50)) + 0.8 * Math.sin(x * 0.19);
  const top = 39 + 8 * crown - leftDrop - rightDrop + cragTop;
  const s = Math.min(1, row / FACE);
  // Stepped dipping bedding ledges along the face.
  const level = s * 8 + 0.28 * x * 0.08 + 0.25 * Math.sin(x * 0.32);
  const y = lerp(SEA - 5, top, ((Math.floor(level) + smoothstep(level % 1, 0.1, 0.72) - 0.28 * x * 0.08 - 0.25 * Math.sin(x * 0.32)) / 8) * 0.32 + s * 0.68);
  const near = smoothstep(Math.hypot(x, y), 33, 44);
  const foot = smoothstep(-y, 17, 30);
  // Slanting spurs cross the left shoulder from the grassy hillside down toward the mouth.
  const spur = smoothstep(-x, 22, 54) * (3.6 * (facet((x * 0.065 + y * 0.032) + 0.15) * 2 - 1) + 2.0 * Math.sin(x * 0.17 + y * 0.09));
  const lean = s * 13 * smoothstep(-x, 26, 62);
  let z = cliffAt(x) - (s * s * 9 + lean) * near + (2.6 * crags(x, y) + 3.6 * foot + spur) * near - 0.6 * (1 - near);
  // A shelf is cut for the gallery and its stair.
  const cut = smoothstep(x, 26, 30) * smoothstep(-x, -98, -88);
  // It drops away below the stair, and stays closer under the rest of the gallery.
  if (y > lerp(-31, -16, smoothstep(x, 46, 62)) && y < 2) z = Math.min(z, lerp(z, cliffAt(x) - 0.5, cut));
  // Behind the gallery and the stair the rock is hewn straight, so that their struts and lamps have something to hold on to.
  const beyond = Math.max(0, y + 2, lerp(-24, -12, MathUtils.clamp((x - 23) / 24, 0, 1)) - y);
  z = Math.max(z, lerp(z, cliffAt(x) - 0.8 - beyond, cut));
  if (row <= FACE) return settle(new Vector3(x, y, z), row / FACE, 20);
  const deep = INLAND[row - FACE - 1];
  return settle(new Vector3(x, top + deep * 0.16 + 1.5 * wave(x * 0.2, deep * 0.23), z - deep), 1, 22 + 0.55 * deep);
}
/** How heavily soot and spray darken a spot on the headland, from 0 on the clean hillside to 1 tightly around the mouth rim. */
export function sootAt(local: Vector3, world: Vector3) {
  // Tight near-black halo close to the 32 m ring, easing through slate and warm gray over ~45 m.
  const ringDist = Math.max(0, Math.hypot(local.x, local.y - 2) - 31.5);
  const nearMouth = (1 - smoothstep(ringDist, 2, 42)) * smoothstep(local.z, 2, 24);
  const rim = (1 - smoothstep(ringDist, 1, 13)) * smoothstep(local.z, 10, 25);
  const eastCliff = smoothstep(local.x, 26, 56) * (1 - smoothstep(local.x, 100, 175)) * (1 - smoothstep(local.y, -10, 40)) * 0.58;
  // Upper crest stays clean so grass, moss, and stone pines sweep continuously across the top ridge.
  const crestClear = 1 - 0.85 * smoothstep(local.y, 28, 45);
  const spray = (1 - smoothstep(local.y, SEA + 1, SEA + 15)) * smoothstep(local.x, -62, -26) * 0.55;
  const edge = smoothstep(inside(world.x, world.z), 2, 24);
  return Math.min(1, Math.max(nearMouth * 0.72 * crestClear, rim * 0.98 * (1 - 0.45 * smoothstep(local.y, 34, 48)), eastCliff, spray) * edge);
}
/** Lets the land come down to `ground` along the edge of the place, where the hills take over. Inland it takes a wider stretch, so the slope stays green.
 * The foot of the cliff is not lifted with it: it stays in the sea, so that nobody sees in beneath. */
function settle(point: Vector3, high: number, wide = 26) {
  const { x, y, z } = at(point.x, point.y, point.z);
  const room = inside(x, z);
  const ours = smoothstep(room, 0, wide);
  const hill = ground(x, z);
  const blend = lerp(hill, y, ours);
  const height = high < 1 ? Math.max(lerp(Math.min(y, blend), blend, smoothstep(high, 0, 0.35)), -60) : Math.max(blend, hill);
  return new Vector3(x, room < 0 ? height - 0.2 : height, z);
}
export { FACE };

// ---------------------------------------------------------------- the walks
type Spot = [number, number, number];
/** The broken lower gallery crosses in front of the blades, from the frame of the bearing to the wall. */
export const LOWER = { x: 10, y: -18.6, z: 6.8, turn: 0.36, left: [-8.5, -2], right: [2, 12.6] } as const;
const lowerTurn = new Quaternion().setFromAxisAngle(up, bearing - LOWER.turn);
export const lower = (along: number, y = 0, across = 0) => new Vector3(along, y, across).applyQuaternion(lowerTurn).add(at(LOWER.x, LOWER.y, LOWER.z));
/** The gallery outside, from the mouth along the cliff. */
export const CLIFF_WALK = Array.from({ length: 16 }, (_, i): Spot => [27.3 + i * 4, -7, cliffAt(27.3 + i * 4) + 1.9]);
/** Strong lamps beside the three arms of the bearing, for the crew that greases it. */
export const HUB_LAMPS = [0, 1, 2].map((i) => Math.PI / 2 + 0.38 + (i * 2 * Math.PI) / 3).map((a): Spot => [4.3 * Math.cos(a), 4.3 * Math.sin(a) - 0.3, 5.85]);
/** Everything that has a caged lamp, measured from the shaft. The models hang them there. */
export const LAMPS: Spot[] = [
  [29.1, -4.75, 27], [29.1, -4.75, 21], [29.1, -4.75, 16.4], [29.1, -4.75, 11], [29.1, -4.75, 6.4],
  [35.1, -4.75, 7.4], [35.1, -4.75, 1.4], [35.1, -4.75, -4.6],
  [24.2, -16.3, 14], [23.9, -16.3, 21],
  ...HUB_LAMPS,
  ...CLIFF_WALK.filter((_, i) => i % 2).map(([x, y, z]): Spot => [x, y + 2.2, z - 1.15]),
];

const steel = (x: number, top: number, z: number, long: number, high: number, wide: number) =>
  ({ center: at(x, top - high / 2, z), half: new Vector3(long / 2, high / 2, wide / 2), turn, surface: "steel" });

export const fanWorks: Place = {
  surfaces,
  name: "fan-works",
  area,
  weather: "dusk",
  mood: { sky: [0.22, 0.32, 0.56], bounce: 0.7, drama: 1.35, haze: 0.8, lamps: 1, exposure: 1 },
  edge: 7,
  ground,
  // The cliff stands steeper than the land of the hills knows. Near the edge of the place it sinks under water, and the hills take over.
  cliff(x, z) {
    if (inside(x, z) < 12) return false;
    const { x: along, z: out } = new Vector3(x, 0, z).sub(shaft).applyQuaternion(back);
    return Math.abs(along) > 30 && along > HEADLAND.from && along < HEADLAND.to && out < cliffAt(along) + 4;
  },
  // Deep right up to the rock, which goes down as far.
  seabed: (x, z) => (inside(x, z) > 0 ? SEA - 5 : undefined),
  shore: { laps: [[-15, 62], [-20, 30], [0, 19], [22, 29], [46, 32]].map(([x, z]) => at(x, 0, z)).map(({ x, z }) => [x, z]) },
  views: {
    mouth: { stand: at(-14, -23.5, 77).toArray(), yaw: bearing - 0.52, pitch: 0.15, weather: "dusk", at: 4.3 },
    catwalk: { stand: at(27.8, -7, 16.4).toArray(), yaw: bearing + 0.35, pitch: -0.1, weather: "dusk", at: 15.3 },
    pressure: { stand: at(-3, -22.3, 18.6).toArray(), yaw: bearing - 0.4, pitch: 0.14, weather: "dusk", at: 12.3, painting: "studies/pressure.webp" },
  },
  layOut(tools: Tools) {
    const { solid, build, hold, light, put } = tools;
    for (const [x, y, z] of LAMPS) {
      const spot = at(x, y, z);
      light(spot.x, spot.y, spot.z, 6, [1, 0.42, 0.07], 0.35);
    }
    // What the fan sheds on the rock and the water in front of it.
    const glow = at(5, -9, 36);
    light(glow.x, glow.y, glow.z, 62, [1, 0.46, 0.07], 2);
    // The lining, and the guard in front of the moving blades.
    for (let i = 0; i < 40; i++) {
      const radial = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (i * Math.PI) / 20);
      const center = new Vector3(0, 32.2, 14).applyQuaternion(radial).applyQuaternion(turn).add(shaft);
      if (center.y < -28) continue;
      // The turn into the side bore is open.
      const bored = i === 28 || i === 29;
      const spans = bored ? [[-0.5, 6.3], [9.7, 29.3]] : [[-0.5, 29.3]];
      for (const [a, b] of spans) {
        // Beside the passage around the rotor the lining is thin.
        const thick = bored && a < 0 ? 0.6 : 2;
        const slab = center.clone().add(new Vector3(0, thick - 2, 0).applyQuaternion(radial).applyQuaternion(turn)).add(new Vector3(0, 0, (a + b) / 2 - 14).applyQuaternion(turn));
        solid.push({ center: slab, half: new Vector3(2.6, thick, (b - a) / 2), turn: turn.clone().multiply(radial), surface: "steel" });
      }
    }
    solid.push(steel(0, 32, 1, 64, 66, 1));
    // The bearing and the three arms that hold it.
    solid.push(steel(0, 2.4, 3.6, 4.8, 4.8, 3.4));
    for (const i of [0, 1, 2]) {
      const arm = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (i * Math.PI * 2) / 3);
      solid.push({ center: new Vector3(0, 16, 4).applyQuaternion(arm).applyQuaternion(turn).add(shaft), half: new Vector3(0.57, 14.5, 0.62), turn: turn.clone().multiply(arm), surface: "steel" });
    }

    for (const [a, b] of [LOWER.left, LOWER.right]) {
      const m = (a + b) / 2;
      solid.push({ center: lower(m, -0.27), half: new Vector3((b - a) / 2, 0.27, 1.5), turn: lowerTurn, surface: "steel" });
      // The rail towards the mouth ends where the gallery along the wall begins.
      for (const s of [-1, 1]) {
        const end = s > 0 && b > 5 ? b - 3 : b;
        solid.push({ center: lower((a + end) / 2, 0.55, s * 1.4), half: new Vector3((end - a) / 2, 0.55, 0.04), turn: lowerTurn, surface: "steel" });
      }
    }
    solid.push({ center: lower(LOWER.left[0], 0.55), half: new Vector3(0.04, 0.55, 1.4), turn: lowerTurn, surface: "steel" });
    // Along the wall to the mouth.
    solid.push(steel(21.9, -18.6, 20.5, 3, 0.24, 19.4), steel(20.5, -17.5, 22.7, 0.08, 1.1, 19));

    // Upper gallery and the three metre break before the way into the side bore.
    for (const [a, b] of [[-3, 15.4], [18.4, 23]]) {
      const z = 28 - (a + b) / 2;
      solid.push(steel(28.15, -7, z, 1.8, 0.25, b - a), steel(27.31, -5.9, z, 0.08, 1.1, b - a));
    }
    solid.push(
      steel(29.85, 1, 19, 1.4, 12, 19),
      // The wall over, under and behind the way into the side bore.
      steel(29.85, 1, 7, 1.4, 4.6, 5),
      steel(29.85, -7.1, 7, 1.4, 4.3, 5),
      steel(29.85, -3.6, 5.5, 1.4, 3.6, 2),
      steel(28.15, -3.75, 5, 2.7, 3.25, 1.4),
      steel(32.23, -7, 8, 6.36, 0.25, 3),
      steel(32.23, -3.6, 8, 6.36, 0.4, 3),
      steel(32.23, -4, 9.6, 6.36, 3, 0.2),
      steel(30.73, -4, 6.4, 3.36, 3, 0.2),
      steel(33.9, -7, 0.25, 3, 0.25, 12.5),
      steel(33.9, -3.6, 0.25, 3, 0.4, 12.5),
      steel(32.3, -4, 0.25, 0.2, 3, 12.5),
      steel(35.5, -4, 1.75, 0.2, 3, 15.5),
      steel(33.9, -4, -6, 3.4, 3, 0.2),
    );
    // The gallery along the cliff.
    CLIFF_WALK.slice(1).forEach((to, i) => {
      const [a, b] = [at(...CLIFF_WALK[i]), at(...to)];
      const way = b.clone().sub(a);
      const along = new Quaternion().setFromAxisAngle(up, Math.atan2(-way.z, way.x));
      const middle = a.lerp(b, 0.5);
      const box = (y: number, off: number, high: number, wide: number) => ({ center: middle.clone().add(new Vector3(0, y, off).applyQuaternion(along)), half: new Vector3(way.length() / 2 + 0.1, high / 2, wide / 2), turn: along, surface: "steel" });
      solid.push(box(-0.125, 0, 0.25, 1.8));
      const [low, wall] = [i < 6 ? -22 : -13, box(0, -3.4, 0, 2)];
      wall.half.y = (2 - low) / 2;
      wall.center.y += (low + 2) / 2 + 7;
      if (i) solid.push({ ...wall, surface: "hillside" });
      // The stair comes up through a gap in the rail.
      if (i !== 5) solid.push(box(0.55, 0.86, 1.1, 0.08));
    });
    const last = CLIFF_WALK[CLIFF_WALK.length - 1];
    solid.push(steel(last[0], last[1] + 1.1, last[2], 0.1, 1.1, 1.8));

    /** A slab from one spot to another, for gangways and stairs. */
    const slab = (from: Spot, to: Spot, wide: number, surface = "stair") => {
      const [a, b] = [at(...from), at(...to)];
      const path = b.clone().sub(a);
      const rotation = new Quaternion().setFromAxisAngle(up, Math.atan2(path.x, path.z)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.asin(path.y / path.length())));
      const box = { center: a.lerp(b, 0.5).add(new Vector3(0, -0.15, 0).applyQuaternion(rotation)), half: new Vector3(wide / 2, 0.15, path.length() / 2), turn: rotation, surface };
      solid.push(box);
      return box;
    };
    /** A rail beside such a slab. */
    const guard = (from: Spot, to: Spot) => {
      const box = slab([from[0], from[1] + 1.1, from[2]], [to[0], to[1] + 1.1, to[2]], 0.08, "steel");
      box.center.y -= 0.4;
      box.half.y = 0.55;
    };
    for (const { path, wide, guards } of WALKS) guards.forEach((sides, i) => {
      const [from, to] = [path[i], path[i + 1]];
      const box = slab(from, to, wide, from[1] === to[1] ? "steel" : "steel_stair");
      // At a bend both stretches run on to its outer corner.
      const [before, after] = [i, i + 1].map((k) => bend(path, k) * (wide / 2));
      box.half.z += (before + after) / 2;
      box.center.add(new Vector3(0, 0, (after - before) / 2).applyQuaternion(box.turn));
      for (const side of sides) {
        const rail = beside(path, side * (wide / 2 - 0.08));
        guard(rail[i], rail[i + 1]);
      }
    });
    // The rail of the gallery goes on beside the landing.
    const outer = beside(CLIFF_WALK, -0.82);
    guard([49.6, -7, lerp(outer[5][2], outer[6][2], (49.6 - outer[5][0]) / (outer[6][0] - outer[5][0]))], outer[6]);
    // Under the gallery along the cliff and the stair up to it. The other gangways are too low for Pim to hang clear of the sea.
    const under = ([x, y, z]: Spot) => at(x, y - 0.7, z);
    hold(...CLIFF_WALK.map(under));
    hold(under(CLIFF_STAIR.from), under(CLIFF_STAIR.to));

    // The stage in the middle of the channel stands on a block of concrete.
    const [x, y, z] = STAGE;
    solid.push(steel(x, y, z, 3.4, 9, 3), steel(x + 1.62, y + 1.1, z, 0.08, 1.1, 3), steel(x, y + 1.1, z + 1.42, 3.4, 1.1, 0.08));

    // The crane rail in the crown, hung on two rods.
    for (const x of [-6.6, 0.6]) solid.push(steel(x, 32, 12, 0.13, 33, 0.13));
    solid.push(steel(-3, -1, 12, 8, 0.9, 0.4));
    hold(at(-7, -2.03, 12), at(1, -2.03, 12));

    // A stone mole runs out from the quay.
    const mole = (x: number, top: number, z0: number, z1: number, wide: number) => boxAt(x, top, (z0 + z1) / 2, wide, top + 32, z0 - z1);
    build("ashlar_wet", mole(-85.4, -21.9, -476, -505, 8));
    build("fan_flags", boxAt(-85.4, -21.5, (-476.04 - 504.6) / 2, 7.4, 0.42, 504.6 - 476.04));
    // Its ramp comes up out of the sand.
    const [foot, head] = [new Vector3(-85.4, -26.9, -461.5), new Vector3(-85.4, -21.5, -476)];
    const rise = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.atan2(head.y - foot.y, foot.z - head.z));
    const ramp = (wide: number, under: number, high: number, trimEnd = 0) => ({ center: foot.clone().lerp(head, 0.5).add(new Vector3(0, -under - high / 2, 0).applyQuaternion(rise)), half: new Vector3(wide / 2, high / 2, foot.distanceTo(head) / 2 - trimEnd), turn: rise, surface: "stair" });
    build("ashlar_wet", ramp(8, 0.4, 5, 0.04));
    build("fan_flags", ramp(7.4, 0, 0.44));

    // The rock is solid in slabs that follow it.
    const { from, to, step, rows } = HEADLAND;
    const long = 2;
    // On top, where Pim can walk, each row has its own slabs, so none of them sticks out over the next.
    for (let i = 0; from + (i + long) * step <= to; i += long) for (let row = 0; row + 1 < rows; row += row < FACE ? 2 : 1) {
      const next = row < FACE ? row + 2 : row + 1;
      const [x0, x1] = [from + i * step, from + (i + long) * step];
      const corners = [headland(x0, row), headland(x1, row), headland(x0, next), headland(x1, next)];
      const middle = corners.reduce((sum, c) => sum.add(c), new Vector3()).divideScalar(4);
      const here = middle.clone().sub(shaft).applyQuaternion(back);
      if (inside(middle.x, middle.z) < -2 || Math.max(...corners.map((c) => c.y)) < -30) continue;
      if (row < FACE && Math.hypot(here.x, here.y) < 35) continue;
      // The shelf for the gallery has a flat wall of its own.
      if (row < FACE && here.x > 28 && here.x < 88 && here.y > (here.x < 52 ? -26 : -15) && here.y < -1) continue;
      const across = corners[1].clone().sub(corners[0]).add(corners[3]).sub(corners[2]).normalize();
      const over = corners[2].clone().sub(corners[0]).add(corners[3]).sub(corners[1]).normalize();
      const out = across.clone().cross(over).normalize();
      over.crossVectors(out, across).normalize();
      const wide = Math.max(...corners.map((c) => Math.abs(c.clone().sub(middle).dot(across))));
      const tall = Math.max(...corners.map((c) => Math.abs(c.clone().sub(middle).dot(over))));
      solid.push({ center: middle.addScaledVector(out, -1.5), half: new Vector3(wide, 1.5, tall), turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, out, over.negate())), surface: "hillside" });
    }

    // Wind-bent pines and scrub on the top, and broken rock at the foot.
    const roll = random(61);
    /** A spot on the headland as it is drawn, with straight lines between its columns. */
    const drawn = (x: number, row: number) => {
      const column = (x - from) / step, i = Math.floor(column);
      return headland(from + i * step, row).lerp(headland(from + (i + 1) * step, row), column - i);
    };
    for (let x = -96; x < 176; x += 2.6) {
      for (const row of [FACE - 2, FACE - 1, FACE, FACE + 1, FACE + 2, FACE + 4, FACE + 6, FACE + 8, FACE + 10, FACE + 12]) {
        const atX = x + roll() * 2.4;
        const spot = drawn(atX, row);
        if (inside(spot.x, spot.z) < 3 || spot.y < -20) continue;
        const here = spot.clone().sub(shaft).applyQuaternion(back);
        const soot = sootAt(here, spot);
        const luck = roll();
        // Lush olive scrub and stone pines follow the green ridge over the fan; lower cliff walls shed plants into soot and rock.
        const maxSoot = row >= FACE ? 0.95 : 0.68;
        if (soot > maxSoot || (row < FACE && luck < smoothstep(soot, 0.25, maxSoot) * 0.72)) continue;
        if (row < FACE) {
          const below = drawn(atX, row - 1);
          if (spot.y - below.y > spot.distanceTo(below) * 0.88) continue;
        }
        const place = { x: spot.x, y: spot.y - 0.5, z: spot.z, turn: roll() * 6 };
        if (row > FACE && luck < (row < FACE + 4 ? 0.045 : 0.04)) put("hill-pine", { ...place, scale: 0.42 + roll() * 0.34 });
        else if (luck < (row >= FACE - 2 ? 0.78 : 0.55)) put("hill-scrub", { ...place, scale: 0.38 + roll() * 0.52 });
        else if (row > FACE + 3 && luck < 0.82) put("hill-oak-1", { ...place, scale: 0.45 + roll() * 0.38 });
      }
      const foot = at(x, SEA, cliffAt(x) + 3.4 + roll() * 2.5);
      // Keep broken coastal rocks all along the cliff foot, including where the left grassy bank meets the cliff.
      if (Math.abs(x) > 33 && roll() < 0.85 && (inside(foot.x, foot.z) > 4 || (x < -33 && x > -68))) put("hill-crag", { x: foot.x, y: foot.y - 1.5, z: foot.z, turn: roll() * 6, scale: 0.48 + roll() ** 2 * 0.85 });
    }
    // A cluster of weathered boulders bridges the grassy bank right beside the retaining wall into the cliff foot.
    for (const [bx, by, bz, s] of [[-46, -0.4, 39, 1.05], [-49, 0.1, 42, 1.3], [-52, 0.2, 45, 1.0], [-55, 0.1, 48, 1.25], [-58, -0.1, 50, 0.95], [-61, -0.4, 52, 0.95], [-43, -0.6, 37, 0.75]]) {
      const boulder = at(bx, SEA + by, bz);
      put("hill-crag", { x: boulder.x, y: boulder.y, z: boulder.z, turn: roll() * 6, scale: s });
    }
  },
};

export const STAGE: Spot = [1, -22.3, 19];
/** How far a bend in a path turns, as the tangent of half its angle. */
function bend(path: Spot[], i: number) {
  if (!i || i === path.length - 1) return 0;
  const [a, b] = [path[i - 1], path[i]].map((spot, k) => Math.atan2(path[i + k][2] - spot[2], path[i + k][0] - spot[0]));
  return Math.abs(Math.tan((b - a) / 2));
}
/** The line that runs `off` to the left of a path, with its corners cut so that both sides of a bend meet. */
function beside(path: Spot[], off: number) {
  const ways = path.slice(1).map(([x, , z], i) => Math.atan2(z - path[i][2], x - path[i][0]));
  return path.map(([x, y, z], i): Spot => {
    const [a, b] = [ways[Math.max(0, i - 1)], ways[Math.min(i, ways.length - 1)]];
    const k = off / (1 + Math.cos(b - a));
    return [x + k * (Math.sin(a) + Math.sin(b)), y, z - k * (Math.cos(a) + Math.cos(b))];
  });
}
export const CLIFF_STAIR: { from: Spot; to: Spot } = { from: [23, -18.6, 31.5], to: [46.8, -7, 31.5] };
/** Gangways and stairs between the galleries. `guards` says for each stretch on which sides a rail stands: 1 is the left on the way there. */
const WALKS: { path: Spot[]; wide: number; guards: number[][] }[] = [
  // From the mole to the cliff on the left, along it into the mouth, and out to the stage.
  {
    path: [[-14.2, -23.46, 70.2], [-34.8, -23.5, 51.7], [-28.25, -22.3, 33.1], [-18.2, -22.3, 30.9], [-18.2, -22.3, 19], [-10, -22.3, 19], [-0.7, -22.3, 19]],
    wide: 1.8,
    guards: [[1, -1], [1, -1], [1, -1], [1, -1], [1, -1], [-1]],
  },
  // Up the cliff on the right, from the lower gallery to the landing beside the upper.
  { path: [[20.4, -18.6, 31.2], [23.4, -18.6, 31.2]], wide: 2, guards: [[-1]] },
  { path: [[23, -18.62, 30], [23, -18.62, 30.9]], wide: 0.8, guards: [[1]] },
  { path: [CLIFF_STAIR.from, CLIFF_STAIR.to], wide: 1.4, guards: [[1, -1]] },
  { path: [[46.8, -7, 31], [49.6, -7, 31]], wide: 2.4, guards: [[-1]] },
  { path: [[49.2, -7, 32.2], [49.2, -7, 30.2]], wide: 0.8, guards: [[-1]] },
];
