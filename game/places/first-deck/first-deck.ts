// The First Deck, where the run starts, as a gray model: the Lift Court inland, the theater at the seaward end and what holds them up.
// The commons and the foyer between them are in `level.ts` and `city.ts`.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { type Box, GROUND } from "../../world/level";
import { boxAt } from "../../world/place";
import { part, railing } from "../../world/shapes";
import type { Place } from "../place";

const DECK = 40, CROWN = 41, STAGE = 38, ORCHESTRA = 35;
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
/** Where the arches spring from their piers on both floors, and the top of the lower ones. */
const [LOW, HIGH] = [0, 30], LEDGE = 9.4;
/** The floor of the rooms between the upper arches. */
const ROOMS = 25.4;

/** The court keeps clear of the railway, which curves past its inland corner. A sill joins it to the commons. */
const COURT = [[-28, -6.5, 36, 72], [-6.5, 0, 36, 64], [-9, 0, 34, 36]];
/** The two stair aisles through the seating, and the steps from the orchestra to the stage. */
const AISLES = [-4.5, 4.5];
const STEPS = { x: 9, wide: 1.8, count: 16, run: 0.3 };

const slab = (x0: number, x1: number, z0: number, z1: number, top: number, thick: number, surface = "slab") =>
  boxAt((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, thick, z1 - z0, surface);
const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Everything Pim runs on here. */
const route: Box[] = [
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
const TOWN = [[-1.1, -58.1, 12, 18, 6], [-29.6, -31.8, 24, 12, 6], [-15.2, 21.6, 9, 9, 5], [-0.1, 20.5, 9, 9, 5], [-15.9, -8.7, 9, 9, 5], [15.6, -63.8, 8, 12, 4], [-4.7, -29.5, 9, 15, 5], [-17.7, -47.8, 9, 9, 5]]
  .map(([x, z, wide, deep, storeys]) => boxAt(x, GROUND + 3.2 * storeys + 0.8, z, wide, 60, deep));

/** A straight bar between two points. `deep` is its size toward `up`. */
const bar = (surface: string, a: Vector3, b: Vector3, thick: number, deep = thick, up?: Vector3): Box => {
  const along = b.clone().sub(a);
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(a, b, up ?? (Math.abs(along.y) > along.length() * 0.99 ? at(1, 0, 0) : at(0, 1, 0))));
  return { center: a.clone().lerp(b, 0.5), half: at(thick / 2, deep / 2, along.length() / 2), turn, surface };
};

function layOut(tools: Tools) {
  const { build, trim, solid, blocks, gather, hold } = tools;
  for (const box of route) trim(box.surface, box);
  blocks.push(...TOWN);
  const steel = (a: Vector3, b: Vector3, thick: number, deep?: number) => build("steel", bar("steel", a, b, thick, deep));
  const rope = (a: Vector3, b: Vector3) => trim("steel", bar("steel", a, b, 0.05));

  /** A railing of 1.1 m from one spot on a floor to another. */
  const rail = (a: Vector3, b: Vector3) => {
    solid.push(railing("steel", [a.x, a.y, -a.z], [b.x, b.y, -b.z], 1.1)(new Matrix4()));
    const up = (p: Vector3, y: number) => p.clone().setY(p.y + y);
    for (const y of [0.55, 1.07]) trim("steel", bar("steel", up(a, y), up(b, y), 0.06));
    const count = Math.max(1, Math.round(a.distanceTo(b) / 2));
    for (let i = 0; i <= count; i++) {
      const foot = a.clone().lerp(b, i / count);
      trim("steel", bar("steel", foot, up(foot, 1.1), 0.07));
    }
  };

  /** A square pier from the lower city up to `top`, with a slim cap where the arches spring. */
  const pier = (x: number, z: number, wide: number, top: number) => {
    build("boards", boxAt(x, top, z, wide, top - GROUND, wide), boxAt(x, GROUND + 0.5, z, wide + 0.5, 0.5, wide + 0.5));
    for (const y of [LOW, HIGH]) build("boards", boxAt(x, y, z, wide + 0.3, 0.3, wide + 0.3));
  };
  type Line = { axis: "x" | "z"; line: number; thick: number };
  /** An arch from the face of one pier to that of the next, as thick as they are, so that the piers widen into it. `top` says how high the concrete over it goes at a spot along it. */
  const arch = ({ axis, line, thick }: Line, from: number, to: number, spring: number, rise: number, top: (along: number) => number) => {
    const spot = (along: number, y: number) => (axis === "x" ? at(along, y, line) : at(line, y, along));
    const STEPS = 12, half = (to - from) / 2;
    const curve = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * Math.PI).map((a) => [from + half - Math.cos(a) * half, spring + Math.sin(a) * rise]);
    curve.slice(1).forEach(([b, yb], i) => {
      const [a, ya] = curve[i], long = Math.hypot(b - a, yb - ya);
      // A tilted board makes the curve, and an upright block fills the wall over it.
      const out = spot((ya - yb) / long, (b - a) / long).sub(spot(0, 0)), deep = (Math.abs(yb - ya) * (b - a)) / long + 0.1;
      const [p, q] = [spot(a, ya), spot(b, yb)].map((end) => end.addScaledVector(out, deep / 2));
      const foot = Math.max(ya, yb), high = top(axis === "z" ? a : (a + b) / 2) - foot, middle = spot((a + b) / 2, foot + high);
      build("boards", bar("boards", p, q, thick - 0.02, deep, out), axis === "x" ? boxAt(middle.x, middle.y, line, b - a, high, thick) : boxAt(line, middle.y, middle.z, thick, high, b - a));
    });
  };
  /** The arches on both floors between two piers, under a deck whose lowest underside is `under`. They are round where there is height for it, and flatter elsewhere. */
  const arches = (wall: Line, from: number, to: number, under: number, top: (along: number) => number = () => under) => {
    for (const [spring, over, head] of [[LOW, LEDGE, () => LEDGE], [HIGH, under, top]] as const) arch(wall, from, to, spring, Math.min((to - from) / 2, over - 0.5 - spring), head);
  };
  /** Rooms set back behind the upper arches, on a floor of their own. `lights` are spots for windows along each side: x, z and whether they face along x. */
  const rooms = (x0: number, x1: number, z0: number, z1: number, top: number, lights: [x: number, z: number][]) => {
    build("concrete_dark", slab(x0, x1, z0, z1, top, top - ROOMS));
    build("concrete", slab(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, ROOMS, 0.9));
    for (const [x, z] of lights) {
      const side = x === x0 || x === x1;
      for (const [y, high] of [[ROOMS + 3.7, 2.7], [ROOMS + 7.4, 2.6]]) if (y < top - 0.3) trim("window", boxAt(x, y, z, side ? 0.1 : 2.2, high, side ? 2.2 : 0.1));
    }
  };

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
  const edge = [[-9, 36.1], [-27.9, 36.1], [-27.9, 71.9], [-6.6, 71.9], [-6.6, 63.9], [-0.1, 63.9], [-0.1, 34]];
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
    const wheel = at(-29.3, 57, z), radius = 2.4;
    const way = at(HOUSE.x + 1 - wheel.x, 0, HOUSE.z - z).normalize();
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

    // The cage and its counterweight hang from the same rope, so one is up when the other is down.
    const [cx, wide, deep, high] = [-30.35, 2.2, 3, 2.6];
    build("steel", boxAt(cx, floor, z, wide, 0.15, deep), boxAt(cx, floor + high, z, wide, 0.12, deep));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) steel(at(cx + sx * (wide / 2 - 0.06), floor, z + sz * (deep / 2 - 0.06)), at(cx + sx * (wide / 2 - 0.06), floor + high, z + sz * (deep / 2 - 0.06)), 0.12);
    for (const s of [-1, 1]) rail(at(cx - wide / 2, floor, z + s * (deep / 2 - 0.05)), at(cx + wide / 2, floor, z + s * (deep / 2 - 0.05)));
    const weight = GROUND + 0.6 + (LIFTS[0].floor - floor);
    build("concrete", boxAt(-28.8, weight + 2.4, z, 0.45, 2.4, 2.4));
    rope(at(-28.8, weight + 2.4, z), at(-28.8, head, z));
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
  // The slot for raising drops is shut.
  trim("steel", slab(-7, 7, -95.35, -94.85, STAGE + 0.01, 0.05));
  trim("steel", slab(-OPENING / 2, OPENING / 2, EDGE - 0.06, EDGE + 0.2, STAGE + 0.02, 0.2));
  for (const s of [-1, 1]) {
    rail(at((s * OPENING) / 2, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, EDGE + 0.1));
    rail(at(s * 11.95, STAGE, EDGE + 0.1), at(s * 11.95, STAGE, FRONT));
  }

  // The scene dock fills the arcade under the stage.
  const DOCK = EDGE + 2.2;
  rooms(-9.2, 9.2, DOCK, LEG.z[0], HALL, [...[-9.2, 9.2].flatMap((x) => [-97.4, -94.4, -91.4, -88.4].map((z): [number, number] => [x, z])), ...ends(DOCK)]);

  // ---------------------------------------------------------------- the fly tower
  /** A lattice between two corner lines, each given by its lower and upper end. */
  const lattice = (a: Vector3[], b: Vector3[], bays: number, thick: number) => {
    for (let i = 0; i < bays; i++) {
      const [p, q] = [a, b].map(([from, to]) => from.clone().lerp(to, i / bays)), [r, s] = [a, b].map(([from, to]) => from.clone().lerp(to, (i + 1) / bays));
      trim("steel", bar("steel", i % 2 ? q : p, i % 2 ? r : s, thick), bar("steel", r, s, thick));
    }
  };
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
  build("steel", slab(-LEG.x, LEG.x, -93.6, -92.4, GRIDIRON + 0.35, 0.12));
  for (const z of [-93.55, -92.45]) rail(at(-LEG.x, GRIDIRON + 0.35, z), at(LEG.x, GRIDIRON + 0.35, z));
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
    start: { stand: [0, DECK, 12], yaw: 0, pitch: 0.02, weather: "afternoon", at: 2 },
    lifts: { stand: [-4, DECK, 35], yaw: 2.2, pitch: 0.16, weather: "afternoon", at: 2 },
    stage: { stand: [0, CROWN, -58], yaw: 0, pitch: -0.06, weather: "afternoon", at: 2 },
    leap: { stand: [0, STAGE, -102], yaw: 0, pitch: -0.42, weather: "afternoon", at: 2 },
    under: { stand: [-22, GROUND + 0.14, -64], yaw: -0.95, pitch: 0.8, weather: "afternoon", at: 2, fov: 84 },
  },
  route,
  floors: TOWN,
  layOut,
};
