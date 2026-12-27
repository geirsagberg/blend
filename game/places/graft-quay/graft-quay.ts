// Graft Quay: a rooftop tree nursery on a single forked trunk, north of the orchards. A freight airship circles it with whole trees.
import { Quaternion, Vector3 } from "three";
import { type Box, GROUND } from "../../world/level";
import { boxAt } from "../../world/place";
import type { Tools } from "../../world/city";
import type { Place } from "../place";
import { GATE } from "../orchards/orchards";
import { ship } from "./ship";
import { SHIP_SURFACES } from "./ship.surfaces";

/** The deck: x from and to, z from and to, its top and how thick the slab is. */
export const QUAY = { x0: -107.4, x1: -83, z0: -63, z1: -45, top: 40, thick: 1.3 };
/** Where the deck has no rail: the landing in front and the way out at the back, as x from and to. */
const OPEN = { front: [-104, -84], back: [-100, -89] };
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

function layOut(tools: Tools) {
  const { build, trim, solid, hold } = tools;
  const { x0, x1, z0, z1, top, thick } = QUAY;
  const slab = (a: number, b: number, c: number, d: number) => build("concrete", boxAt((a + b) / 2, top, (c + d) / 2, b - a, thick, d - c));
  slab(x0, HATCH.x0, z0, z1);
  slab(HATCH.x1, x1, z0, z1);
  slab(HATCH.x0, HATCH.x1, z0, HATCH.z0);
  slab(HATCH.x0, HATCH.x1, HATCH.z1, z1);

  build("cast", boxAt(TRUNK.x, TRUNK.fork, TRUNK.z, TRUNK.wide, TRUNK.fork - GROUND, TRUNK.deep));
  const SLICES = 9;
  for (let i = 0; i < SLICES; i++) {
    const [low, high] = [i, i + 1].map((k) => TRUNK.fork + (UNDER - TRUNK.fork) * Math.sin((k / SLICES) * (Math.PI / 2)));
    const { x, z, wide, deep } = branchAt((low + high) / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) build("cast", boxAt(TRUNK.x + sx * x, high, TRUNK.z + sz * z, wide, high - low, deep));
  }
  build("girder", boxAt(TRUNK.x, BEAM.y + 0.8, BEAM.z, BEAM.half * 2 + 1, 0.7, 0.5));
  trim("rail", boxAt(TRUNK.x, BEAM.y + 0.07, BEAM.z, BEAM.half * 2 - 0.4, 0.12, 0.12));
  hold(new Vector3(TRUNK.x - BEAM.half + 0.8, BEAM.y, BEAM.z), new Vector3(TRUNK.x + BEAM.half - 0.8, BEAM.y, BEAM.z));

  // A curb and paving around the foot, like that of the houses.
  build("pavement", boxAt(TRUNK.x, GROUND + 0.14, TRUNK.z, TRUNK.wide + 5, 0.3, TRUNK.deep + 3.4));

  // The stair winds up in two lanes. A landing joins them at every turn.
  const guard = (x: number, y: number, z: number, wide: number, deep: number) => build("steel", boxAt(x, y + 1.1, z, wide || 0.07, 1.1, deep || 0.07));
  for (let i = 0; i + 1 < LEVELS.length; i++) {
    const [low, high] = [LEVELS[i], LEVELS[i + 1]];
    const [from, to] = i % 2 ? turnsAt(i).toReversed() : turnsAt(i);
    const x = lanesAt(i)[i % 2];
    const run = to - from, rise = high - low;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(rise / run));
    const half = new Vector3(STAIR.wide / 2, 0.12, Math.hypot(rise, run) / 2);
    const middle = new Vector3(x, (low + high) / 2, (from + to) / 2);
    const flight: Box = { center: middle.clone().add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" };
    trim("grating", flight);
    solid.push(flight);
    for (const s of [-1, 1]) build("steel", { center: middle.clone().add(new Vector3(s * (STAIR.wide / 2 + 0.02), 0.62, 0)), half: new Vector3(0.035, 0.45, half.z - 0.2), turn, surface: "steel" });
    if (i + 2 === LEVELS.length) continue;
    const end = to + Math.sign(run) * STAIR.landing;
    const [inner, outer] = [lanesAt(i)[0] + STAIR.wide / 2, lanesAt(i + 1)[1] - STAIR.wide / 2];
    build("grating", boxAt((inner + outer) / 2, high, (to + end) / 2, inner - outer, 0.16, STAIR.landing));
    guard((inner + outer) / 2, high, end, inner - outer, 0);
    for (const side of [inner, outer]) guard(side, high, (to + end) / 2, 0, STAIR.landing);
  }
  // At the fork a short gangway leads from the landing to the next flight, and a gallery along the trunk and in between the two western branches.
  const [near, short] = [lanesAt(LOW)[0], turnsAt(LOW)[0]];
  build("grating", boxAt(near, TRUNK.fork, (STAIR.south + short) / 2, STAIR.wide, 0.16, STAIR.south - short));
  for (const s of [-1, 1]) guard(near + s * STAIR.wide / 2, TRUNK.fork, (STAIR.south + short) / 2, 0, STAIR.south - short);
  const [wall, edge, end] = [TRUNK.x - TRUNK.wide / 2, lanesAt(0)[0] - STAIR.wide / 2, TRUNK.z - 1.8];
  build("grating", boxAt((edge + wall) / 2, TRUNK.fork, (STAIR.south + end) / 2, wall - edge, 0.16, STAIR.south - end));
  guard((edge + wall) / 2, TRUNK.fork, end, wall - edge, 0);
  guard(edge, TRUNK.fork, (STAIR.south + end) / 2, 0, STAIR.south - end);

  // Rails guard the hatch and the edges of the deck. The landing in front and the way out at the back are open.
  guard(HATCH.x0, top, (HATCH.z0 + HATCH.z1) / 2, 0, HATCH.z1 - HATCH.z0);
  guard(HATCH.x1, top, (HATCH.z0 + HATCH.z1) / 2, 0, HATCH.z1 - HATCH.z0);
  guard((HATCH.x0 + HATCH.x1) / 2, top, HATCH.z1, HATCH.x1 - HATCH.x0, 0);
  for (const x of [x0 + 0.2, x1 - 0.2]) guard(x, top, (z0 + z1) / 2, 0, z1 - z0 - 0.4);
  for (const [z, west, east] of [[z1 - 0.2, OPEN.front[0], OPEN.front[1]], [z0 + 0.2, OPEN.back[0], OPEN.back[1]]]) {
    guard((x0 + 0.2 + west) / 2, top, z, west - x0 - 0.2, 0);
    guard((x1 - 0.2 + east) / 2, top, z, x1 - 0.2 - east, 0);
  }

  // The open gate in the rail of the orchard, and a plate to run out over.
  build("steel", boxAt(GATE.x - GATE.wide / 2, 41.1, -21, 0.1, 1.1, 1.6), boxAt(GATE.x + GATE.wide / 2, 41.1, -21, 0.1, 1.1, 1.6));
}

export const graftQuay: Place = {
  name: "graft-quay",
  area: [-104, -76, -66, -30],
  weather: "harvest",
  views: {
    ramp: { stand: [-94.5, 40, -17.5], yaw: 0, pitch: 0.04, weather: "harvest" },
    dusk: { stand: [-126, 51, -42], yaw: -1.25, pitch: -0.2, weather: "dusk", at: 6 },
    pier: { stand: [-109, -12, -86], yaw: 3.6, pitch: 0.55, weather: "afternoon" },
  },
  movers: [ship],
  surfaces: SHIP_SURFACES,
  layOut,
};
