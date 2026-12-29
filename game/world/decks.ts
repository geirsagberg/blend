// The decks of the upper city around the First Deck, and what holds them up. Most were rebuilt on arches. The oldest still stands on the
// straight piers it was built with, with steel braces and patched concrete. No rendering here.
import { type Hole, type Plane, at, bar, createArches, inPlane, slab } from "./arches";
import type { Tools } from "./city";
import { type Box, GROUND, STREET, mainBays } from "./level";
import { AMBER, RUST, boxAt, random } from "./place";

/** A garden with a fan. `workshops` says from which row of piers to which the rooms reach, counted from the sea. The bays beside them stay open. */
export type Deck = { x: number; top: number; z: number; wide: number; deep: number; fan: number; workshops?: [number, number]; braced?: true };
export const DECKS: Deck[] = [
  { x: -40, top: 33, z: -34, wide: 24, deep: 30, fan: 1.1, braced: true },
  // The truss from the First Deck comes in at the middle row. Whoever swings on from it goes out through the seaward bay.
  { x: 52, top: 27, z: -26, wide: 24, deep: 26, fan: 1, workshops: [1, 2] },
  // The railway passes under the inland bay, and the truss from the First Deck ends there.
  { x: -40, top: 27, z: -118, wide: 22, deep: 34, fan: 1.05, workshops: [0, 2] },
  // Wash Steps takes the place of this one.
  { x: 40, top: 25, z: -128, wide: 20, deep: 26, fan: 0.95 },
  { x: -58, top: 24, z: -200, wide: 24, deep: 40, fan: 1.2, workshops: [0, 3] },
  { x: 58, top: 31, z: 40, wide: 26, deep: 34, fan: 1.1, workshops: [0, 3] },
];
export const THICK = 2.6;
/** How wide a pier is, and how far it stands in from the edge of the deck. */
const PIER = 2.8, INSET = 0.2;
/** People and carts pass between a pier and the houses. */
const ALLEY = 1.7;
/** The lower arches spring under the steam, clear of the roofs and the trains. */
const LOW = 0;
/** New concrete, still paler than what it mends. */
const PATCHED = "tunnel_lime";
/** The walls of the workshops stand back from the face of the piers, behind a gallery. */
const BACK = 1.5, GALLERY = 1.1;

/** The two lines of piers under a deck, and the rows across them from the sea and inland. */
function gridOf({ x, z, wide, deep }: Deck) {
  const [across, along] = [wide, deep].map((size) => size / 2 - INSET - PIER / 2);
  const bays = Math.ceil((deep - 5) / 13);
  return { lines: [x - across, x + across], rows: Array.from({ length: bays + 1 }, (_, i) => z - along + (2 * along * i) / bays) };
}
/** No pier can come down where the trains run. */
const onRails = (x: number, z: number) => mainBays.some(({ at }) => Math.hypot(at.x - x, at.z - z) < 5);
const arched = DECKS.filter(({ workshops }) => workshops);
const PIERS = arched.flatMap((deck) => {
  const { lines, rows } = gridOf(deck);
  return lines.flatMap((x) => rows.filter((z) => !onRails(x, z)).map((z) => ({ x, z })));
});

/** Makes room for the piers: a house steps back from them, and one under a deck stays below its arches. Too little of it may be left. */
export function besidePiers(house: Box): Box | undefined {
  const { min, max } = { min: house.center.clone().sub(house.half), max: house.center.clone().add(house.half) };
  const room = PIER / 2 + ALLEY;
  for (const pier of PIERS) {
    const cuts = (["x", "z"] as const).flatMap((axis) => [{ axis, end: max, to: pier[axis] - room, cut: max[axis] - pier[axis] + room }, { axis, end: min, to: pier[axis] + room, cut: pier[axis] + room - min[axis] }]);
    if (cuts.some(({ cut }) => cut <= 0)) continue;
    const { axis, end, to } = cuts.reduce((best, other) => (other.cut < best.cut ? other : best));
    end[axis] = to;
  }
  if (max.x - min.x < 5.5 || max.z - min.z < 5.5) return;
  if (arched.some(({ x, z, wide, deep }) => max.x > x - wide / 2 && min.x < x + wide / 2 && max.z > z - deep / 2 && min.z < z + deep / 2)) while (max.y > LOW - 3) max.y -= 3.2;
  return boxAt((min.x + max.x) / 2, max.y, (min.z + max.z) / 2, max.x - min.x, house.half.y * 2, max.z - min.z, house.surface);
}

/** Two floors of arches between two lines of piers, with workshops on the upper one. */
export function carryOnArches(tools: Tools, deck: Deck) {
  const { build, trim, hold, light, pierLamp, lineUp } = tools;
  const { lines, rows } = gridOf(deck);
  const face = PIER / 2, round = (rows[1] - rows[0]) / 2 - face;
  // The arches along both sides are round, and their crowns come up close under what they carry.
  const under = deck.top - THICK, high = under - round - 0.7, ledge = LOW + round + 1.2, floor = high - 3.5;
  const { pier, span, rooms, rail, glazing } = createArches(tools, { low: LOW, high, ledge, floor });
  const [west, east] = [lines[0] + face, lines[1] - face];
  /** An arch between two piers. Pom can hold on along its edge, on the sides in `lips`. */
  const vault = (wall: Plane, from: number, to: number, spring: number, over: number, lips: number[], head = over) => {
    const curve = span(wall, from, to, spring, over, () => head);
    for (const lip of lips) {
      const line = wall.line + lip * (face + 0.05);
      hold(...curve.slice(2, -2).map(([along, y]) => (wall.axis === "x" ? at(along, y - 0.05, line) : at(line, y - 0.05, along))));
    }
  };
  const [first, last] = deck.workshops!;
  const open = (bay: number) => bay < first || bay >= last;

  lines.forEach((x, side) => {
    const out = side ? 1 : -1, wall = { axis: "z", line: x, thick: PIER } as const;
    const standing = rows.filter((z) => !onRails(x, z));
    for (const z of standing) pier(x, z, PIER, under);
    standing.slice(1).forEach((z, i) => {
      // Over the railway one wide arch carries the pier that has no room to come down.
      const above = rows.find((row) => row > standing[i] && row < z), head = above ? ledge + 1.2 : ledge;
      vault(wall, standing[i] + face, z - face, LOW, ledge, [out], head);
      if (above) pier(x, above, PIER, under, head);
    });
    rows.slice(1).forEach((z, i) => vault(wall, rows[i] + face, z - face, high, under, open(i) ? [-1, 1] : [out]));
  });
  rows.forEach((z, i) => {
    const wall = { axis: "x", line: z, thick: PIER } as const;
    if (!lines.some((x) => onRails(x, z))) vault(wall, west, east, LOW, ledge, []);
    const beside = [i - 1, i].some((bay) => bay >= 0 && bay < rows.length - 1 && open(bay));
    // Across the deck Pom only holds on in the open bays. At a closed end it would reach past the chimneys that Pim aims for.
    vault(wall, west, east, high, under, beside ? [-1, 1].filter((side) => open(side < 0 ? i - 1 : i)) : []);
  });

  // ---------------------------------------------------------------- the workshops
  const [x0, x1, z0, z1] = [lines[0] - face + BACK, lines[1] + face - BACK, rows[first] - face + BACK, rows[last] + face - BACK];
  rooms(x0, x1, z0, z1, under, [], "brick", GALLERY);
  // Beams from pier to pier carry the floor, with a girder between them in every bay.
  for (const z of rows.slice(first, last + 1)) build("concrete", slab(west, east, z - 0.7, z + 0.7, floor - 0.9, 1.4));
  for (let i = first; i < last; i++) {
    const [a, b] = [rows[i] + face, rows[i + 1] - face], z = (a + b) / 2, y = floor - 0.9;
    for (const x of lines) build("concrete", slab(x - 0.35, x + 0.35, a, b, y, 1.1));
    lineUp("girder-bay", at(lines[0], y, z), at(lines[1], y, z));
    hold(at(west + 1, y - 1.02, z), at(east - 1, y - 1.02, z));
    trim("steel", boxAt(deck.x, y - 1, z, 0.04, 1.2, 0.04), boxAt(deck.x, y - 2.2, z, 0.7, 0.08, 0.7));
    trim("lamp", boxAt(deck.x, y - 2.28, z, 0.4, 0.08, 0.4));
    light(deck.x, y - 2.6, z, 22, AMBER, 1.6);
  }
  /** A front between two piers: a door to the gallery between tall windows, and a row of smaller ones over them. `out` is the way it faces. */
  const front = (axis: "x" | "z", wall: number, out: number, from: number, to: number) => {
    const middle = (from + to) / 2, plane = { axis, line: wall + out * 0.05, thick: 0.16 };
    const sides = Math.max(1, Math.floor(((to - from) / 2 - 1) / 3.6)), long = ((to - from) / 2 - 1) / sides;
    const windows: Hole[] = [[middle - 1.2, middle + 1.2, floor + 4.7, floor + 6.5]];
    for (let i = 0; i < sides; i++) for (const s of [-1, 1]) {
      const spot = middle + s * (1 + (i + 0.5) * long), half = Math.min(1.3, long / 2 - 0.35);
      windows.push([spot - half, spot + half, floor + 1, floor + 4]);
    }
    for (const hole of windows) {
      glazing(plane, hole, "steel", true);
      for (const [foot, head, over] of [[hole[2] - 0.18, hole[2], 0.15], [hole[3], hole[3] + 0.32, 0.2]]) trim("concrete", inPlane({ ...plane, thick: 0.36 }, hole[0] - over, hole[1] + over, foot, head));
    }
    trim("steel", inPlane({ ...plane, thick: 0.2 }, middle - 0.6, middle + 0.6, floor, floor + 2.2));
    trim("wood", inPlane({ ...plane, thick: 0.26 }, middle - 0.5, middle + 0.5, floor, floor + 2.1));
    trim("lamp", inPlane({ ...plane, line: wall + out * 0.2, thick: 0.2 }, middle - 0.14, middle + 0.14, floor + 2.5, floor + 2.7));
    const edge = wall + out * (GALLERY - 0.06), spot = (along: number) => (axis === "x" ? at(along, floor, edge) : at(edge, floor, along));
    rail(spot(from), spot(to));
    const lamp = spot(middle);
    light(lamp.x, floor + 2.7, lamp.z, 8, AMBER, 1.2);
  };
  for (let i = first; i < last; i++) for (const [wall, out] of [[x0, -1], [x1, 1]]) front("z", wall, out, rows[i] + face, rows[i + 1] - face);
  for (const [wall, out] of [[z0, -1], [z1, 1]]) front("x", wall, out, west, east);

  // Lamps on the corner piers light the street under the deck.
  lines.forEach((x, side) => {
    const inward = side ? -1 : 1;
    for (const z of [rows[0], rows[rows.length - 1]]) pierLamp(x + inward * face, GROUND, z, inward);
  });
}

/** What keeps the old deck standing: steel crosses high up between the seaward piers, collars, and concrete patched where the steel inside rusted. */
export function mend({ build, trim, mark }: Tools, { x, top, z, wide, deep }: Deck) {
  const across = wide / 2 - 2.6, along = deep / 2 - 2.5, width = 1.8;
  const [west, east] = [x - across, x + across], [sea, middle, land] = [z - along, z, z + along];
  // The crosses stand along the sides only, above where Pim passes. Pom holds the girders across the deck, and Pim swings out to sea below them.
  // The inland bay stays open, so that Pim can swing through from the truss.
  const [low, high] = [15.5, 26];
  for (const px of [west, east]) {
    for (const y of [low, high]) build("steel", bar("steel", at(px, y, sea), at(px, y, middle), 0.3, 0.36));
    build("steel", bar("steel", at(px, low, sea), at(px, high, middle), 0.22, 0.28), bar("steel", at(px, high, sea), at(px, low, middle), 0.22, 0.28));
    build("steel", boxAt(px, (low + high) / 2 + 0.5, (sea + middle) / 2, 0.3, 1, 1));
    for (const pz of [sea, middle]) for (const y of [5, low, high]) trim("steel", boxAt(px, y + 0.45, pz, width + 0.14, 0.9, width + 0.14));
  }
  // Two shafts got a new jacket where a patch was no longer enough. Nothing here is solid, so that Pim catches on no ledge.
  for (const [px, pz, y, tall] of [[east, land, 12, 6], [west, middle, 1.5, 5]]) trim(PATCHED, boxAt(px, y, pz, width + 0.1, tall, width + 0.1));
  // Corners broke off first. Each was cut square and cast again in paler concrete with a dark joint around it, and rust still runs out below most.
  const roll = random(1931);
  for (const px of [west, east]) for (const pz of [sea, middle, land]) for (let y = top - 4 - roll() * 2; y > STREET + 8; y -= 4 + roll() * 3) {
    const [sx, sz] = [roll() < 0.5 ? -1 : 1, roll() < 0.5 ? -1 : 1], [w, d, tall] = [0.8 + roll() * 0.8, 0.8 + roll() * 0.8, 1.5 + roll() * 1.7];
    if ([5, low, high].some((node) => node + 0.6 > y - tall && node - 0.6 < y)) continue;
    const patch = (surface: string, proud: number, joint: number) => trim(surface, boxAt(px + sx * (width / 2 + proud - (w + joint) / 2), y + joint, pz + sz * (width / 2 + proud - (d + joint) / 2), w + joint, tall + 2 * joint, d + joint));
    patch("concrete_dark", 0.02, 0.08);
    patch(PATCHED, 0.04, 0);
    if (roll() < 0.7) for (const [out, turn] of [[0, sz > 0 ? 0 : Math.PI], [1, (sx * Math.PI) / 2]]) mark(RUST, px + sx * (out ? width / 2 : (width - w) / 2), y - tall - 0.75, pz + sz * (out ? (width - d) / 2 : width / 2), 0.7, 1.5, turn);
  }
}
