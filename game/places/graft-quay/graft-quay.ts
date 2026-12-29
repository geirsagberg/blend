// Graft Quay: a rooftop tree nursery on a single forked trunk, north of the orchards. A freight airship circles it with whole trees.
import { Quaternion, Vector3 } from "three";
import { type Box, GROUND } from "../../world/level";
import { AMBER, MOSS, RUNOFF, RUST, boxAt, matrixAt } from "../../world/place";
import { part } from "../../world/shapes";
import type { Tools } from "../../world/city";
import type { Place } from "../place";
import { GATE } from "../orchards/orchards";
import { ship } from "./ship";
import { FACING, MAST, blades } from "./sail";
import { SHIP_SURFACES } from "./ship.surfaces";
import { NURSERY_SURFACES } from "./surfaces";

/** The deck: x from and to, z from and to, its top and how thick the slab is. */
export const QUAY = { x0: -107.4, x1: -83, z0: -63, z1: -45, top: 40, thick: 1.3 };
/** Where the deck has no rail: the landing in front, as x from and to. */
const LANDING = [-102.6, -87.2];
/** The middle of the trunk, its size at the foot and under the fork, and the floor of the fork. */
export const TRUNK = { x: -95, z: -54, wide: 11, deep: 8.8, fork: 16 };
const UNDER = QUAY.top - QUAY.thick;
/** How far the middle of a branch is from the middle of the trunk, `y` meters up. Branches stand almost straight and then sweep out. */
export function branchAt(y: number) {
  const t = Math.max(0, Math.min(1, (y - TRUNK.fork) / (UNDER - TRUNK.fork)));
  const out = 1 - Math.sqrt(1 - t * t);
  return { x: 4.2 + 4 * out, z: 3.1 + 3.7 * out, wide: 2.6 + 1.6 * out, deep: 2.6 + 1.2 * out };
}
/** The service beam across the near fork, under which Pim swings through. */
export const BEAM = { y: 34, z: TRUNK.z + branchAt(34).z, half: branchAt(34).x - branchAt(34).wide / 2 };
/** The stair on the west side. Its flights run between `south` and `north` along the trunk, and closer together between the branches. */
export const STAIR = { wide: 1.4, south: -49.2, north: -58.8, landing: 1.6 };
const LOW = 8, HIGH = 5;
export const LEVELS = [...Array.from({ length: LOW + 1 }, (_, i) => GROUND + ((TRUNK.fork - GROUND) * i) / LOW), ...Array.from({ length: HIGH }, (_, i) => TRUNK.fork + ((QUAY.top - TRUNK.fork) * (i + 1)) / HIGH)];
/** The hatch in the deck where the stair comes up. */
export const HATCH = { x0: -106.3, x1: -103.2, z0: -57.6, z1: -50.6 };
/** Where a flight turns, by its number, and its two lanes. Below the fork they hug the trunk, and above it they climb clear of the branches. */
export const turnsAt = (flight: number) => (flight < LOW ? [STAIR.south, STAIR.north] : [HATCH.z1 + 0.2, HATCH.z0 - 0.2]);
export const lanesAt = (flight: number) => (flight < LOW ? [-101.3, -102.8] : [-104, -105.5]);

/** The orange trees on the deck in their tubs: x, z, how far they are turned, how big, and which tree. `draw.ts` draws the trees. */
export const TREES = [
  [-101.7, -48.2, 0.05, 1, 0], [-101.6, -51.1, 1.62, 0.86, 1], [-101.75, -57.3, 3.1, 0.94, 2], [-101.6, -60.7, 0.02, 0.78, 0],
  [-85.3, -50.2, 1.5, 0.92, 1], [-84.9, -53.1, 4.75, 0.72, 2], [-104.8, -61, 0.1, 0.66, 1],
] as const;

function layOut(tools: Tools) {
  const { build, trim, solid, put, place, mark, light, hold, meet } = tools;
  const { x0, x1, z0, z1, top, thick } = QUAY;
  const at = { x: TRUNK.x, y: 0, z: TRUNK.z };
  for (const name of ["trunk", "deck", "stair"]) put(`graft-quay-${name}`, at);
  put("graft-quay-beam", { ...at, z: BEAM.z });
  // The foot of the trunk, and the door in it.
  solid.push(boxAt(TRUNK.x, GROUND + 0.7, TRUNK.z, 12, 1, 9.8, "concrete"), boxAt(TRUNK.x + 1.2, GROUND + 2.8, TRUNK.z + 4.7, 1.6, 2.8, 0.7, "concrete"));

  const slabs = [[x0, HATCH.x0, z0, z1], [HATCH.x1, x1, z0, z1], [HATCH.x0, HATCH.x1, z0, HATCH.z0], [HATCH.x0, HATCH.x1, HATCH.z1, z1]];
  for (const [a, b, c, d] of slabs) {
    // The broad part is a terrace, so that it wears like one.
    solid.push(boxAt((a + b) / 2, top, (c + d) / 2, b - a, thick, d - c, a === HATCH.x1 ? "terrace" : "slab"));
    trim("quay_paving", boxAt((a + b) / 2, top, (c + d) / 2, b - a, 0.1, d - c));
  }
  // The paving is cast in bays, with a joint of tar between them.
  for (const x of [-99.6, -96.4, -93.2, -90, -86.8]) trim("quay_joint", boxAt(x, top + 0.004, (z0 + z1) / 2, 0.025, 0.02, z1 - z0 - 0.6));
  for (const z of [-59.6, -56.2, -52.8, -49.4]) trim("quay_joint", boxAt((HATCH.x1 + x1) / 2, top + 0.004, z, x1 - HATCH.x1 - 0.5, 0.02, 0.025));
  // Rain runs across the deck to a drain before the landing, and from the scuppers down the edge of the slab.
  trim("quay_steel", boxAt(-93.2, top + 0.006, z1 - 0.75, 19, 0.02, 0.34));
  trim("grating", boxAt(-93.2, top + 0.012, z1 - 0.75, 19, 0.02, 0.26));
  for (const [x, z, turn] of [[-105.6, z1, 0], [-83.5, z1, 0], [-103, z0, Math.PI], [-86, z0, Math.PI], [x1, -50.5, Math.PI / 2], [x1, -60, Math.PI / 2], [x0, -48, -Math.PI / 2], [x0, -60, -Math.PI / 2]]) mark(RUNOFF, x, top - 0.9, z, 0.7, 0.9, turn);

  solid.push(boxAt(TRUNK.x, TRUNK.fork, TRUNK.z, TRUNK.wide, TRUNK.fork - GROUND, TRUNK.deep, "cast"));
  const SLICES = 9;
  for (let i = 0; i < SLICES; i++) {
    const [low, high] = [i, i + 1].map((k) => TRUNK.fork + (UNDER - TRUNK.fork) * Math.sin((k / SLICES) * (Math.PI / 2)));
    const { x, z, wide, deep } = branchAt((low + high) / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.push(boxAt(TRUNK.x + sx * x, high, TRUNK.z + sz * z, wide, high - low, deep, "cast"));
  }
  solid.push(boxAt(TRUNK.x, BEAM.y + 0.8, BEAM.z, BEAM.half * 2 + 0.3, 0.7, 0.5, "girder"));
  hold(new Vector3(TRUNK.x - BEAM.half + 0.8, BEAM.y, BEAM.z), new Vector3(TRUNK.x + BEAM.half - 0.8, BEAM.y, BEAM.z));

  // A curb and paving around the foot, like that of the houses.
  build("pavement", boxAt(TRUNK.x, GROUND + 0.14, TRUNK.z, TRUNK.wide + 5, 0.3, TRUNK.deep + 5));
  light(TRUNK.x + 1.2, GROUND + 2.9, TRUNK.z + 5.5, 8, AMBER, 0.9);

  // The stair winds up in two lanes. A landing joins them at every turn.
  const guard = (x: number, y: number, z: number, wide: number, deep: number) => solid.push(boxAt(x, y + 1.1, z, wide || 0.07, 1.1, deep || 0.07, "steel"));
  const walk = (x: number, z: number, wide: number, deep: number, y: number = TRUNK.fork) => solid.push(boxAt(x, y, z, wide, 0.16, deep, "grating"));
  for (let i = 0; i + 1 < LEVELS.length; i++) {
    const [low, high] = [LEVELS[i], LEVELS[i + 1]];
    const [from, to] = i % 2 ? turnsAt(i).toReversed() : turnsAt(i);
    const x = lanesAt(i)[i % 2];
    const run = to - from, rise = high - low;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(rise / run));
    const half = new Vector3(STAIR.wide / 2, 0.12, Math.hypot(rise, run) / 2);
    const middle = new Vector3(x, (low + high) / 2, (from + to) / 2);
    solid.push({ center: middle.clone().add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
    for (const s of [-1, 1]) solid.push({ center: middle.clone().add(new Vector3(s * (STAIR.wide / 2 + 0.02), 0.62, 0)), half: new Vector3(0.035, 0.45, half.z - 0.2), turn, surface: "steel" });
    if (i + 2 === LEVELS.length) continue;
    const end = to + Math.sign(run) * STAIR.landing;
    const [inner, outer] = [lanesAt(i)[0] + STAIR.wide / 2, lanesAt(i + 1)[1] - STAIR.wide / 2];
    walk((inner + outer) / 2, (to + end) / 2, inner - outer, STAIR.landing, high);
    guard((inner + outer) / 2, high, end, inner - outer, 0);
    for (const side of [inner, outer]) guard(side, high, (to + end) / 2, 0, STAIR.landing);
    // The same lamps as in stair() of graft_quay.py.
    if (i % 2) light(inner - 0.47, high + 2.1, end - Math.sign(run) * 0.12, 6, AMBER, 0.7);
  }
  // At the fork a short gangway leads from the landing to the next flight, and a gallery along the trunk and in between the two western branches.
  const [near, short] = [lanesAt(LOW)[0], turnsAt(LOW)[0]];
  walk(near, (STAIR.south + short) / 2, STAIR.wide, STAIR.south - short);
  for (const s of [-1, 1]) guard(near + s * STAIR.wide / 2, TRUNK.fork, (STAIR.south + short) / 2, 0, STAIR.south - short);
  const [wall, edge, end] = [TRUNK.x - TRUNK.wide / 2, lanesAt(0)[0] - STAIR.wide / 2, TRUNK.z - 1.8];
  walk((edge + wall) / 2, (STAIR.south + end) / 2, wall - edge, STAIR.south - end);
  guard((edge + wall) / 2, TRUNK.fork, end, wall - edge, 0);
  guard(edge, TRUNK.fork, (STAIR.south + end) / 2, 0, STAIR.south - end);

  // The same railing as in the orchard guards the hatch and the edges of the deck. Only the landing in front is open.
  const fence = (x: number, z: number, dx: number, dz: number) => {
    const n = Math.max(1, Math.round((Math.abs(dx) + Math.abs(dz)) / 2)), turn = dx ? 0 : Math.PI / 2;
    for (let i = 0; i <= n; i++) {
      place("orchards-post", matrixAt({ x: x + (dx * i) / n, y: top + 0.05, z: z + (dz * i) / n, turn }));
      if (i < n) place("orchards-rail", matrixAt({ x: x + (dx * (i + 0.5)) / n, y: top + 0.05, z: z + (dz * (i + 0.5)) / n, turn }).scale(new Vector3((Math.abs(dx) + Math.abs(dz)) / n / 2, 1, 1)));
    }
    guard(x + dx / 2, top, z + dz / 2, Math.abs(dx), Math.abs(dz));
  };
  for (const x of [HATCH.x0, HATCH.x1]) fence(x, HATCH.z0, 0, HATCH.z1 - HATCH.z0);
  fence(HATCH.x0, HATCH.z1, HATCH.x1 - HATCH.x0, 0);
  for (const x of [x0 + 0.2, x1 - 0.2]) fence(x, z0 + 0.2, 0, z1 - z0 - 0.4);
  fence(x0 + 0.2, z1 - 0.2, LANDING[0] - x0 - 0.2, 0);
  fence(LANDING[1], z1 - 0.2, x1 - 0.2 - LANDING[1], 0);
  fence(x0 + 0.2, z0 + 0.2, x1 - x0 - 0.4, 0);

  // The nursery itself: orange trees that wait for the ship, this winter's grafts, and the bench where they are made.
  for (const [x, z, turn, scale, kind] of TREES) {
    put(`graft-quay-tub-${kind % 2}`, { x, y: top, z, turn: turn * 0.06 });
    mark(RUST, x + 0.3, top + 0.012, z + 1.25, 2.3, 1.1, turn, true);
    put(`graft-quay-litter-${kind % 2}`, { x, y: top, z, turn: turn * 2 });
    solid.push(boxAt(x, top + 1.37, z, 1.98, 1.37, 1.98, "wood"), boxAt(x, top + 2.6, z, 0.24, 1.3, 0.24, "wood"));
  }
  for (const [i, [x, z]] of [[-105.6, -47.6], [-85.4, -46.6]].entries()) {
    put(`graft-quay-trough-${i}`, { x, y: top, z });
    solid.push(boxAt(x, top + 0.7, z, 3.05, 0.7, 1.35, "wood"));
  }
  // One tub is on its way to the landing.
  // The columns of the stair, from the ground to the fork and from there to the deck.
  for (const s of [-1, 1]) {
    for (const x of [-5.62, -8.48]) solid.push(boxAt(TRUNK.x + x, TRUNK.fork, TRUNK.z - s * 6.36, 0.22, TRUNK.fork - GROUND, 0.22, "steel"));
    const low = s < 0 ? TRUNK.fork : LEVELS[LOW + 1];
    for (const x of [-8.28, -11.22]) solid.push(boxAt(TRUNK.x + x, UNDER, TRUNK.z + (s < 0 ? 5.18 : -5.38), 0.16, UNDER - low, 0.16, "steel"));
  }
  put("graft-quay-trolley", { x: -98.6, y: top, z: -59.4 });
  put("graft-quay-tub-1", { x: -98.6, y: top + 0.62, z: -59.4 });
  solid.push(boxAt(-98.6, top + 2, -59.4, 1.98, 2, 2.5, "wood"));
  // The ship sets its three tubs down on these squares, as far apart as they hang. The first lies over the rails of the trolley.
  for (const x of [-98.6, -94.4, -90.2]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    trim("quay_yellow", boxAt(x + sx * 0.98, top + 0.005, -48 + sz * 1.21, 0.52, 0.02, 0.1));
    trim("quay_yellow", boxAt(x + sx * 1.19, top + 0.005, -48 + sz * 0.98, 0.1, 0.02, 0.36));
  }
  put("graft-quay-tools", { x: -85.4, y: top, z: -59.8, turn: 0.35 });
  solid.push(boxAt(-85.2, top + 0.4, -59.9, 1.2, 0.4, 0.9, "canvas"));
  put("fruit-crates", { x: -101.8, y: top, z: -54.2, turn: 1.6 });
  // Two bays of the paving have been cast anew. Moss grows along the back kerb.
  for (const [x, z] of [[-94.8, -51.1], [-88.4, -54.5]]) trim("quay_recast", boxAt(x, top + 0.003, z, 3.17, 0.02, 3.37));
  // Tubs and tie-down rings have left rust where they stood wet.
  for (const [x, z, turn] of [[-97.7, -47.1, 0.4], [-95.3, -48.8, 2.1], [-93.4, -47.2, 1.2], [-91.2, -49.1, 3.3], [-89.2, -46.9, 5], [-94.3, -49.9, 0.8], [-90.1, -49.7, 4], [-99.9, -55.6, 2.6], [-87.1, -56.2, 1.7]]) mark(RUST, x, top + 0.012, z, 0.9, 0.7, turn, true);
  for (const x of [-105, -96.5, -91.4, -86]) mark(MOSS, x, top + 0.012, z0 + 0.5, 2.6, 0.5, Math.PI, true);
  meet("docker", new Vector3(-88.4, top, -52.4), new Vector3(-94, top, -36));
  put("graft-quay-bench", { x: -84.2, y: top, z: -55.6, turn: -Math.PI / 2 });
  solid.push(boxAt(-84.2, top + 0.93, -55.6, 0.85, 0.93, 2.4, "wood"), boxAt(-83.8, top + 1.78, -55.6, 0.08, 0.85, 2.3, "wood"));
  put("graft-quay-reel", { x: -90, y: top, z: -62.2, turn: Math.PI });
  solid.push(boxAt(-90, top + 1.05, -62.2, 0.62, 1.05, 0.7, "steel"));

  put("graft-quay-mast", { x: MAST.x, y: MAST.y, z: MAST.z, turn: FACING });
  const mast = matrixAt({ x: MAST.x, y: MAST.y, z: MAST.z, turn: FACING });
  for (const shape of [part("concrete", 0, 0.3, 0, 3, 0.6, 3), part("steel", 0, 2, 0, 2.2, 2.8, 2.2), part("steel", 0, 4.8, 0, 1.4, 2.8, 1.4), part("steel", 0, 6.9, 0, 0.6, 1.4, 1.8)]) solid.push(shape(mast));

  // The open gate in the rail of the orchard, and a plate to run out over.
  put("graft-quay-gate", { x: GATE.x, y: top, z: -21.8 });
  for (const s of [-1, 1]) solid.push(boxAt(GATE.x + s * (GATE.wide / 2 + 0.03), 41.15, -20.9, 0.1, 1.15, 1.8, "steel"));
}

export const graftQuay: Place = {
  name: "graft-quay",
  area: [-104, -76, -66, -30],
  weather: "harvest",
  views: {
    ramp: { stand: [-94.5, 40, -17.5], yaw: -0.24, pitch: 0.12, weather: "harvest", at: 5, painting: "graft-quay/site/ramp.webp" },
    dusk: { stand: [-137, 45, -29], yaw: -1.48, pitch: -0.24, weather: "sunset", at: 17, fov: 66, painting: "graft-quay/site/dusk.webp" },
    pier: { stand: [-109, -12, -86], yaw: 3.633, pitch: 0.72, weather: "ebb", at: 11, fov: 80, painting: "graft-quay/site/pier.webp" },
  },
  movers: [ship, ...blades],
  surfaces: { ...SHIP_SURFACES, ...NURSERY_SURFACES },
  layOut,
};
