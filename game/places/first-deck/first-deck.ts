// The First Deck, where the run starts. Here are the Lift Court inland, the theater at the seaward end and what holds them up. `lane.ts` and `court.ts` hold what lies between, on the piers in `middle.ts`.
import { Matrix4, type Vector3 } from "three";
import type { Tools } from "../../world/city";
import { type Box, GROUND } from "../../world/level";
import { ladders } from "../../world/ladders";
import { AMBER, DANGER, PALE, RUNOFF, SEVEN, boxAt } from "../../world/place";
import { surfaces } from "./surfaces";
import { part } from "../../world/shapes";
import type { Place } from "../place";
import { layCourt } from "./court";
import { CROWN, DECK, ROOMS, at, bar, createKit, slab } from "./kit";
import { layLane } from "./lane";
import { layMiddle, route as middle } from "./middle";

const STAGE = 38, ORCHESTRA = 35;
const ROWS = 14, RISE = (CROWN - ORCHESTRA) / ROWS;
/** The seaward edge of the crown, where the first row begins. */
const SEATS = -59;
const [FRONT, EDGE] = [-80, -104.5];
/** The gap in the rail at the edge of the stage. */
const OPENING = 4;
const GRIDIRON = 58;
/** The legs of the fly tower: x to both sides, and z. */
const LEG = { x: 11, z: [-84, -102], wide: 1.5 };
/** The lifts, by z. The first cage is on its way up and the other waits in the yard. */
const LIFTS = [{ z: 46, floor: 39.2 }, { z: 62, floor: GROUND + 0.35 }];
/** The frame that both the cage and its counterweight run in, outside the edge of the court. */
const SHAFT = { x0: -31.7, x1: -28.3, half: 1.8, head: 54 };
/** The court keeps clear of the railway, which curves past its inland corner. */
const COURT = [[-28, -6.5, 36, 72], [-6.5, 0, 36, 64]];
/** The two stair aisles through the seating, and the steps from the orchestra to the stage. */
const AISLES = [-4.5, 4.5];
const STEPS = { x: 9, wide: 1.8, count: 16, run: 0.3 };

/** Everything Pim runs on here. */
const route: Box[] = [
  ...middle,
  ...COURT.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, DECK, 1)),
  ...Array.from({ length: ROWS }, (_, i) => slab(-13, 13, SEATS - i - 1, SEATS - i, CROWN - i * RISE, 1.2)),
  // Half a step between the rows makes a stair of each aisle.
  ...Array.from({ length: ROWS }, (_, i) => AISLES.map((x) => slab(x - 0.7, x + 0.7, SEATS - i - 1.5, SEATS - i - 1, CROWN - (i + 0.5) * RISE, RISE / 2, "concrete_dark"))).flat(),
  slab(-10, 10, FRONT, SEATS - ROWS, ORCHESTRA, 1.6),
  slab(-12, 12, EDGE, FRONT, STAGE, 1.6),
  ...Array.from({ length: STEPS.count }, (_, i) => [-1, 1].map((s) => {
    const rise = ((STAGE - ORCHESTRA) * (i + 1)) / STEPS.count, z = FRONT + (STEPS.count - i) * STEPS.run;
    return slab(s * STEPS.x - STEPS.wide / 2, s * STEPS.x + STEPS.wide / 2, z - STEPS.run, z, ORCHESTRA + rise, rise);
  })).flat(),
];

/** Houses of the lower city that stand clear of the piers: x, z, width, depth and storeys. */
const TOWN = [[-1.1, -58.1, 12, 18, 6], [-29.6, -31.8, 24, 12, 6], [-19.3, 16.5, 9, 7, 5], [-0.1, 20.5, 9, 9, 5], [-18, -6.5, 9, 7, 5], [16.2, -63.8, 8, 12, 4], [-3.7, -29.5, 9, 15, 5], [-19.3, -47.8, 9, 9, 5]]
  .map(([x, z, wide, deep, storeys]) => boxAt(x, GROUND + 3.2 * storeys + 0.8, z, wide, 60, deep));

function layOut(tools: Tools) {
  const { build, trim, solid, blocks, gather, hold } = tools;
  const kit = createKit(tools);
  const { steel, rope, rail, pier, arches, rooms, lattice } = kit;
  for (const box of route) trim(box.surface, box);
  blocks.push(...TOWN);
  layMiddle(tools, kit);
  layLane(tools, kit);
  layCourt(tools, kit);
  // ---------------------------------------------------------------- the Lift Court
  // Ribs run along the slab from arch to arch.
  for (const [[x0, x1, z0, z1], count] of [[COURT[0], 9], [COURT[1], 3]] as const) {
    for (let i = 0; i < count; i++) {
      const x = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / (count - 1);
      build("concrete", slab(x - 0.3, x + 0.3, z0, z1, DECK - 1, 2));
    }
    for (const z of [z0, z1 - 0.6]) build("concrete", slab(x0, x1, z, z + 0.6, DECK - 1, 2));
  }
  // The lifts want a pier each, 16 m apart. One more at both ends keeps the slab from hanging out. The inland corner steps in with the court.
  const UNDER = DECK - 3, WEST = -25.9;
  const east = (z: number) => (z > 64 ? -8.5 : -5.3);
  const PIERS = [38, 46, 62, 70];
  PIERS.forEach((z, i) => {
    for (const x of [WEST, east(z)]) pier(x, z, 4, UNDER);
    arches({ axis: "x", line: z, thick: 4 }, WEST + 2, east(z) - 2, UNDER);
    build("concrete", slab(WEST + 2, east(z) - 2, z - 0.7, z + 0.7, ROOMS - 0.9, 1.4));
    if (!i) return;
    const [from, to] = [PIERS[i - 1] + 2, z - 2];
    arches({ axis: "z", line: WEST, thick: 4 }, from, to, UNDER);
    arches(z > 64 ? { axis: "z", line: -6.9, thick: 0.8 } : { axis: "z", line: east(z), thick: 4 }, from, to, UNDER);
  });
  rooms(-24.2, -7.6, 38.5, 69.5, UNDER, [-24.2, -7.6].flatMap((x) => [42, 50.5, 54, 57.5, 66].map((z): [number, number] => [x, z])).concat([38.5, 69.5].flatMap((z) => [-20.5, -16, -11.5].map((x): [number, number] => [x, z]))));
  const edge = [[-13, 36.1], [-27.9, 36.1], [-27.9, 71.9], [-6.6, 71.9], [-6.6, 63.9], [-0.1, 63.9], [-0.1, 34]];
  edge.slice(1).forEach(([x, z], i) => rail(at(edge[i][0], DECK, edge[i][1]), at(x, DECK, z)));

  // The winding house, with its ridge from west to east and a door toward the court.
  const HOUSE = { x: -23.25, z: 54.25, wide: 5.5, deep: 8.5, eaves: 4.2, pitch: 0.5 };
  build("concrete", boxAt(HOUSE.x, DECK + HOUSE.eaves, HOUSE.z, HOUSE.wide, HOUSE.eaves, HOUSE.deep));
  const run = HOUSE.deep / 2 + 0.3, lift = run * Math.tan(HOUSE.pitch);
  for (const s of [-1, 1]) build("zinc", part("zinc", HOUSE.x, DECK + HOUSE.eaves + lift / 2 - 0.1, HOUSE.z + (s * run) / 2, HOUSE.wide + 0.5, 0.2, run / Math.cos(HOUSE.pitch), s * HOUSE.pitch)(new Matrix4()));
  for (let i = 0; i < 5; i++) build("concrete", boxAt(HOUSE.x, DECK + HOUSE.eaves + (lift * (i + 0.7)) / 5, HOUSE.z, HOUSE.wide, lift / 5, HOUSE.deep * (1 - (i + 1) / 5.5)));
  trim("steel", boxAt(HOUSE.x + HOUSE.wide / 2, DECK + 2.1, HOUSE.z, 0.08, 2.1, 1));
  // Steam from below drives the lifts. Its main climbs beside a pier, through the court and into the house.
  build("zinc", boxAt(-23.4, DECK + 1.6, 59.4, 0.8, DECK + 1.6 - GROUND, 0.8), slab(-23.8, -23, 58.4, 59.4, DECK + 1.6, 0.8));

  for (const { z, floor } of LIFTS) {
    const { x0, x1, half, head } = SHAFT;
    const levels = [...Array.from({ length: 10 }, (_, i) => GROUND + 6.4 * i), 40.2, 47, head];
    const corners = [[x0, z - half], [x1, z - half], [x1, z + half], [x0, z + half]];
    for (const [x, d] of corners) steel(at(x, GROUND, d), at(x, head, d), 0.3);
    levels.slice(1).forEach((y, i) => {
      corners.forEach(([x, d], k) => {
        const [nx, nd] = corners[(k + 1) % 4];
        steel(at(x, y, d), at(nx, y, nd), 0.18);
        // The side toward the court stays open for the cage, and so does the foot.
        if (k !== 1 && i) steel(at(x, levels[i], d), at(nx, y, nd), 0.12);
      });
      if (y < UNDER) build("steel", boxAt(-28.1, y, z, 0.5, 0.25, 2));
    });
    build("concrete", slab(x0 - 0.5, x1 + 0.3, z - half - 0.5, z + half + 0.5, GROUND + 0.3, 0.3));

    // The headframe leans on two raking legs, so that the pull of the ropes ends in the deck.
    for (const s of [-1, 1]) {
      steel(at(x1, head - 0.4, z + s * half), at(-19.5, DECK, z + s * half), 0.4, 0.5);
      build("concrete", boxAt(-19.5, DECK + 0.5, z + s * half, 1.2, 0.5, 1));
      steel(at(x1, 47, z + s * half), at(-24.05, 47, z + s * half), 0.2);
    }
    const [west, east] = [x0 - 0.7, x1 + 0.7];
    build("steel", slab(west, east, z - 2.5, z - 1.3, head + 0.2, 0.2), slab(west, east, z + 1.3, z + 2.5, head + 0.2, 0.2));
    const top = head + 0.2;
    rail(at(west, top, z - 2.45), at(east, top, z - 2.45));
    rail(at(west, top, z + 2.45), at(east, top, z + 2.45));
    hold(at(east, head - 0.1, z - 2.4), at(east, head - 0.1, z + 2.4));
    steel(at(east, head, z - 2.5), at(east, head, z + 2.5), 0.25);

    // The wheel stands in line with the winding house, and its rope comes down over the middle of the cage.
    const [cx, wide, deep, high] = [-30.35, 2.2, 3, 2.6], radius = 2.4;
    const way = at(HOUSE.x + 1 - cx, 0, HOUSE.z - z).normalize();
    const wheel = at(cx, 57, z).addScaledVector(way, radius);
    const rim = (a: number) => wheel.clone().addScaledVector(way, Math.cos(a) * radius).setY(wheel.y + Math.sin(a) * radius);
    for (let i = 0; i < 16; i++) steel(rim((i / 16) * Math.PI * 2), rim(((i + 1) / 16) * Math.PI * 2), 0.22, 0.22);
    for (let i = 0; i < 4; i++) steel(rim((i / 4) * Math.PI), rim((i / 4 + 1) * Math.PI), 0.12);
    const axle = at(-way.z, 0, way.x).multiplyScalar(0.55);
    for (const s of [-1, 1]) {
      const bearing = wheel.clone().addScaledVector(axle, s);
      for (const d of [-1.5, 1.5]) steel(bearing, at(bearing.x, top, z + d), 0.24);
    }
    steel(wheel.clone().sub(axle), wheel.clone().add(axle), 0.3);
    const drop = rim(Math.PI);
    rope(drop, at(drop.x, floor + 2.6, drop.z));
    rope(rim(Math.PI / 2), at(HOUSE.x, DECK + HOUSE.eaves + 0.6, HOUSE.z + Math.sign(z - HOUSE.z) * 3.2));

    // The counterweight balances the cage, so one is up when the other is down. Its rope runs over a block on a beam of the headframe.
    build("steel", boxAt(cx, floor, z, wide, 0.15, deep), boxAt(cx, floor + high, z, wide, 0.12, deep));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) steel(at(cx + sx * (wide / 2 - 0.06), floor, z + sz * (deep / 2 - 0.06)), at(cx + sx * (wide / 2 - 0.06), floor + high, z + sz * (deep / 2 - 0.06)), 0.12);
    for (const s of [-1, 1]) rail(at(cx - wide / 2, floor, z + s * (deep / 2 - 0.05)), at(cx + wide / 2, floor, z + s * (deep / 2 - 0.05)));
    const weight = GROUND + 0.6 + (LIFTS[0].floor - floor);
    build("concrete", boxAt(-28.8, weight + 2.4, z, 0.45, 2.4, 2.4));
    rope(at(-28.8, weight + 2.4, z), at(-28.8, head, z));
    steel(at(-28.8, head - 0.1, z - half), at(-28.8, head - 0.1, z + half), 0.2);
    build("steel", boxAt(-28.8, head - 0.2, z, 0.3, 0.4, 0.4));
  }

  // ---------------------------------------------------------------- the lift yard
  // Paving runs from the yard in under the court. The square below the seating has some too.
  build("pavement", slab(-38.2, -2.3, 35.2, 64.8, GROUND + 0.14, 0.3), slab(-29.5, -2.3, 64.8, 73.7, GROUND + 0.14, 0.3), slab(-33.8, -13.8, -74.7, -56.3, GROUND + 0.14, 0.3), slab(-38.2, -34.9, 26.3, 35.2, GROUND + 0.14, 0.3));
  const yard = GROUND + 0.14;
  // The gate opens on the lane to the north, with a wicket beside it.
  for (const x of [-37.6, -33.4, -31.9]) build("concrete", boxAt(x, yard + 3.4, 64.4, 0.5, 3.4, 0.5));
  build("concrete", slab(-37.85, -31.65, 64.1, 64.7, yard + 3.9, 0.5));
  build("steel", boxAt(-32.65, yard + 2.1, 64.4, 1, 2.1, 0.08));
  rail(at(-38, yard, 40), at(-38, yard, 64.2));
  for (const [x, z, size] of [[-34.6, 54, 1.2], [-34.4, 55.4, 1], [-35.7, 54.4, 0.9], [-34.5, 42.3, 1.2]]) build("concrete", boxAt(x, yard + size, z, size, size, size));

  // ---------------------------------------------------------------- the seating and the orchestra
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

  for (const s of [-1, 1]) {
    rail(at(s * 12.9, CROWN, SEATS), at(s * 12.9, ORCHESTRA + RISE, SEATS - ROWS));
    rail(at(s < 0 ? -12.9 : 7.5, CROWN, SEATS - 0.1), at(s < 0 ? -9.5 : 12.9, CROWN, SEATS - 0.1));
    rail(at(s * 12.9, ORCHESTRA + RISE, SEATS - ROWS + 0.1), at(s * 10, ORCHESTRA + RISE, SEATS - ROWS + 0.1));
    rail(at(s * 9.95, ORCHESTRA, SEATS - ROWS), at(s * 9.95, ORCHESTRA, FRONT + STEPS.count * STEPS.run));
    // The rail along the steps goes on across the front corner of the stage.
    rail(at(s * 9.95, ORCHESTRA, FRONT + STEPS.count * STEPS.run), at(s * 9.95, STAGE, FRONT));
    rail(at(s * 9.95, STAGE, FRONT - 0.05), at(s * 11.95, STAGE, FRONT - 0.05));
  }
  for (const x of AISLES) for (const i of [1, 6, 11]) rail(at(x - 0.75, CROWN - i * RISE, SEATS - i - 0.5), at(x - 0.75, CROWN - (i + 2) * RISE, SEATS - i - 2.5));

  // ---------------------------------------------------------------- the stage
  build("concrete", slab(-12, 12, FRONT - 0.5, FRONT, STAGE - 1.6, 3));
  // The slot for raising drops stays shut while nobody uses it: it lies across the way to the leap.
  trim("steel", slab(-7, 7, -95.35, -94.85, STAGE + 0.01, 0.05));
  trim("steel", slab(-OPENING / 2, OPENING / 2, EDGE - 0.06, EDGE + 0.2, STAGE + 0.02, 0.2));
  for (const s of [-1, 1]) {
    rail(at((s * OPENING) / 2, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, EDGE + 0.1));
    rail(at(s * 11.95, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, FRONT));
  }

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

  // ---------------------------------------------------------------- the fly tower
  const [NEAR, FAR] = LEG.z, half = LEG.wide / 2 - 0.12, DEPTH = 1.8;
  for (const x of [-LEG.x, LEG.x]) for (const z of LEG.z) {
    solid.push(boxAt(x, GRIDIRON, z, LEG.wide, GRIDIRON - STAGE, LEG.wide, "steel"));
    const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [at(x + sx * half, STAGE, z + sz * half), at(x + sx * half, GRIDIRON, z + sz * half)]);
    posts.forEach((post, i) => {
      trim("steel", bar("steel", post[0], post[1], 0.24));
      lattice(post, posts[(i + 1) % 4], 9, 0.1);
    });
    trim("steel", boxAt(x, STAGE + 0.5, z, LEG.wide + 0.1, 0.5, LEG.wide + 0.1));
  }
  /** A truss as deep as `DEPTH` under the level of the gridiron. */
  const truss = (a: Vector3, b: Vector3, bays: number) => {
    const low = [a, b].map((p) => p.clone().setY(p.y - DEPTH));
    steel(a, b, 0.24);
    steel(low[0], low[1], 0.24);
    lattice(low, [a, b], bays, 0.12);
  };
  const LEVEL = GRIDIRON - 0.12;
  for (const z of LEG.z) for (const s of [-1, 1]) truss(at(-LEG.x, LEVEL, z + s * half), at(LEG.x, LEVEL, z + s * half), 12);
  for (const x of [-LEG.x, LEG.x]) for (const s of [-1, 1]) truss(at(x + s * half, LEVEL, FAR), at(x + s * half, LEVEL, NEAR), 10);
  for (let i = 1; i < 6; i++) steel(at(-LEG.x, LEVEL, NEAR - i * 3), at(LEG.x, LEVEL, NEAR - i * 3), 0.2, 0.3);
  // The slats that the ropes run between, with a catwalk over them.
  for (let i = 0; i < 9; i++) steel(at(-8 + i * 2, LEVEL + 0.2, FAR), at(-8 + i * 2, LEVEL + 0.2, NEAR), 0.12);
  const over = GRIDIRON + 0.17, end = LEG.x + 0.55, top = NEAR + LEG.wide / 2;
  build("grating", slab(-end, end, -93.6, -92.4, over, 0.12), slab(-end, -end + 1.1, -92.4, top, over, 0.12));
  rail(at(-end, over, -93.55), at(end, over, -93.55));
  rail(at(end, over, -93.55), at(end, over, -92.45));
  rail(at(end, over, -92.45), at(-end + 1.1, over, -92.45));
  rail(at(-end + 1.1, over, -92.45), at(-end + 1.1, over, top));
  rail(at(-end, over, -93.55), at(-end, over, top));
  // A ladder on the inland leg takes the crew up there from the stage.
  const spacing = 0.3, rungCount = Math.floor((over - STAGE) / spacing), foot = at(-LEG.x, STAGE + 0.3, top + 0.16);
  for (const s of [-1, 1]) {
    trim("deck_steel", bar("deck_steel", at(foot.x + s * 0.27, STAGE, foot.z), at(foot.x + s * 0.27, over + 1, foot.z), 0.06));
    for (let y = STAGE + 1.5; y < GRIDIRON; y += 3) trim("deck_steel", boxAt(foot.x + s * 0.27, y, foot.z - 0.1, 0.05, 0.05, 0.2));
  }
  for (let i = 0; i < rungCount; i++) trim("deck_steel", boxAt(foot.x, foot.y + i * spacing + 0.02, foot.z, 0.54, 0.035, 0.035));
  ladders.push({ foot, out: at(0, 0, 1), lean: 0, spacing, rungCount, land: at(foot.x, over, top - 0.5), crest: over + 0.1 });
  for (const z of LEG.z) hold(at(-9.5, GRIDIRON - DEPTH - 0.2, z), at(9.5, GRIDIRON - DEPTH - 0.2, z));
  for (const x of [-LEG.x, LEG.x]) hold(at(x, GRIDIRON - DEPTH - 0.2, FAR + 1.5), at(x, GRIDIRON - DEPTH - 0.2, NEAR - 1.5));

  // Battens hang from the gridiron on ropes, some with a painted drop furled along them. A sandbag at the side balances each.
  for (const [z, y, furled] of [[-87, 52.5, 0], [-90, 50, 1], [-96, 51.5, 1], [-99, 49.5, 0]]) {
    steel(at(-8.5, y, z), at(8.5, y, z), 0.1);
    hold(at(-8, y, z), at(8, y, z));
    if (furled) build("concrete", bar("concrete", at(-7.5, y - 0.35, z), at(7.5, y - 0.35, z), 0.55));
    for (const x of [-8, -4, 0, 4, 8]) rope(at(x, y, z), at(x, GRIDIRON, z));
    const bag = STAGE + 3 + (56 - y);
    rope(at(9.2, bag, z), at(9.2, GRIDIRON, z));
    build("concrete", boxAt(9.2, bag, z, 0.45, 0.75, 0.45));
  }

  // People, to tell how large it all is.
  gather(-14, DECK, 45);
  gather(-35, yard, 48);
  gather(-4.5, ORCHESTRA, -76.5);
  gather(6.5, STAGE, -90);
}

export const firstDeck: Place = {
  name: "first-deck",
  area: [-40, 14, -105, 72],
  views: {
    start: { stand: [0, DECK, 30], yaw: 0, pitch: -0.02, weather: "afternoon", at: 2, painting: "places/first-deck/options/d-court-start.webp" },
    court: { stand: [2, DECK, 3], yaw: 0.09, pitch: 0.03, weather: "afternoon", at: 2, painting: "places/first-deck/options/d-court-court.webp" },
    well: { stand: [-5, 44.4, -2.95], yaw: -0.55, pitch: -0.09, weather: "afternoon", at: 2, painting: "places/first-deck/options/d-court-well.webp" },
    lane: { stand: [1.5, DECK, 1], yaw: Math.PI - 0.16, pitch: 0.1, weather: "afternoon", at: 2, painting: "places/first-deck/options/d-court-lane.webp" },
    shaft: { stand: [0, GROUND + 0.16, -8], yaw: 0, pitch: 1.3, weather: "afternoon", at: 2, fov: 84 },
    lifts: { stand: [-4, DECK, 35], yaw: 2.2, pitch: 0.16, weather: "afternoon", at: 2 },
    stage: { stand: [0, CROWN, -58], yaw: 0, pitch: -0.06, weather: "afternoon", at: 2, painting: "places/first-deck/studies/sky-stage.webp" },
    leap: { stand: [0, STAGE, -102], yaw: 0, pitch: -0.42, weather: "afternoon", at: 2, painting: "places/first-deck/studies/leap.webp" },
    under: { stand: [-22, GROUND + 0.14, -64], yaw: -0.95, pitch: 0.8, weather: "afternoon", at: 2, fov: 84 },
  },
  route,
  floors: TOWN,
  surfaces,
  shapes: {
    "rope-coil": [part("rope", 0, 0.26, 0, 1.3, 0.52, 1.3)],
    "rope-coil-low": [part("rope", 0, 0.16, 0, 1, 0.32, 1)],
    "rope-spool": [part("wood", 0, 0.39, 0, 0.9, 0.78, 0.9)],
  },
  layOut,
};
