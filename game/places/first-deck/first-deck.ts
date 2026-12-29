// The First Deck, where the run starts. Here is the Lift Court inland and what holds it up. `lane.ts` and `court.ts` hold what lies seaward of it, on the piers in `middle.ts`, and `theater.ts` the end of the deck.
import { Matrix4 } from "three";
import type { Tools } from "../../world/city";
import { type Box, GROUND } from "../../world/level";
import { boxAt } from "../../world/place";
import { surfaces } from "./surfaces";
import { part, railing, solid } from "../../world/shapes";
import type { Place } from "../place";
import { layCourt } from "./court";
import { CROWN, DECK, ROOMS, at, createKit, slab } from "./kit";
import { layLane } from "./lane";
import { CAGE, LIFTS, SHAFT, WEIGHT } from "./lifts";
import { layMiddle, route as middle } from "./middle";
import { STAGE, layTheater, route as theater } from "./theater";

/** The court keeps clear of the railway, which curves past its inland corner. */
const COURT = [[-28, -6.5, 36, 72], [-6.5, 0, 36, 64]];

/** Everything Pim runs on here. */
const route: Box[] = [
  ...middle,
  ...COURT.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, DECK, 1)),
  ...theater,
];

/** Houses of the lower city that stand clear of the piers: x, z, width, depth and storeys. */
const TOWN = [[-1.1, -58.1, 12, 18, 6], [-29.6, -31.8, 24, 12, 6], [-19.3, 16.5, 9, 7, 5], [-0.1, 20.5, 9, 9, 5], [-18, -6.5, 9, 7, 5], [16.2, -63.8, 8, 12, 4], [-3.7, -29.5, 9, 15, 5], [-19.3, -47.8, 9, 9, 5]]
  .map(([x, z, wide, deep, storeys]) => boxAt(x, GROUND + 3.2 * storeys + 0.8, z, wide, 60, deep));

function layOut(tools: Tools) {
  const { build, trim, blocks, gather, hold } = tools;
  const kit = createKit(tools);
  const { steel, rope, rail, pier, arches, rooms } = kit;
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
  const landingHalf = 0.9;
  rail(at(-13, DECK, 36.1), at(-27.9, DECK, 36.1));
  const edge = [[-27.9, 71.9], [-6.6, 71.9], [-6.6, 63.9], [-0.1, 63.9], [-0.1, 34]];
  edge.slice(1).forEach(([x, z], i) => rail(at(edge[i][0], DECK, edge[i][1]), at(x, DECK, z)));
  const openings = [36.1, ...LIFTS.flatMap(({ z }) => [z - landingHalf, z + landingHalf]), 71.9];
  for (let i = 0; i < openings.length; i += 2) rail(at(-27.9, DECK, openings[i]), at(-27.9, DECK, openings[i + 1]));

  // The winding house, with its ridge from west to east and a door toward the court.
  const HOUSE = { x: -23.25, z: 54.25, wide: 5.5, deep: 8.5, eaves: 4.2, pitch: 0.5 };
  build("concrete", boxAt(HOUSE.x, DECK + HOUSE.eaves, HOUSE.z, HOUSE.wide, HOUSE.eaves, HOUSE.deep));
  const run = HOUSE.deep / 2 + 0.3, lift = run * Math.tan(HOUSE.pitch);
  for (const s of [-1, 1]) build("zinc", part("zinc", HOUSE.x, DECK + HOUSE.eaves + lift / 2 - 0.1, HOUSE.z + (s * run) / 2, HOUSE.wide + 0.5, 0.2, run / Math.cos(HOUSE.pitch), s * HOUSE.pitch)(new Matrix4()));
  for (let i = 0; i < 5; i++) build("concrete", boxAt(HOUSE.x, DECK + HOUSE.eaves + (lift * (i + 0.7)) / 5, HOUSE.z, HOUSE.wide, lift / 5, HOUSE.deep * (1 - (i + 1) / 5.5)));
  trim("steel", boxAt(HOUSE.x + HOUSE.wide / 2, DECK + 2.1, HOUSE.z, 0.08, 2.1, 1));
  // Steam from below drives the lifts. Its main climbs beside a pier, through the court and into the house.
  build("zinc", boxAt(-23.4, DECK + 1.6, 59.4, 0.8, DECK + 1.6 - GROUND, 0.8), slab(-23.8, -23, 58.4, 59.4, DECK + 1.6, 0.8));

  for (const { z } of LIFTS) {
    const { x0, x1, half, head } = SHAFT;
    // The cage stops below the deck. The treads span the gap to the court.
    const sill = CAGE.x + CAGE.wide / 2 + 0.035, tread = (-28 - sill) / 3;
    for (let i = 0; i < 3; i++) {
      const y = CAGE.court + (i * (DECK - CAGE.court)) / 3;
      build("steel", slab(sill + i * tread, sill + (i + 1) * tread, z - landingHalf, z + landingHalf, y, 0.32));
    }
    for (const side of [-landingHalf, landingHalf]) rail(at(sill, CAGE.court, z + side), at(-27.9, DECK, z + side));
    const levels = [...Array.from({ length: 10 }, (_, i) => GROUND + 6.4 * i), 40.2, 47, head];
    const corners = [[x0, z - half], [x1, z - half], [x1, z + half], [x0, z + half]];
    for (const [x, d] of corners) steel(at(x, GROUND, d), at(x, head, d), 0.3);
    levels.slice(1).forEach((y, i) => {
      corners.forEach(([x, d], k) => {
        const [nx, nd] = corners[(k + 1) % 4];
        if (k === 1 && y === 40.2) return; // The landing crosses here.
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
    const cx = CAGE.x, radius = 2.4;
    const way = at(HOUSE.x + 1 - cx, 0, HOUSE.z - z).normalize();
    const wheel = at(cx, CAGE.ropeTop, z).addScaledVector(way, radius);
    const rim = (a: number) => wheel.clone().addScaledVector(way, Math.cos(a) * radius).setY(wheel.y + Math.sin(a) * radius);
    for (let i = 0; i < 16; i++) steel(rim((i / 16) * Math.PI * 2), rim(((i + 1) / 16) * Math.PI * 2), 0.22, 0.22);
    for (let i = 0; i < 4; i++) steel(rim((i / 4) * Math.PI), rim((i / 4 + 1) * Math.PI), 0.12);
    const axle = at(-way.z, 0, way.x).multiplyScalar(0.55);
    for (const s of [-1, 1]) {
      const bearing = wheel.clone().addScaledVector(axle, s);
      for (const d of [-1.5, 1.5]) steel(bearing, at(bearing.x, top, z + d), 0.24);
    }
    steel(wheel.clone().sub(axle), wheel.clone().add(axle), 0.3);
    rope(rim(Math.PI / 2), at(HOUSE.x, DECK + HOUSE.eaves + 0.6, HOUSE.z + Math.sign(z - HOUSE.z) * 3.2));

    // The weight runs between two rails outside the braced frame. Only its pulley spans the guide.
    const guide = z + WEIGHT.dz;
    for (const d of [guide - WEIGHT.deep / 2 - 0.13, guide + WEIGHT.deep / 2 + 0.13]) {
      build("steel", boxAt(WEIGHT.x, head, d, 0.26, head - GROUND, 0.14));
      build("concrete", boxAt(WEIGHT.x, GROUND + 0.28, d, 0.4, 0.28, 0.22));
    }
    steel(at(WEIGHT.x, head, z - half), at(WEIGHT.x, head, guide - 0.6), 0.23);
    build("steel", boxAt(WEIGHT.x, head + 0.2, guide, 0.3, 0.4, 0.4));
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

  layTheater(tools, kit);

  // People, to tell how large it all is.
  gather(-14, DECK, 45);
  gather(-35, yard, 48);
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
  movers: LIFTS.flatMap(({ cage, counterweight }) => [cage, counterweight]),
  floors: TOWN,
  surfaces,
  shapes: {
    "rope-coil": [part("rope", 0, 0.26, 0, 1.3, 0.52, 1.3)],
    "rope-coil-low": [part("rope", 0, 0.16, 0, 1, 0.32, 1)],
    "first-deck-sandbag": [solid("linen", -0.22, 0.22, 0, 0.6, -0.2, 0.2)],
    "first-deck-curtain": [solid("linen", 0, 1.45, 0, 2.4, -0.25, 0.25), solid("linen", 0, 1, 2.4, 5, -0.25, 0.25)],
    "first-deck-handrail": [railing("steel", [0, 0, 0], [0, -6 / 7, 2], 0.92)],
    "rope-spool": [part("wood", 0, 0.39, 0, 0.9, 0.78, 0.9)],
  },
  layOut,
};
