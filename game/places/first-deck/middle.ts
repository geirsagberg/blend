// What holds up the middle of the First Deck: piers and arches on two floors, the hall of workshops in the upper one, and the shaft of the light well.
import { Quaternion } from "three";
import type { Tools } from "../../world/city";
import { type Box, GROUND } from "../../world/level";
import { AMBER, boxAt } from "../../world/place";
import { CROWN, DECK, type Hole, LEDGE, type Kit, at, inPlane, round, slab } from "./kit";

/** The light well: its middle and its radius. */
export const WELL = { x: 0, z: -12, r: 8 };
/** The seaward end of the lane, and where the steps to the crown walk begin. */
export const LANE = -2, STEPS = -43;
/** Where the timber of the rope walk's side begins. */
export const KERB = 3.8;
const EDGE = 11, PIERS = [31, 18, 5, -8, -21, -34, -47];
/** The arches stand at the outer side of the piers, so that a gallery runs behind them. */
const FACE = 12.2, WIDE = 4;
const UNDER = DECK - 3;
/** The floor of the hall, and how far it runs. */
const HALL = 26.8, FROM = -35, TO = 33.9;
/** The rings that tie the piers across the shaft. */
export const RINGS = [32, 24, 16], RING = 7.55;

/** What is left of a floor around the well, as strips. The rim covers their inner corners. */
function around(x0: number, x1: number, z0: number, z1: number) {
  const out = [[x0, x1, z0, WELL.z - WELL.r], [x0, x1, WELL.z + WELL.r, z1]];
  for (let z = -WELL.r; z < WELL.r; z += 0.5) {
    const near = Math.min(Math.abs(z), Math.abs(z + 0.5)), clear = Math.sqrt(WELL.r ** 2 - near ** 2);
    out.push([x0, WELL.x - clear, WELL.z + z, WELL.z + z + 0.5], [WELL.x + clear, x1, WELL.z + z, WELL.z + z + 0.5]);
  }
  return out as [number, number, number, number][];
}
const COURT = around(-13, 13, STEPS, LANE);
const steps = [0, 1, 2].map((i) => slab(-13, 13, STEPS - 3, STEPS - i, DECK + (i + 1) / 3, 1 / 3, "deck_flags"));

/** Everything Pim runs on here. The last is the square in the street under the well. */
export const route: Box[] = [
  slab(-13, KERB, LANE, 34, DECK, 0.5, "deck_flags"),
  slab(-13, 0, 34, 36, DECK, 0.5, "deck_flags"),
  slab(KERB, 13, LANE, 34, DECK, 0.5, "harbor_timber"),
  ...COURT.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, DECK, 0.5, "deck_flags")),
  ...round("deck_flags", WELL.x, WELL.z, WELL.r, 0.7, DECK, 0.5),
  ...steps,
  slab(-13, 13, -59, STEPS - 3, CROWN, 0.5, "deck_flags"),
  slab(-7.5, 7.5, WELL.z - 7.5, WELL.z + 7.5, GROUND + 0.16, 0.6, "deck_flags"),
];

export function layMiddle(tools: Tools, { steel, rail, pier, arches, wall, glazing }: Kit) {
  const { build, trim, hold, light, pool, main, gather, put } = tools;
  // ---------------------------------------------------------------- the deck
  build("concrete", slab(-13, 13, LANE, 34, DECK - 0.5, 2.5), slab(-13, 0, 34, 36, DECK - 0.5, 2.5), slab(-13, 13, -59, STEPS, DECK - 0.1, 2.9), slab(-13, 13, -59, STEPS - 3, CROWN - 0.5, 0.6));
  build("concrete", ...COURT.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, DECK - 0.5, 2.5)));
  // Pale stones along both edges, and a kerb between the stone and the timber.
  for (const s of [-1, 1]) trim("limestone", slab(Math.min(s * 12.72, s * 13.04), Math.max(s * 12.72, s * 13.04), STEPS, 34, DECK + 0.03, 0.4), slab(Math.min(s * 12.72, s * 13.04), Math.max(s * 12.72, s * 13.04), -59, STEPS - 3, CROWN + 0.03, 0.4));
  trim("limestone", slab(KERB - 0.18, KERB + 0.18, LANE, 33.9, DECK + 0.05, 0.3), slab(KERB, 12.72, LANE - 0.18, LANE + 0.18, DECK + 0.04, 0.3));
  for (let i = 0; i < 3; i++) trim("limestone", slab(-13, 13, STEPS - i - 0.3, STEPS - i + 0.03, DECK + (i + 1) / 3 + 0.012, 0.09));

  // ---------------------------------------------------------------- piers and arches
  PIERS.forEach((z, i) => {
    for (const s of [-1, 1]) {
      pier(s * EDGE, z, WIDE, UNDER);
      if (i) arches({ axis: "z", line: s * FACE, thick: 1.2 }, z + WIDE / 2, PIERS[i - 1] - WIDE / 2, UNDER);
    }
    // The shaft takes the place of one pair's arch.
    if (z !== -8) arches({ axis: "x", line: z, thick: 1.2 }, WIDE / 2 - EDGE, EDGE - WIDE / 2, UNDER);
  });
  // The piers of the seating stand closer in, and the last arch reaches both.
  for (const s of [-1, 1]) arches({ axis: "z", line: s * 10.25, thick: 2.5 }, -59, PIERS.at(-1)! - WIDE / 2, UNDER);

  // ---------------------------------------------------------------- the hall
  build("concrete", ...around(-12.95, 12.95, FROM, TO).map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, HALL, 0.6)));
  for (const z of PIERS) if (z !== -8 && z > FROM) {
    build("concrete", slab(-9, 9, z - 0.5, z + 0.5, HALL - 0.6, 1.4));
    hold(at(-8, HALL - 2.1, z), at(8, HALL - 2.1, z));
  }
  PIERS.slice(1, 6).forEach((z, i) => {
    const [a, b] = [z + WIDE / 2, PIERS[i] - WIDE / 2];
    for (const s of [-1, 1]) {
      // A brick front inside each arch, with a door to the gallery between two windows.
      const plane = { axis: "z", line: s * 10.7, thick: 0.4 } as const;
      const windows: Hole[] = [[a + 0.5, a + 3.4, HALL + 1.1, HALL + 5.4], [b - 3.4, b - 0.5, HALL + 1.1, HALL + 5.4]];
      const door: Hole = [a + 4, a + 5, HALL, HALL + 2.1];
      wall("brick", plane, a, b, HALL, UNDER, [...windows, door]);
      for (const hole of windows) {
        glazing(plane, hole, "deck_green");
        trim("concrete", inPlane({ ...plane, line: s * 10.8, thick: 0.4 }, hole[0] - 0.1, hole[1] + 0.1, HALL + 0.95, HALL + 1.1));
      }
      trim("deck_green", inPlane({ ...plane, thick: 0.5 }, a + 3.9, a + 4, HALL, HALL + 2.2), inPlane({ ...plane, thick: 0.5 }, a + 5, a + 5.1, HALL, HALL + 2.2), inPlane({ ...plane, thick: 0.5 }, a + 4, a + 5, HALL + 2.1, HALL + 2.2));
      rail(at(s * 12.85, HALL, a), at(s * 12.85, HALL, b));
      build("concrete", slab(s * EDGE - 0.35, s * EDGE + 0.35, a, b, HALL - 0.6, 1));
    }
    if (z === -21) return;
    trim("steel", boxAt(0, UNDER, z + 6.5, 0.04, 3, 0.04), boxAt(0, UNDER - 3, z + 6.5, 0.7, 0.1, 0.7));
    trim("lamp", boxAt(0, UNDER - 3.1, z + 6.5, 0.36, 0.08, 0.36));
    light(0, UNDER - 3.6, z + 6.5, 14, AMBER, 1.5);
  });
  wall("brick", { axis: "x", line: TO - 0.3, thick: 0.4 }, -10.9, 10.9, HALL, UNDER, []);
  wall("brick", { axis: "x", line: FROM + 0.3, thick: 0.4 }, -10.9, 10.9, HALL, UNDER, []);
  // Tables where scenery is made, and what is stored between them.
  for (const [x, z] of [[-5.5, 24.5], [4.5, 25], [-4, 11], [6, 11.5], [-6, -27.5], [5.5, -27]]) {
    build("wood", boxAt(x, HALL + 0.9, z, 1.3, 0.1, 3.2));
    for (const dx of [-0.5, 0.5]) for (const dz of [-1.35, 1.35]) build("wood", boxAt(x + dx, HALL + 0.8, z + dz, 0.12, 0.8, 0.12));
    build("pine_board", boxAt(x + 0.1, HALL + 1.12, z - 0.7, 0.5, 0.22, 0.9));
    gather(x + (x < 0 ? 1.75 : -1.75), HALL, z + 0.4, 0.3);
  }
  for (const [x, z] of [[-8.6, 13.6], [8.4, 26.6], [8.5, -29.5]]) put("yard-crates", { x, y: HALL, z, turn: x < 0 ? Math.PI / 2 : -Math.PI / 2 });

  // ---------------------------------------------------------------- the shaft
  const ring = (surface: string, r: number, wide: number, top: number, high: number) => build(surface, ...round(surface, WELL.x, WELL.z, r, wide, top, high));
  ring("concrete", WELL.r, 0.45, HALL + 1.1, 1.7);
  ring("limestone", WELL.r - 0.06, 0.57, HALL + 1.2, 0.14);
  ring("concrete", WELL.r, 0.45, DECK - 0.5, 4.1);
  const BAYS = 16;
  for (let i = 0; i < BAYS; i++) {
    const a = ((i + 0.5) / BAYS) * Math.PI * 2, spot = (r: number, y: number, t = 0) => at(WELL.x + Math.cos(a) * r - Math.sin(a) * t, y, WELL.z + Math.sin(a) * r + Math.cos(a) * t);
    const post = round("brick", WELL.x, WELL.z, WELL.r + 0.02, 0.4, DECK - 4.6, DECK - 4.6 - HALL - 1.1, BAYS)[i];
    post.half.z = 0.32;
    build("brick", post);
    // The heads of the openings are rounded by a haunch on both sides of each pillar.
    for (const s of [-1, 1]) for (const [t, wide, high] of [[0.42, 0.24, 1.15], [0.64, 0.24, 0.62], [0.86, 0.24, 0.3], [1.1, 0.26, 0.12]]) {
      const middle = spot(WELL.r + 0.225, DECK - 4.6 - high / 2, s * t);
      build("concrete", { center: middle, half: at(0.22, high / 2, wide / 2), turn: post.turn, surface: "concrete" });
    }
  }
  for (const y of RINGS) {
    ring("girder", RING, 0.4, y + 0.25, 0.09);
    ring("girder", RING, 0.4, y - 0.16, 0.09);
    ring("girder", RING + 0.16, 0.08, y + 0.2, 0.4);
    hold(...Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2).map((a) => at(WELL.x + Math.cos(a) * RING, y - 0.3, WELL.z + Math.sin(a) * RING)));
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, [x, z] = [WELL.x + Math.cos(a) * 7.75, WELL.z + Math.sin(a) * 7.75];
    build("girder", boxAt(x, 37.2, z, 0.22, 37.2 - 15.8, 0.22));
    // Brackets hold it to the wall of the shaft, over the arcade and under it.
    const turn = new Quaternion().setFromAxisAngle(at(0, 1, 0), -a);
    for (const y of [36.6, 27]) build("girder", { center: at(WELL.x + Math.cos(a) * 7.93, y, WELL.z + Math.sin(a) * 7.93), half: at(0.17, 0.2, 0.16), turn, surface: "girder" });
  }
  // Struts tie the rings to the piers. Those of the top ring go out through the arcade.
  for (const y of RINGS) for (const s of [-1, 1]) {
    steel(at(s * 6.8, y, -8.2), at(s * 9.1, y, -8.2), 0.4);
    steel(at(s * 5.2, y, -17.8), at(s * 9.1, y, -20.2), 0.4);
  }

  // ---------------------------------------------------------------- under the deck
  // Lamps for those who look after the main and the ring beams. Without them the floor of the hall is black from below.
  for (const z of [-28, -1, 12]) for (const x of [-5.5, 5.5]) {
    trim("steel", boxAt(x, HALL - 0.6, z, 0.04, 2.2, 0.04), boxAt(x, HALL - 2.8, z, 0.6, 0.1, 0.6));
    trim("lamp", boxAt(x, HALL - 2.9, z, 0.36, 0.08, 0.36));
    light(x, HALL - 3.4, z, 15, AMBER, 1.6);
  }
  // The main goes down along the piers at both ends.
  const MAIN = [at(-8.38, 20.9, 7.1), at(-8.38, 20.9, 28.9)];
  main("hung-main", MAIN[0], MAIN[1], 0);
  hold(...MAIN.map((end) => end.clone().setY(22.4)));
  // The square where the light comes down.
  for (const [x, z, turn] of [[-5.6, -9, Math.PI / 2], [5.6, -15, -Math.PI / 2]]) put("bench", { x, y: GROUND + 0.16, z, turn });
  for (const [x, z] of [[-5.6, -16.4], [5.6, -7.6]]) {
    build("glaze", boxAt(x, GROUND + 0.8, z, 1.9, 0.64, 1.9));
    build("limestone", boxAt(x, GROUND + 0.88, z, 2.1, 0.1, 2.1));
    trim("soil", boxAt(x, GROUND + 0.9, z, 1.6, 0.04, 1.6));
    put("tree", { x, y: GROUND + 0.86, z, turn: x, scale: 0.9 });
  }
  gather(-3.4, GROUND + 0.16, -9.6);
  gather(3.8, GROUND + 0.16, -14.6);
  light(0, GROUND + 7, WELL.z, 13, [1, 0.82, 0.55], 1.6);
  pool(0, GROUND + 1, WELL.z, 9, [1, 0.82, 0.55], 0.9);
}
