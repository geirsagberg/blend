// The theater at the seaward end of the First Deck: the crown walk's planters, the seating, the stage with its fly tower, and the piers that carry them.
import type { Vector3 } from "three";
import type { Tools } from "../../world/city";
import { ladders } from "../../world/ladders";
import type { Box } from "../../world/level";
import { AMBER, DANGER, GRATE, MOSS, PALE, RUNOFF, SEVEN, boxAt } from "../../world/place";
import { CROWN, type Kit, ROOMS, at, bar, slab } from "./kit";

export const STAGE = 38, ORCHESTRA = 35;
const ROWS = 14, RISE = (CROWN - ORCHESTRA) / ROWS;
/** The seaward edge of the crown, where the first row begins. */
const SEATS = -59;
const FRONT = -80;
export const EDGE = -104.5;
/** The gap in the rail at the edge of the stage. */
const OPENING = 4;
export const GRIDIRON = 58;
/** The legs of the fly tower: x to both sides, and z. */
const LEG = { x: 11, z: [-84, -102], wide: 1.5 };
/** The two stair aisles through the seating, and the steps from the orchestra to the stage. */
const AISLES = [-4.5, 4.5], AISLE = 0.7;
const STEPS = { x: 9, wide: 1.8, count: 16, run: 0.3 };
/** The truss between the inland legs that carries the house curtain: its lower and upper edge. */
const HEADER = [51.5, 52.8];
/** The pipes of the battens by z, how high they hang, and what each is for. Pom's line has a clear way to all of them from below. */
export const BATTENS = [{ z: -87, y: 52.5, load: "lamps" }, { z: -90, y: 50, load: "first-deck-drop-sea" }, { z: -96, y: 51.5, load: "first-deck-drop-dusk" }, { z: -99, y: 49.5, load: "lamps" }];
/** Where the crew ties off the ropes. */
const PINS = { x: 10.7, y: STAGE + 1.15, z0: -99.8, z1: -86.2 };
const pins = Array.from({ length: 22 }, (_, i) => PINS.z0 + 0.4 + 0.62 * i);

const steps = Array.from({ length: STEPS.count }, (_, i) => [-1, 1].map((s) => {
  const rise = ((STAGE - ORCHESTRA) * (i + 1)) / STEPS.count, z = FRONT + (STEPS.count - i) * STEPS.run;
  return slab(s * STEPS.x - STEPS.wide / 2, s * STEPS.x + STEPS.wide / 2, z - STEPS.run, z, ORCHESTRA + rise, rise, "concrete");
})).flat();
/** Half a step between the rows makes a stair of each aisle. */
const halves = Array.from({ length: ROWS }, (_, i) => AISLES.map((x) => slab(x - AISLE, x + AISLE, SEATS - i - 1.5, SEATS - i - 1, CROWN - (i + 0.5) * RISE, RISE / 2, "concrete"))).flat();

/** Everything Pim runs on here. */
export const route: Box[] = [
  ...Array.from({ length: ROWS }, (_, i) => slab(-13, 13, SEATS - i - 1, SEATS - i, CROWN - i * RISE, 0.3, "deck_flags")),
  ...halves,
  slab(-10, 10, FRONT, SEATS - ROWS, ORCHESTRA, 0.3, "deck_flags"),
  slab(-12, 12, EDGE, FRONT, STAGE, 0.12, "stage_boards"),
  ...steps,
];

export function layTheater(tools: Tools, kit: Kit) {
  carryTheater(tools, kit);
  laySeating(tools, kit);
  layStage(tools, kit);
  layFlyTower(tools, kit);
}

/** The piers and arches, the rooms between them and the scene dock under the stage. */
function carryTheater(tools: Tools, { pier, arches, rooms }: Kit) {
  const { build, hold } = tools;
  /** The underside of the steps at a spot along them, where the raking beams touch every one. */
  const soffit = (z: number) => CROWN - 1.2 - (SEATS - z) * RISE;
  /** The piers on both sides, from the crown to the edge of the stage: z, width and the deck over them. Those of the fly tower are the last two. */
  const LANDWARD = -61, FOOT = SEATS - ROWS, HALL = STAGE - 1.6, PIT = ORCHESTRA - 1.6;
  const SIDE = 9.5, TOWER = 5;
  const LINE = [[LANDWARD, 4, soffit(LANDWARD - 2)], [FOOT, 4, PIT], [LEG.z[0], TOWER, HALL], [LEG.z[1], TOWER, HALL]];
  LINE.forEach(([z, wide, top], i) => {
    const inner = SIDE - wide / 2;
    // The arches go up into the slab they carry, so that no gap shows under the steps. The first is thin because the steps slope over it, and those under the tower leave room for the mains.
    const thick = [1.6, 4, 1.6, 3.6][i];
    const [under, head] = i ? [top, i === 1 ? PIT + 0.8 : HALL] : [soffit(z - 0.8), soffit(z - 0.8) + 0.9];
    for (const s of [-1, 1]) pier(s * SIDE, z, wide, top);
    arches({ axis: "x", line: z, thick }, -inner, inner, under, () => head);
    if (!i) return;
    build("concrete", slab(-inner, inner, z - 0.7, z + 0.7, ROOMS - 0.9, 1.4));
    const [before, wider, over] = LINE[i - 1];
    for (const s of [-1, 1]) {
      const under = i === 1 ? soffit(z + wide / 2) : Math.min(over, top);
      arches({ axis: "z", line: s * SIDE, thick: 4 }, z + wide / 2, before - wider / 2, under, i === 1 ? (along) => soffit(along) + 0.9 : undefined);
    }
  });
  // The steps rest on the piers they pass over, and on raking beams from one wall to the next.
  for (const i of [0, 1, 2, 3, 12, 13]) {
    const foot = i < 4 ? soffit(LANDWARD - 2) : PIT, z = SEATS - i;
    for (const s of [-1, 1]) build("boards", slab(s * SIDE - 2, s * SIDE + 2, z - 1, z, CROWN - i * RISE - 1.1, CROWN - i * RISE - 1.1 - foot));
  }
  for (const x of [-5, 0, 5]) {
    const [a, b] = [LANDWARD, FOOT].map((z) => at(x, soffit(z) - 0.65, z));
    build("concrete", bar("concrete", a, b, 0.9, 1.3 * Math.cos(Math.atan(RISE))));
  }
  for (const x of [-3.2, 3.2]) build("concrete", slab(x - 0.4, x + 0.4, LEG.z[0], FOOT, PIT, 1.4));
  // The rooms start under the orchestra. Under the seating the arches are open, so that the steps show from the street.
  const ends = (z: number) => [-5, -1.7, 1.7, 5].map((x): [number, number] => [x, z]);
  rooms(-9.2, 9.2, LEG.z[0], FOOT - 1.2, PIT, [...[-9.2, 9.2].map((x): [number, number] => [x, -78.2]), ...ends(FOOT - 1.2)]);

  // The scene dock fills the arcade under the stage.
  const DOCK = EDGE + 2.2;
  rooms(-9.2, 9.2, DOCK, LEG.z[0], HALL, [...[-9.2, 9.2].flatMap((x) => [-97.4, -94.4, -91.4, -88.4].map((z): [number, number] => [x, z])), ...ends(DOCK)]);

  // A main runs from pier to pier under the dock. Whoever looks after it stands on a walk where it comes down.
  const MAIN = [at(6.38, 19.85, -97.4), at(6.38, 19.85, -87.8)];
  tools.main("hung-main", MAIN[0], MAIN[1], Math.PI);
  hold(...MAIN.map((end) => end.clone().setY(21.35)));
  const [bay, walk, face] = [8.77, 17.6, LEG.z[1] + TOWER / 2];
  tools.put("service-bay", { x: bay, y: walk, z: face });
  tools.light(bay + 1.35, walk + 2.7, face + 1.1, 15, AMBER, 1.9);
  tools.light(bay - 1.5, 21.9, face + 2.4, 11, PALE, 0.9);
  tools.mark(SEVEN, bay + 1.1, walk - 2.7, face, 1.2, 1.1);
  tools.mark(RUNOFF, bay - 0.9, walk - 1.8, face, 1.5, 3);
  tools.mark(DANGER, bay - 0.62, walk + 1.25, face, 0.26, 0.24);
}

/** The crown walk's seaward edge, the rows and the orchestra. */
function laySeating({ build, trim, put, mark, tread, gather }: Tools, { balustrade }: Kit) {
  // Citrus and lavender in long troughs keep people from the edge of the first row, beside the way down.
  for (const s of [-1, 1]) {
    const [x0, x1] = s > 0 ? [7.6, 12.5] : [-12.5, -7.6], [z0, z1] = [SEATS + 0.12, SEATS + 1.52], top = CROWN + 0.62;
    build("concrete", slab(x0, x1, z0, z1, top - 0.08, 0.54));
    for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.14], [x0, x1, z1 - 0.14, z1], [x0, x0 + 0.14, z0 + 0.14, z1 - 0.14], [x1 - 0.14, x1, z0 + 0.14, z1 - 0.14]]) build("concrete", slab(a, b, c, d, top, 0.1));
    trim("soil", slab(x0 + 0.14, x1 - 0.14, z0 + 0.14, z1 - 0.14, top - 0.05, 0.05));
    const middle = (x0 + x1) / 2, z = (z0 + z1) / 2, y = top - 0.06;
    for (const [dx, turn, scale] of [[-1.35, 0.6, 0.78], [1.4, 2.9, 0.7]]) put("hillside-homes-citrus", { x: middle + dx, y, z, turn: turn + s, scale });
    for (const [dx, dz, turn] of [[-1.8, -0.36, 0], [-0.7, -0.38, 3.1], [0.45, -0.34, 0.1], [1.75, -0.36, 3.2], [-0.1, 0.32, 0.1], [2, 0.34, 3]]) put("hillside-homes-lavender", { x: middle + dx, y, z: z + dz, turn });
    put("bush", { x: middle, y, z, turn: s, scale: 0.42 });
    for (const [dx, wide] of [[-1.6, 1.1], [1.1, 0.8]]) mark(RUNOFF, middle + dx, CROWN + 0.3, z1, wide, 0.55), mark(MOSS, middle - dx, CROWN + 0.1, z1, wide, 0.2);
  }

  // Each row is a course of stone to sit on, with a paved strip behind it for the feet of the row above.
  const DEEP = 0.46, seams = [0, 2.35, 5.1, 7.75];
  for (let i = 0; i < ROWS; i++) {
    const top = CROWN - i * RISE, edge = SEATS - i - 1;
    build("concrete", slab(-13, 13, edge, edge + 1, top - 0.3, 0.9));
    const stone = (x0: number, x1: number, k: number) => {
      // The stones have settled, and people have rounded their front edges.
      const y = top + 0.028 + 0.012 * ((i * 5 + k * 3) % 4) / 3, surface = (i * 3 + k * 5) % 7 < 2 ? "seat_stone_worn" : "seat_stone";
      trim(surface, slab(x0 + 0.008, x1 - 0.008, edge + 0.08, edge + DEEP, y, 0.19));
      trim("limestone", slab(x0 + 0.01, x1 - 0.01, edge - 0.03, edge + 0.08, y - 0.007, 0.17), slab(x0 + 0.016, x1 - 0.016, edge - 0.05, edge, y - 0.03, 0.12));
    };
    // Damp and dirt stay in the joint behind the stones, and at the foot of the row above.
    for (const [z, wide] of [[edge + DEEP + 0.035, 0.07], [edge + 0.965, 0.07]]) trim("concrete_dark", slab(-12.7, 12.7, z - wide / 2, z + wide / 2, top + 0.006, 0.03));
    for (const s of [-1, 1]) {
      const shift = 0.35 * ((i % 3) - 1);
      const cuts = seams.map((x, k) => 5.2 + (k && k < 3 ? x + shift : x));
      cuts.slice(1).forEach((x, k) => (s > 0 ? stone(cuts[k], x, k) : stone(-x, -cuts[k], k + 3)));
    }
    const cuts = [-3.8, -1.35 + 0.3 * ((i % 4) - 1.5), 1.2 + 0.3 * (((i * 3) % 4) - 1.5), 3.8];
    cuts.slice(1).forEach((x, k) => stone(cuts[k], x, k + 6));
    for (const x of AISLES) {
      trim("limestone", slab(x - AISLE, x + AISLE, edge - 0.03, edge + 0.3, top + 0.01, 0.06));
      trim("limestone", slab(x - AISLE + 0.01, x + AISLE - 0.01, edge - 0.53, edge - 0.02, top - RISE / 2 + 0.01, 0.06));
    }
    for (const s of [-1, 1]) trim("limestone", slab(Math.min(s * 12.7, s * 13.04), Math.max(s * 12.7, s * 13.04), edge - 0.02, edge + 1, top + 0.03, RISE + 0.1));
  }
  for (const x of AISLES) for (const i of [1, 6, 11]) put("first-deck-handrail", { x: x - AISLE - 0.05, y: CROWN - i * RISE, z: SEATS - i - 0.5 });

  // The rain runs down the rows into a gutter at their foot.
  const foot = SEATS - ROWS;
  build("concrete", slab(-10, 10, FRONT, foot, ORCHESTRA - 0.3, 1.3));
  trim("grating", slab(-9.8, 9.8, foot - 0.36, foot - 0.12, ORCHESTRA + 0.012, 0.05));
  for (const z of [foot - 0.42, foot - 0.06]) trim("limestone", slab(-9.8, 9.8, z - 0.05, z + 0.05, ORCHESTRA + 0.018, 0.06));
  for (const x of [-9, 9]) mark(GRATE, x, CROWN, -43.8, 0.7, 0.7, 0, true);

  for (const s of [-1, 1]) {
    balustrade(at(s * 12.87, CROWN, SEATS), at(s * 12.87, ORCHESTRA + RISE, foot));
    balustrade(at(s * 12.87, ORCHESTRA + RISE, foot + 0.1), at(s * 10, ORCHESTRA + RISE, foot + 0.1));
    balustrade(at(s * 9.95, ORCHESTRA, foot), at(s * 9.95, ORCHESTRA, FRONT + STEPS.count * STEPS.run));
  }
  // Feet have polished the ways down.
  for (const x of AISLES) {
    tread(at(x, CROWN, -44), at(x, ORCHESTRA, foot - 1), 0.75, true);
    tread(at(x, ORCHESTRA, foot - 1), at(Math.sign(x) * STEPS.x, ORCHESTRA, FRONT + STEPS.count * STEPS.run + 0.3), 0.7, true);
  }
  gather(-4.5, ORCHESTRA, -76.5);
}

/** The timber floor, its concrete front, the steps to it, and what stands in the wings. */
function layStage({ build, trim, solid, put, mark, tread, gather }: Tools, { balustrade, crate, flat }: Kit) {
  build("concrete", slab(-12, 12, EDGE, FRONT, STAGE - 0.12, 1.48), slab(-12, 12, FRONT - 0.5, FRONT, STAGE - 1.6, 3));
  // A board across the ends of the others closes the floor on both sides, and is the lip that Pim leaps from.
  trim("stage_lip", slab(-12.04, 12.04, FRONT - 0.24, FRONT + 0.09, STAGE + 0.012, 0.17), slab(-12.04, 12.04, EDGE - 0.08, EDGE + 0.24, STAGE + 0.012, 0.15));
  for (const s of [-1, 1]) trim("harbor_timber", slab(Math.min(s * 12, s * 12.05), Math.max(s * 12, s * 12.05), EDGE, FRONT, STAGE + 0.01, 0.16));
  // The slot for raising drops stays shut while nobody uses it: it lies across the way to the leap.
  trim("stage_lip", slab(-7, 7, -95.35, -94.85, STAGE + 0.006, 0.05));
  for (const z of [-95.38, -94.82]) trim("deck_steel", slab(-7, 7, z - 0.03, z + 0.03, STAGE + 0.01, 0.05));

  // Pilasters part the front. Two doors lead the musicians down to the scene dock, and gratings give it air.
  trim("limestone", slab(-12, 12, FRONT, FRONT + 0.07, STAGE - 0.16, 0.14));
  trim("concrete", slab(-8.1, 8.1, FRONT, FRONT + 0.05, ORCHESTRA + 0.3, 0.3));
  for (const x of [-7.9, -5, -2.1, 2.1, 5, 7.9]) trim("concrete", slab(x - 0.2, x + 0.2, FRONT, FRONT + 0.09, STAGE - 0.3, 2.7));
  for (const s of [-1, 1]) {
    const door = s * 3.55, vent = s * 6.45;
    trim("deck_green", slab(door - 0.475, door + 0.475, FRONT, FRONT + 0.04, ORCHESTRA + 2.1, 2.1));
    for (const y of [0.95, 1.95]) trim("deck_green", slab(door - 0.35, door + 0.35, FRONT, FRONT + 0.07, ORCHESTRA + y, 0.75));
    trim("limestone", slab(door - 0.65, door + 0.65, FRONT, FRONT + 0.1, ORCHESTRA + 2.32, 0.22));
    trim("brass", boxAt(door + 0.36, ORCHESTRA + 1.1, FRONT + 0.09, 0.05, 0.1, 0.07));
    trim("grating", slab(vent - 0.7, vent + 0.7, FRONT, FRONT + 0.03, ORCHESTRA + 1.9, 0.6));
    for (const y of [1.24, 1.98]) trim("limestone", slab(vent - 0.8, vent + 0.8, FRONT, FRONT + 0.06, ORCHESTRA + y, 0.08));
    for (const [x, wide, high] of [[s * 5.3, 0.8, 2.1], [s * 7.4, 0.7, 1.7], [s * 1.7, 0.9, 1.4]]) mark(RUNOFF, x, STAGE - 0.3 - high / 2, FRONT + 0.05, wide, high);
    for (const x of [s * 2.6, s * 6.4, s * 7.7]) mark(MOSS, x, ORCHESTRA + 0.1, FRONT + 0.06, 0.9, 0.2);
  }
  for (const { center, half } of steps) trim("limestone", boxAt(center.x, center.y + half.y + 0.01, center.z + 0.015, STEPS.wide + 0.03, 0.05, STEPS.run + 0.03));

  for (const s of [-1, 1]) {
    // The rail along the steps goes on across the front corner of the stage.
    balustrade(at(s * 9.95, ORCHESTRA, FRONT + STEPS.count * STEPS.run), at(s * 9.95, STAGE, FRONT));
    balustrade(at(s * 9.95, STAGE, FRONT - 0.05), at(s * 11.95, STAGE, FRONT - 0.05));
    balustrade(at((s * OPENING) / 2, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, EDGE + 0.1));
    balustrade(at(s * 11.95, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, FRONT));
    for (const x of [3.3, 5.1, 6.9]) put("first-deck-footlight", { x: s * x, y: STAGE + 0.012, z: FRONT - 0.42 });
    tread(at(s * STEPS.x, STAGE, FRONT - 0.2), at(s * 5.5, STAGE, -86.5), 0.8, true);
    tread(at(s * 5.5, STAGE, -86.5), at(0, STAGE, -96), 0.9, true);
  }
  tread(at(0, STAGE, FRONT), at(0, STAGE, EDGE + 0.4), 1.5, true);
  tread(at(-1.6, STAGE, EDGE + 0.15), at(1.6, STAGE, EDGE + 0.15), 0.8, true);

  // The west wing: scenery for tonight leans on a rack, beside the crates it came in.
  const [near, far, rack] = [-86.4, -94.6, -10.9];
  for (const z of [near, (near + far) / 2, far]) {
    build("harbor_timber", boxAt(rack, STAGE + 3.1, z, 0.14, 3.1, 0.14));
    trim("harbor_timber", bar("harbor_timber", at(rack - 0.75, STAGE, z), at(rack, STAGE + 1.9, z), 0.1));
  }
  for (const y of [1.4, 3]) build("harbor_timber", slab(rack - 0.06, rack + 0.06, far - 0.2, near + 0.2, STAGE + y, 0.14));
  flat(at(rack + 1.35, STAGE, -88), at(rack + 0.12, STAGE + 4.3, -88), 2.5, "sailcloth", true);
  flat(at(rack + 1.2, STAGE, -90.7), at(rack + 0.12, STAGE + 3.7, -90.7), 1.9, "teal_cloth");
  flat(at(rack + 1.05, STAGE, -93), at(rack + 0.12, STAGE + 3.3, -93), 1.7, "linen");
  // One more waits for its paint on the leg across the stage.
  flat(at(LEG.x, STAGE, LEG.z[0] + 1.75), at(LEG.x, STAGE + 3.4, LEG.z[0] + LEG.wide / 2 + 0.12), 1.35, "linen");
  crate(-10.5, STAGE, -97, 1.3, 1, 1.2);
  crate(-10.7, STAGE, -98.5, 1, 0.8, 1.1);
  crate(-10.55, STAGE + 1, -97.05, 0.9, 0.7, 0.8);
  // The trunk of a company on tour, bound in brass.
  const trunk = { x: 9.35, z: -84.9 };
  build("deck_green", boxAt(trunk.x, STAGE + 0.78, trunk.z, 0.75, 0.74, 1.3));
  for (const dx of [-0.36, 0.36]) for (const dz of [-0.63, 0.63]) trim("brass", boxAt(trunk.x + dx, STAGE + 0.79, trunk.z + dz, 0.07, 0.76, 0.07)), trim("iron", boxAt(trunk.x + dx * 0.8, STAGE + 0.05, trunk.z + dz * 0.85, 0.09, 0.05, 0.09));
  for (const y of [0.1, 0.52, 0.79]) trim("stall_wood", boxAt(trunk.x, STAGE + y, trunk.z, 0.78, 0.05, 1.33));

  // What the crew has left by the rail, clear of the way to the leap.
  put("first-deck-sandbag", { x: -2.75, y: STAGE, z: EDGE + 0.62, turn: 0.4 });
  put("first-deck-sandbag", { x: 9.75, y: STAGE, z: -88.6, turn: 2 });
  put("first-deck-sandbag", { x: 9.9, y: STAGE, z: -89.2, turn: 4 });
  put("rope-coil-low", { x: 3, y: STAGE, z: EDGE + 0.95, turn: 2.6, scale: 0.6 });
  put("rope-coil", { x: 9.6, y: STAGE, z: -94, turn: 1.1, scale: 0.6 });
  put("rope-coil-low", { x: -8.7, y: STAGE, z: -99.6, turn: 5, scale: 0.65 });
  put("rope-loose", { x: -6.6, y: STAGE, z: -101.6, turn: 1.3, scale: 0.6 });

  // The pin rail.
  const { x, y, z0, z1 } = PINS, count = 7;
  for (let i = 0; i <= count; i++) {
    const z = z0 + ((z1 - z0) * i) / count;
    build("harbor_timber", boxAt(x, y, z, 0.18, y - STAGE, 0.18));
    trim("deck_steel", boxAt(x, STAGE + 0.1, z, 0.26, 0.1, 0.26));
  }
  for (const [top, wide] of [[y, 0.24], [y - 0.55, 0.16]]) build("harbor_timber", slab(x - wide / 2, x + wide / 2, z0 - 0.2, z1 + 0.2, top, 0.13));
  solid.push(slab(x - 0.06, x + 0.06, z0, z1, y, y - STAGE, "wood"));
  pins.forEach((z, i) => put("first-deck-pin", { x: x - 0.02, y, z, turn: -Math.PI / 2, scale: 0.95 + 0.05 * (i % 3) }));
  gather(6.5, STAGE, -90);
}

/** The riveted tower over the stage: legs, gridiron and catwalk, the house curtain, and the battens on their ropes. */
function layFlyTower({ build, trim, solid, put, hold }: Tools, { balustrade, lattice }: Kit) {
  const iron = (a: Vector3, b: Vector3, thick: number, deep?: number) => build("deck_steel", bar("deck_steel", a, b, thick, deep));
  const rope = (a: Vector3, b: Vector3) => trim("rope", bar("rope", a, b, 0.045));
  const plate = (x: number, y: number, z: number, turn = 0) => put("first-deck-gusset", { x, y, z, turn });
  const [NEAR, FAR] = LEG.z, half = LEG.wide / 2 - 0.1, DEPTH = 1.8, BAYS = 10;
  for (const x of [-LEG.x, LEG.x]) for (const z of LEG.z) {
    solid.push(boxAt(x, GRIDIRON, z, LEG.wide, GRIDIRON - STAGE, LEG.wide, "steel"));
    const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [at(x + sx * half, STAGE, z + sz * half), at(x + sx * half, GRIDIRON, z + sz * half)]);
    posts.forEach((post, i) => {
      trim("deck_steel", bar("deck_steel", post[0], post[1], 0.2));
      lattice(post, posts[(i + 1) % 4], BAYS, 0.09, "deck_steel", true);
    });
    // Plates with rivets join the bars on every side.
    for (let side = 0; side < 4; side++) for (const s of [-1, 1]) for (let k = 1; k < BAYS; k++) {
      const a = (side * Math.PI) / 2, out = half + 0.105, across = s * (half - 0.1);
      plate(x + Math.sin(a) * out + Math.cos(a) * across, STAGE + ((GRIDIRON - STAGE) * k) / BAYS, z + Math.cos(a) * out - Math.sin(a) * across, a);
    }
    // The shoe spreads the load over the boards to the pier below, with fins between its two plates.
    trim("deck_steel", boxAt(x, STAGE + 0.05, z, LEG.wide + 0.4, 0.05, LEG.wide + 0.4), boxAt(x, STAGE + 0.6, z, LEG.wide + 0.12, 0.52, LEG.wide + 0.12), boxAt(x, STAGE + 0.64, z, LEG.wide + 0.2, 0.05, LEG.wide + 0.2));
    for (const d of [-0.6, -0.2, 0.2, 0.6]) for (const s of [-1, 1]) {
      trim("deck_steel", boxAt(x + d, STAGE + 0.4, z + s * 0.86, 0.04, 0.36, 0.14), boxAt(x + s * 0.86, STAGE + 0.4, z + d, 0.14, 0.36, 0.04));
      trim("iron", boxAt(x + d + 0.2, STAGE + 0.1, z + s * 0.88, 0.07, 0.06, 0.07), boxAt(x + s * 0.88, STAGE + 0.1, z + d + 0.2, 0.07, 0.06, 0.07));
    }
  }

  /** A truss as deep as `DEPTH` under the level of the gridiron. */
  const truss = (a: Vector3, b: Vector3, bays: number) => {
    const low = [a, b].map((p) => p.clone().setY(p.y - DEPTH));
    iron(a, b, 0.24);
    iron(low[0], low[1], 0.24);
    lattice(low, [a, b], bays, 0.1, "deck_steel", true);
  };
  const LEVEL = GRIDIRON - 0.12;
  for (const z of LEG.z) for (const s of [-1, 1]) {
    truss(at(-LEG.x, LEVEL, z + s * half), at(LEG.x, LEVEL, z + s * half), 12);
    for (let i = 1; i < 12; i++) for (const y of [LEVEL, LEVEL - DEPTH]) plate(-LEG.x + (i * LEG.x) / 6, y, z + s * (half + 0.125), s > 0 ? 0 : Math.PI);
  }
  for (const x of [-LEG.x, LEG.x]) for (const s of [-1, 1]) truss(at(x + s * half, LEVEL, FAR), at(x + s * half, LEVEL, NEAR), 10);
  for (let i = 1; i < 6; i++) iron(at(-LEG.x, LEVEL, NEAR - i * 3), at(LEG.x, LEVEL, NEAR - i * 3), 0.2, 0.3);
  // The slats that the ropes run between, with a catwalk over them.
  for (let i = 0; i < 9; i++) iron(at(-8 + i * 2, LEVEL + 0.2, FAR), at(-8 + i * 2, LEVEL + 0.2, NEAR), 0.12);
  const over = GRIDIRON + 0.17, end = LEG.x + 0.55, top = NEAR + LEG.wide / 2;
  build("grating", slab(-end, end, -93.6, -92.4, over, 0.12), slab(-end, -end + 1.1, -92.4, top, over, 0.12));
  balustrade(at(-end, over, -93.55), at(end, over, -93.55));
  balustrade(at(end, over, -93.55), at(end, over, -92.45));
  balustrade(at(end, over, -92.45), at(-end + 1.1, over, -92.45));
  balustrade(at(-end + 1.1, over, -92.45), at(-end + 1.1, over, top));
  balustrade(at(-end, over, -93.55), at(-end, over, top));
  // A ladder on the inland leg takes the crew up there from the stage.
  const spacing = 0.3, rungCount = Math.floor((over - STAGE) / spacing), foot = at(-LEG.x, STAGE + 0.3, top + 0.16);
  for (const s of [-1, 1]) {
    trim("deck_steel", bar("deck_steel", at(foot.x + s * 0.27, STAGE, foot.z), at(foot.x + s * 0.27, over + 1, foot.z), 0.06));
    for (let y = STAGE + 1.5; y < GRIDIRON; y += 3) trim("deck_steel", boxAt(foot.x + s * 0.27, y, foot.z - 0.1, 0.05, 0.05, 0.2));
  }
  for (let i = 0; i < rungCount; i++) trim("deck_steel", boxAt(foot.x, foot.y + i * spacing + 0.02, foot.z, 0.54, 0.035, 0.035));
  ladders.push({ foot, out: at(0, 0, 1), lean: 0, spacing, rungCount, land: at(foot.x, over, top - 0.5), crest: over + 0.1 });
  // On the inland side Pom takes the upper edge, where the line hangs in front of the truss of the house curtain.
  hold(at(-9, LEVEL, NEAR + half + 0.15), at(9, LEVEL, NEAR + half + 0.15));
  hold(at(-9, GRIDIRON - DEPTH - 0.2, FAR), at(9, GRIDIRON - DEPTH - 0.2, FAR));
  for (const x of [-LEG.x, LEG.x]) hold(at(x, GRIDIRON - DEPTH - 0.2, FAR + 1.5), at(x, GRIDIRON - DEPTH - 0.2, NEAR - 1.5));

  // The house curtain hangs from a truss between the inland legs, tied back to both, with a valance in front.
  const reach = LEG.x - LEG.wide / 2, [low, high] = HEADER, WIDE = 0.45;
  for (const s of [-1, 1]) {
    const [under, upper] = [low + 0.1, high - 0.1].map((y) => [-reach, reach].map((x) => at(x, y, NEAR + s * WIDE)));
    iron(under[0], under[1], 0.18);
    iron(upper[0], upper[1], 0.18);
    lattice(under, upper, 12, 0.08, "deck_steel", true);
    for (let i = 1; i < 12; i++) plate(-reach + (i * reach) / 6, high - 0.12, NEAR + s * (WIDE + 0.095), s > 0 ? 0 : Math.PI);
    put("first-deck-curtain", { x: s * (reach - 0.05), y: STAGE, z: NEAR, turn: s > 0 ? Math.PI : 0 });
  }
  // The rod hangs from the ties between both sides of the truss.
  const rod = STAGE + 13.33;
  trim("iron", bar("iron", at(-reach, rod, NEAR), at(reach, rod, NEAR), 0.06));
  for (let i = 0; i <= 12; i++) {
    const x = (reach - 0.1) * (i / 6 - 1);
    trim("deck_steel", boxAt(x, low + 0.12, NEAR, 0.12, 0.1, WIDE * 2));
    trim("iron", boxAt(x, low + 0.04, NEAR, 0.05, low + 0.04 - rod, 0.05), boxAt(x, rod + 0.05, NEAR, 0.08, 0.1, 0.1));
  }
  // The board of the valance sits in brackets that go over the lower edge of the truss.
  const board = NEAR + WIDE + 0.16;
  for (let i = 0; i < 5; i++) {
    const x = -8.2 + 4.1 * i;
    put("first-deck-valance", { x, y: low - 0.02, z: board });
    for (const dx of [-1.6, 0, 1.6]) trim("iron", slab(x + dx - 0.05, x + dx + 0.05, NEAR + WIDE - 0.1, board + 0.09, low + 0.22, 0.03), slab(x + dx - 0.05, x + dx + 0.05, board + 0.05, board + 0.09, low + 0.22, 0.32));
  }
  hold(at(-9, high - 0.1, NEAR + WIDE + 0.12), at(9, high - 0.1, NEAR + WIDE + 0.12));

  // Performers wait behind this wing curtain, out of sight of the seats. It is drawn out along its arm for a show and tied back to the leg after it. The arm is stayed to the leg.
  const WING = 0.7, arm = STAGE + 13.33 * WING, tip = reach - 4.7 * WING;
  iron(at(reach, arm, FAR), at(tip, arm, FAR), 0.08);
  iron(at(reach, arm + 1.8, FAR), at(tip + 0.1, arm + 0.04, FAR), 0.05);
  put("first-deck-curtain", { x: reach - 0.05, y: STAGE, z: FAR, turn: Math.PI, scale: WING });
  // A spare line hangs from the truss at the edge, with a sandbag to keep it from swinging in the wind.
  const SPARE = { x: 3.4, z: FAR - half - 0.3 };
  trim("iron", slab(SPARE.x - 0.05, SPARE.x + 0.05, SPARE.z - 0.06, FAR - half, LEVEL - DEPTH, 0.1), boxAt(SPARE.x, LEVEL - DEPTH - 0.1, SPARE.z, 0.09, 0.3, 0.3));
  rope(at(SPARE.x, LEVEL - DEPTH - 0.3, SPARE.z), at(SPARE.x, STAGE + 0.85, SPARE.z));
  put("first-deck-sandbag", { x: SPARE.x, y: STAGE, z: SPARE.z, turn: 1.1 });

  // Every batten hangs on five lines. They run over blocks in the gridiron to the side, and down past a sandbag to three pins of the pin rail.
  for (const { z, y, load } of BATTENS) {
    build("steel", bar("steel", at(-8.5, y, z), at(8.5, y, z), 0.1));
    hold(at(-8, y, z), at(8, y, z));
    let head = y;
    if (load === "lamps") for (let i = 0; i < 8; i++) put("first-deck-lamp", { x: -7 + 2 * i, y: y - 0.05, z, turn: (z < -93 ? Math.PI : 0) + 0.14 * ((i * 3) % 5 - 2) });
    else {
      // The drop is rolled up under a batten of its own. The pipe that keeps its foot straight hangs in the open below.
      head = y + 1.5;
      build("steel", bar("steel", at(-8.5, head, z), at(8.5, head, z), 0.1));
      put(load, { x: 0, y: head, z });
      for (let i = 0; i < 7; i++) rope(at(-6.6 + 2.2 * i, y, z), at(-6.6 + 2.2 * i, head - 0.72, z));
    }
    const block = GRIDIRON - 0.42;
    for (const x of [-8, -4, 0, 4, 8, PINS.x]) trim("iron", boxAt(x, block + 0.15, z, 0.3, 0.3, 0.09));
    for (const x of [-8, -4, 0, 4, 8]) rope(at(x, head, z), at(x, block, z));
    rope(at(-8, block + 0.1, z), at(PINS.x, block + 0.1, z));
    const near = pins.reduce((best, pin, i) => (Math.abs(pin - z) < Math.abs(pins[best] - z) ? i : best), 1);
    const lines = [-1, 0, 1].map((k) => [at(PINS.x - 0.02, PINS.y + 0.1, pins[near + k]), at(PINS.x, block, z + k * 0.06)]);
    for (const [foot, top] of lines) rope(foot, top);
    // A clamp on the middle line holds the sandbag by its ring, beside the line.
    const clamp = STAGE + 3 + (56 - y), [foot, top] = lines[1], grip = foot.clone().lerp(top, (clamp - foot.y) / (top.y - foot.y)), out = 0.34;
    trim("iron", slab(grip.x - out - 0.03, grip.x + 0.05, grip.z - 0.04, grip.z + 0.04, clamp + 0.03, 0.06));
    put("first-deck-sandbag", { x: grip.x - out, y: clamp - 0.85, z: grip.z, turn: Math.PI / 2 });
  }
}
