// The decks of the upper city around the First Deck, and what holds them up. Most were rebuilt on arches. The oldest still stands on the
// straight piers it was built with, with steel braces and patched concrete. No rendering here.
import { type Hole, at, bar, createArches, inPlane, slab } from "./arches";
import type { Tools } from "./city";
import { type Box, GROUND, STREET } from "./level";
import { AMBER, RUST, boxAt, random } from "./place";

/** A garden with a fan. `workshops` says from which row of piers to which the rooms reach, counted from the sea. The bays beside them stay open. A half is the middle of a bay, where a wall hangs from the deck. `shift` moves the row between the ends inland. */
export type Deck = { x: number; top: number; z: number; wide: number; deep: number; fan: number; workshops?: [number, number]; shift?: number; braced?: true };
export const DECKS: Deck[] = [
  { x: -40, top: 33, z: -34, wide: 24, deep: 30, fan: 1.1, braced: true },
  // The truss from the First Deck lands on the seaward wall of the workshops. Whoever swings on from it goes out through the seaward half of the arch.
  { x: 52, top: 27, z: -26, wide: 24, deep: 26, fan: 1, workshops: [0.5, 1] },
  // The inland arch clears the railway, and the truss from the First Deck ends at its inland piers.
  { x: -40, top: 27, z: -118, wide: 22, deep: 34, fan: 1.05, workshops: [0, 1], shift: -4 },
  // Wash Steps takes the place of this one.
  { x: 40, top: 25, z: -128, wide: 20, deep: 26, fan: 0.95 },
  { x: -58, top: 24, z: -200, wide: 24, deep: 40, fan: 1.2, workshops: [0, 2] },
  { x: 58, top: 31, z: 40, wide: 26, deep: 34, fan: 1.1, workshops: [0, 2] },
];
export const THICK = 2.6;
/** How wide a pier is, and how far it stands in from the edge of the deck. */
const PIER = 2.8, INSET = 0.2;
/** People and carts pass between a pier and the houses. */
const ALLEY = 1.7;
/** How high the roofs under a deck may reach, clear of whoever swings there. */
const ROOFS = -3;
/** The most that an arch rises. A wider one is flatter, so that its piers stand free and the workshops stay high up. */
const RISE = 6.5;
/** New concrete, still paler than what it mends. */
const PATCHED = "tunnel_lime";
/** The walls of the workshops stand back from the face of the piers, behind a gallery. */
const BACK = 1.5, GALLERY = 1.1;

/** The two lines of piers under a deck, and the rows across them from the sea and inland. */
function gridOf({ x, z, wide, deep, shift = 0 }: Deck) {
  const [across, along] = [wide, deep].map((size) => size / 2 - INSET - PIER / 2);
  const bays = Math.ceil((deep - 5) / 26);
  return { lines: [x - across, x + across], rows: Array.from({ length: bays + 1 }, (_, i) => z - along + (2 * along * i) / bays + (i % bays ? shift : 0)) };
}
const arched = DECKS.filter(({ workshops }) => workshops);
const PIERS = arched.flatMap((deck) => {
  const { lines, rows } = gridOf(deck);
  return lines.flatMap((x) => rows.map((z) => ({ x, z })));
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
  if (arched.some(({ x, z, wide, deep }) => max.x > x - wide / 2 && min.x < x + wide / 2 && max.z > z - deep / 2 && min.z < z + deep / 2)) while (max.y > ROOFS) max.y -= 3.2;
  return boxAt((min.x + max.x) / 2, max.y, (min.z + max.z) / 2, max.x - min.x, house.half.y * 2, max.z - min.z, house.surface);
}

/** Wide arches between two lines of piers, with workshops between some of them. */
export function carryOnArches(tools: Tools, deck: Deck) {
  const { build, trim, put, hold, light, pierLamp, lineUp } = tools;
  const { lines, rows } = gridOf(deck);
  const face = PIER / 2, round = Math.max(...rows.slice(1).map((z, i) => (z - rows[i]) / 2 - face));
  // The crowns of the arches come up close under what they carry.
  const under = deck.top - THICK, spring = under - Math.min(round, RISE) - 0.7, floor = spring - 3.5;
  const { pier, block, span, rooms, rail, glazing } = createArches(tools, { spring, floor });
  const [west, east] = [lines[0] + face, lines[1] - face];
  const [first, last] = deck.workshops!;
  const open = (row: number) => row < first || row > last;
  /** Where a row lies, or a spot between two. */
  const along = (row: number) => {
    const i = Math.min(Math.floor(row), rows.length - 2);
    return rows[i] + (rows[i + 1] - rows[i]) * (row - i);
  };
  /** The seaward and the inland wall. One in the middle of a bay is of brick, and hangs from the deck with its gallery and the end of the floor. */
  const HUNG = 1.2, hung = [first, last].map((row) => !Number.isInteger(row));
  const [z0, z1] = [[first, -1], [last, 1]].map(([row, out], i) => along(row) + out * (hung[i] ? HUNG / 2 - 0.02 : face - BACK));

  lines.forEach((x, side) => {
    const out = side ? 1 : -1;
    for (const z of rows) pier(x, z, PIER, under);
    // Pom can hold on along the edge of an arch: all along the outer one, and along the inner one where no workshops stand behind it.
    rows.slice(1).forEach((z, i) => {
      const curve = span({ axis: "z", line: x, thick: PIER }, rows[i] + face, z - face, under).slice(2, -2);
      for (const lip of [-1, 1]) {
        const free = lip === out ? curve : curve.filter(([spot]) => spot < z0 - GALLERY || spot > z1 + GALLERY);
        if (free.length > 1) hold(...free.map(([spot, y]) => at(x + lip * (face + 0.05), y - 0.05, spot)));
      }
    });
  });
  rows.forEach((z, i) => {
    const curve = span({ axis: "x", line: z, thick: PIER }, west, east, under).slice(2, -2);
    // Across the deck Pom only holds on in the open bays. At a closed end it would reach past the chimneys that Pim aims for.
    if (![i - 0.1, i + 0.1].some((row) => row > 0 && row < rows.length - 1 && open(row))) return;
    for (const lip of [-1, 1]) if (open(i + lip * 0.1)) hold(...curve.map(([spot, y]) => at(spot, y - 0.05, z + lip * (face + 0.05))));
  });

  // ---------------------------------------------------------------- the workshops
  const [x0, x1] = [lines[0] - face + BACK, lines[1] + face - BACK];
  const [inner0, inner1] = [z0, z1].map((z, i) => (hung[i] ? along([first, last][i]) : z));
  rooms(x0, x1, inner0, inner1, under, [], "brick", GALLERY);
  // Beams from pier to pier carry the floor, with a girder between them in every bay.
  rows.forEach((z, i) => { if (!open(i)) build("concrete", slab(west, east, z - 0.7, z + 0.7, floor - 0.9, 1.4)); });
  /** The stretches of the workshops from pier to pier, or from a hung wall to a pier. */
  const bays = rows.slice(1).flatMap((z, i) => (i + 1 > first && i < last ? [[i < first ? along(first) + HUNG / 2 : rows[i] + face, i + 1 > last ? along(last) - HUNG / 2 : z - face]] : []));
  for (const [a, b] of bays) {
    const z = (a + b) / 2, y = floor - 0.9;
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
    gallery(axis, wall, out, from, to, middle);
  };
  /** The railing of the gallery in front of a wall, and the light over the door to it. */
  const gallery = (axis: "x" | "z", wall: number, out: number, from: number, to: number, door: number, reach = 8, power = 1.2) => {
    const edge = wall + out * (GALLERY - 0.06), spot = (along: number) => (axis === "x" ? at(along, floor, edge) : at(edge, floor, along));
    rail(spot(from), spot(to));
    const lamp = spot(door);
    light(lamp.x, floor + 2.7, lamp.z, reach, AMBER, power);
  };
  /** A front of brick that hangs from the deck. Pairs of flat bars come down in front of it to a girder under the gallery, which carries both. They stand evenly between the piers, each before a pier of brick between two windows. */
  const hungFront = (row: number, wall: number, out: number) => {
    const middle = along(row), face = middle + (out * HUNG) / 2, edge = wall + out * GALLERY, turn = out > 0 ? 0 : Math.PI;
    const [from, to] = [lines[0] - PIER / 2, lines[1] + PIER / 2], POST = 1, BAY = (east - west) / 5, DEPTH = 0.24;
    /** The door is beside the middle pair, and a plain bay ends the wall where the painting has one. */
    const bays = Array.from({ length: 6 }, (_, i) => ({ x: from + POST + (i + 0.5) * BAY, name: i === 2 ? "workshop-door-bay" : i < 5 ? "workshop-bay" : undefined }));
    build("brick", slab(from + POST, to - POST, Math.min(face - out * DEPTH, middle - (out * HUNG) / 2), Math.max(face - out * DEPTH, middle - (out * HUNG) / 2), under, under - floor));
    for (const { x, name } of bays) {
      if (name) put(name, { x, y: floor, z: face, turn });
      else build("brick", slab(x - BAY / 2, x + BAY / 2, Math.min(face, face - out * DEPTH), Math.max(face, face - out * DEPTH), under, under - floor));
    }
    // A post of concrete closes each end of the wall. The truss from the First Deck rests on one.
    for (const x of [from + POST / 2, to - POST / 2]) block(boxAt(x, under, middle, POST, under - floor, HUNG));
    build("concrete", slab(x0 - GALLERY, x1 + GALLERY, Math.min(edge, middle), Math.max(edge, middle), floor, 0.45));
    const web = edge - out * 0.7;
    build("girder", slab(from, to, Math.min(web, middle - (out * HUNG) / 2), Math.max(web, middle - (out * HUNG) / 2), floor - 0.45, 1.85));
    for (let i = 0; i < 5; i++) {
      const x = west + (i + 0.5) * BAY;
      for (const name of ["deck-hanger", "gallery-girder"]) put(name, { x, y: floor, z: edge, turn });
    }
    const END = 2.4;
    for (const x of [west - END / 2, east + END / 2]) put("gallery-girder-end", { x, y: floor, z: edge, turn });
    // Its lamp also shows the bars up to the deck.
    gallery("x", wall, out, west, east, bays[2].x, 17, 1.8);
  };
  for (const [a, b] of bays) for (const [wall, out] of [[x0, -1], [x1, 1]]) front("z", wall, out, a, b);
  [[z0, -1], [z1, 1]].forEach(([wall, out], i) => (hung[i] ? hungFront([first, last][i], wall, out) : front("x", wall, out, west, east)));
  // No pier closes the ends of the gallery in front of a hung wall.
  [[z0, -1], [z1, 1]].forEach(([wall, out], i) => {
    if (hung[i]) for (const [x, end, s] of [[west, x0, -1], [east, x1, 1]]) {
      const corner = at(end + s * (GALLERY - 0.06), floor, wall + out * (GALLERY - 0.06));
      rail(at(x, floor, corner.z), corner);
      rail(corner, corner.clone().setZ(wall));
    }
  });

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
