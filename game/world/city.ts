// Lays out the city around the route as plain data: terraces on tall piers, brick streets and steam mains
// below. The hills on both sides are in `hills.ts`. Everything stands on something: `floorAt` finds what is under a pier. What is laid out here is both
// drawn and solid, so nothing can look firm and give way. No rendering here.
import { Box2, Box3, MathUtils, Matrix4, Quaternion, Vector2, Vector3 } from "three";
import { FLOAT_SHAPES, layOutFloats } from "./floats";
import { HILL_SHAPES, groundAt, layOutHills } from "./hills";
import { landAt } from "./land";
import { overlap } from "../movement/overlap";
import { HOUSE_SHAPES, buildHouses, dressing, holdStacks, leadRoof, props } from "./houses";
import { type Box, GROUND, PYLONS, QUAY, STAIR, STREET, SWITCHES, TUNNELS, TURNOUT, WATER, HOISTS, MOUTHS, beams, besideLine, branch, branchBays, branchBy, fromBranch, mainBays, oldStreet, orchardLine, route } from "./level";
import { TURNOUTS, apart, beside, fixedRails, reach } from "./turnout";
import { AMBER, CITRUS, COVER, DANGER, ESTUARY, GRATE, MOSS, PALE, PATCH, RUNOFF, RUST, SALTS, SEVEN, SOOT, THREE, TRAIN, TWELVE, type Spot, boxAt, matrixAt, noise, random } from "./place";
import { movers, onMover } from "./movers";
import { PLACES, placeAt } from "../places";
import type { Round } from "./people";
import { SHAPES as COMMON, type Shape, part } from "./shapes";
import { foundations, mills } from "./streets";
import type { Chimney } from "./rings";
import { spanStreets } from "./spans";
import { groundFloors, layYards } from "./yards";

/** The ordinary street stands here until a place takes its ground. */
const ordinary = !placeAt(-5, -240);
route.push(...(ordinary ? oldStreet : []), ...PLACES.flatMap((place) => place.route ?? []));

const SHAPES: Record<string, Shape[]> = Object.assign({}, COMMON, HILL_SHAPES, HOUSE_SHAPES, FLOAT_SHAPES, ...PLACES.map((place) => place.shapes));
/** A place that Pom can hold on to. `beam` says which beam, pipe or stretch of railway it is on. Those in `beams` come first.
 * On the orchard line, `along` is how far along its cable the place is, and Pom runs on from there. `float` says which of the `floats` it is on,
 * and `mover` which of the `movers`. `grip` is how far the place is from the middle of either, before that is turned.
 * `chimney` is one that Pim has to swing past from here. */
export type Hold = { point: Vector3; beam: number; along?: number; float?: number; mover?: number; grip?: Vector3; chimney?: Chimney };
/** A picture from the sheet of marks, and where its square of 1 m by 1 m goes. */
export type Mark = { cell: number; place: Matrix4 };
export type Vent = { at: Vector3; size: number; rise: number };
/** A light that shines on what is near it. */
export type Lamp = { at: Vector3; reach: number; color: Vector3 };
/** A soft warm light pool baked into `uCityLight` for the lower city (lit windows, shop fronts, passage ends). */
export type Pool = { at: Vector3; radius: number; color: Vector3 };

/** The valley sides start here. */
const FOOT = 114;
const FLOOR = 3.2;
/** What the houses are built of. Most are brick. */
const WALLS = ["brick", "brick_ochre", "brick", "plaster"];
const facadeOf = (wall: string) => wall.replace("brick", "facade").replace("plaster", "facade_plaster");
/** The houses along the street, left and right by turns: how their windows are set, and what stands on top. Those that carry a
 * pylon of the orchard line have a flat roof. Homes have small windows, some with glazed rooms that stand out from the wall. */
const HOUSES = [
  ["loft", "roof-saw"], ["oriel", "roof-gable"], ["home", "roof-top"], ["tall", "roof-works"], ["tall", "roof-gable"],
  ["works", "roof-saw"], ["loft", "roof-works"], ["oriel", "roof-top"], ["home", "roof-top"], ["oriel", "roof-gable"],
  ["loft", "roof-saw"], ["tall", "roof-works"], ["oriel", "roof-top"], ["home", "roof-saw"], ["tall", "roof-gable"],
  ["loft", "roof-gable"], ["home", "roof-top"], ["works", "roof-saw"], ["oriel", "roof-top"], ["tall", "roof-top"],
].map(([style, roof]) => ({ style, roof }));
type RailBay = { at: Vector3; next: Vector3; slot: number; turnout?: { end: number; s: number } };
const track: RailBay[] = mainBays.map(({ along, at, next }, slot) => {
  const end = SWITCHES.findIndex((sw) => sw.way > 0 ? along >= sw.along && along < sw.along + TURNOUT : along >= sw.along - TURNOUT && along < sw.along);
  if (end < 0) return { at, next, slot };
  const sw = SWITCHES[end];
  return { at, next, slot, turnout: { end, s: (along - sw.along) * sw.way } };
});
const clearOfTrack = (x: number, z: number, gap: number) => track.every(({ at }) => Math.hypot(at.x - x, at.z - z) > gap);

/** What the city is laid out with. Places use the same tools. */
function createTools() {
  const lamps: Lamp[] = [];
  const pools: Pool[] = [];
  const vents: Vent[] = [];
  /** Where people stand and talk, and how much room they keep between them. */
  const crowds: { at: Vector3; room: number }[] = [];
  const gather = (x: number, y: number, z: number, room = 0.55) => crowds.push({ at: new Vector3(x, y, z), room });
  /** Where someone walks up and down. */
  const known: { who: string; at: Vector3; turn: number }[] = [];
  /** One of the named people stands here, and looks toward a spot. */
  const meet = (who: string, at: Vector3, toward: Vector3) => known.push({ who, at, turn: Math.atan2(at.x - toward.x, at.z - toward.z) });
  const rounds: Round[] = [];
  const stroll = (from: Vector3, to: Vector3, wide = 1) => rounds.push({ from, to, wide });
  /** Where many feet have passed, so that the paving is polished there. */
  const treads: Round[] = [];
  const tread = (from: Vector3, to: Vector3, wide = 0.8) => treads.push({ from, to, wide });
  const light = (x: number, y: number, z: number, reach: number, color: number[], power = 1) =>
    lamps.push({ at: new Vector3(x, y, z), reach, color: new Vector3(...color).multiplyScalar(power) });
  const pool = (x: number, y: number, z: number, radius: number, color: number[], power = 1) =>
    pools.push({ at: new Vector3(x, y, z), radius, color: new Vector3(...color).multiplyScalar(power) });

  /** Everything Pim can touch, apart from the route itself. */
  const solid: Box[] = [];
  const spots = new Map<string, Matrix4[]>();
  const place = (name: string, matrix: Matrix4) => {
    const places = spots.get(name);
    if (places) places.push(matrix);
    else spots.set(name, [matrix]);
    solid.push(...(SHAPES[name.split("/")[0]] ?? []).map((shape) => shape(matrix)));
  };
  const put = (name: string, spot: Spot) => place(name, matrixAt(spot));

  // Boxes are gathered by what they are made of and drawn together.
  const built = new Map<string, Box[]>();
  /** Draws boxes that Pim passes through or that only dress a solid one. */
  const trim = (surface: string, ...boxes: Box[]) => {
    built.set(surface, [...(built.get(surface) ?? []), ...boxes]);
  };
  /** Draws boxes and makes them solid. */
  const build = (surface: string, ...boxes: Box[]) => {
    trim(surface, ...boxes);
    solid.push(...boxes.map((box) => ({ ...box, surface })));
  };
  const marks: Mark[] = [];
  /** Puts a mark on a wall that faces `turn`, or flat on the ground. A negative height turns it upside down. */
  const mark = (cell: number, x: number, y: number, z: number, wide: number, high: number, turn = 0, flat = false) => {
    const place = new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeRotationX(flat ? -Math.PI / 2 : 0));
    marks.push({ cell, place: place.multiply(new Matrix4().makeRotationZ(high < 0 ? Math.PI : 0)).multiply(new Matrix4().makeScale(wide, Math.abs(high), 1).setPosition(0, 0, 0.008)).premultiply(new Matrix4().makeTranslation(x, y, z)) });
  };
  const holds: Hold[] = [];
  const nextBeam = () => (holds.at(-1)?.beam ?? -1) + 1;
  /** Lets Pom hold on all the way along a line. */
  const hold = (...line: Vector3[]) => {
    const beam = nextBeam();
    line.slice(1).forEach((b, i) => {
      const count = Math.ceil(line[i].distanceTo(b) / 2.25);
      for (let k = i ? 1 : 0; k <= count; k++) holds.push({ point: line[i].clone().lerp(b, k / count), beam });
    });
  };
  /** Mains that have a model with a repair on it, which takes the place of every fourth length or so. */
  const MENDS = new Set(["truss-main", "market-street-main"]);
  /** Rows of one model along a line from `a` to `b`, each stretched a little so that they meet. `long` is how long one is along its own x axis. */
  const lineUp = (name: string, a: Vector3, b: Vector3, long = 4) => {
    const along = b.clone().sub(a);
    const count = Math.max(1, Math.round(along.length() / long));
    const turn = Math.atan2(-along.z, along.x);
    for (let i = 0; i < count; i++) {
      const { x, y, z } = a.clone().addScaledVector(along, (i + 0.5) / count);
      place(MENDS.has(name) && random(Math.round(x * 71 + z * 13))() < 0.25 ? `${name}-mended` : name, matrixAt({ x, y, z, turn }).scale(new Vector3(along.length() / count / long, 1, 1)));
    }
  };
  /** The houses that fill the city. A pier can stand on them. */
  const blocks: Box[] = [];
  /** The highest thing under a point, to stand a pier on. */
  const floorAt = (x: number, z: number, under: number) =>
    [...route, ...blocks, ...PLACES.flatMap((place) => place.floors ?? [])].reduce((best, { center, half, turn }) => {
      const top = center.y + half.y;
      const at = new Vector3(x - center.x, 0, z - center.z).applyQuaternion(turn.clone().invert());
      return Math.abs(at.x) < half.x && Math.abs(at.z) < half.z && top < under - 1 ? Math.max(best, top) : best;
    }, z < QUAY ? WATER - 8 : GROUND);
  const pier = (surface: string, x: number, top: number, z: number, width: number, turn = 0) => {
    const foot = floorAt(x, z, top);
    const base = matrixAt({ x, y: foot, z, turn });
    const height = top - foot;
    build(surface, part(surface, 0, height / 2, 0, width, height, width)(base), part(surface, 0, 0.23, 0, width + 0.9, 0.54, width + 0.9)(base));
    // Water drips from the deck over a pier and runs down one or two of its sides, longest below a corner.
    const drip = random(Math.round(x * 71 + z * 193));
    if (surface === "boards") for (let side = 0; side < 4; side++) {
      const a = turn + (side * Math.PI) / 2, wide = 0.5 + drip() * 0.6, long = Math.min((top - foot) * 0.6, 3 + drip() * 6), s = (drip() < 0.5 ? -1 : 1) * (width / 2 - wide / 2 - 0.05);
      if (drip() < 0.6) mark(RUNOFF, x + Math.sin(a) * width / 2 + Math.cos(a) * s, top - long / 2, z + Math.cos(a) * width / 2 - Math.sin(a) * s, wide, long, a);
    }
    return foot;
  };
  /** What holds a floor up: rows of piers with a girder across each, and shallow brick vaults from girder to girder. */
  const carry = ({ center, half }: Box, under = center.y - half.y) => {
    const count = Math.max(2, Math.ceil((half.z * 2 - 5) / 13) + 1);
    const rows = Array.from({ length: count }, (_, i) => center.z + (half.z - 2.5) * ((i / (count - 1)) * 2 - 1));
    const [left, right] = [center.x - half.x + 0.4, center.x + half.x - 0.4];
    rows.forEach((z, idx) => {
      lineUp("girder-bay", new Vector3(left, under, z), new Vector3(right, under, z));
      if (half.x > 5) hold(new Vector3(left + 3.8, under - 1.02, z), new Vector3(right - 3.8, under - 1.02, z));
      const endRow = idx === 0 || idx === rows.length - 1;
      for (const s of half.x > 5 ? [-1, 1] : [0]) {
        const px = center.x + s * (half.x - 2.6);
        if (!clearOfTrack(px, z, 3)) continue;
        const foot = pier("boards", px, under, z, 1.8);
        // Light the space under tall decks at street level so Pim sees piers and paving at each end and along the way.
        const mount = foot <= STREET + 2 && under - foot > 12 && (endRow || idx % 2 === 0) && (s === 0 || s === (idx % 2 ? 1 : -1) || endRow);
        if (mount) {
          const inward = s === 0 ? 1 : -s;
          const ly = foot + 4.35;
          trim("steel", boxAt(px + inward * 1.15, ly + 0.16, z, 0.72, 0.08, 0.08), boxAt(px + inward * 1.48, ly, z, 0.44, 0.12, 0.44));
          trim("lamp", boxAt(px + inward * 1.48, ly - 0.1, z, 0.28, 0.1, 0.28));
          light(px + inward * 1.55, ly - 0.25, z, 18, AMBER, 1.2);
          pool(px + inward * 2.2, foot + 1.4, z, 7.5, AMBER, 0.75);
        }
      }
    });
    const ends = [center.z - half.z + 0.1, ...rows, center.z + half.z - 0.1];
    const bays = Math.max(1, Math.round((right - left) / 4));
    const wide = (right - left) / bays;
    for (let i = 1; i < ends.length; i++)
      for (let b = 0; b < bays; b++)
        place("vault-bay", matrixAt({ x: left + (b + 0.5) * wide, y: under, z: (ends[i - 1] + ends[i]) / 2 }).scale(new Vector3(wide / 4, 1, Math.max(0.2, ends[i] - ends[i - 1] - 0.14))));
    // A work lamp hangs in every other space.
    for (let i = 1; i < count; i += 2) {
      const z = (rows[i - 1] + rows[i]) / 2;
      trim("steel", boxAt(center.x, under - 0.1, z, 0.04, 1.4, 0.04), boxAt(center.x, under - 1.5, z, 0.7, 0.08, 0.7));
      trim("lamp", boxAt(center.x, under - 1.58, z, 0.4, 0.08, 0.4));
      light(center.x, under - 1.9, z, 22, AMBER, 1.6);
    }
    for (const x of half.x > 5 ? [left + 0.5, right - 0.5] : []) lineUp("tray-bay", new Vector3(x, under - 1.5, ends[0]), new Vector3(x, under - 1.5, ends[ends.length - 1]));
  };
  /** A steam main over the line from `a` to `b`. It comes up from the streets at one end and goes back down at the other.
   * The way down is held to a pier under the end, or to one beside it that `wall` turns to. */
  const main = (name: string, a: Vector3, b: Vector3, wall?: number) => {
    lineUp(name, a, b);
    const along = b.clone().sub(a).normalize();
    const turn = Math.atan2(-along.z, along.x);
    for (const [end, way, facing] of [[a, -1, turn + Math.PI], [b, 1, turn]] as const) {
      put("truss-main-end", { x: end.x, y: end.y, z: end.z, turn: facing });
      const { x, z } = end.clone().addScaledVector(along, way * 2.1);
      const foot = floorAt(x, z, end.y);
      for (let y = end.y - 4; y > foot - 4; y -= 4) put("main-drop", { x, y, z, turn: wall ?? facing });
      put("main-frame", { x, y: foot + 0.4, z });
      build("concrete_dark", boxAt(x, foot + 0.4, z, 2, 0.6, 2));
    }
  };
  return { lamps, pools, vents, crowds, gather, known, meet, rounds, stroll, treads, tread, light, pool, solid, spots, place, put, built, trim, build, marks, mark, holds, nextBeam, hold, lineUp, blocks, floorAt, pier, carry, main };
}
export type Tools = ReturnType<typeof createTools>;

/** A post of the railing on the terraces. Its `place` is at the foot, and turns the rail along z. Some were bent and stand a little out of true,
 * some have a splint where they broke, and a few are new and stand on a pad of fresh concrete. */
function mendedPost(place: Matrix4, between: boolean) {
  const { elements: e } = place;
  const kind = between ? noise(e[12] * 3.3 + 11, e[14] * 3.3 + 5) : 0;
  const bent = kind > 0.62 && kind < 0.72, splint = kind > 0.3 && kind < 0.37, fresh = kind > 0.78;
  const lean = place.clone().multiply(new Matrix4().makeRotationX(bent ? (kind < 0.67 ? 0.045 : -0.045) : 0));
  const add = (surface: string, x: number, bottom: number, wide: number, high: number, deep = wide, at = place) => dressing.push(part(surface, x, bottom + high / 2, 0, wide, high, deep)(at));
  add(fresh ? "zinc" : "lead", 0, 0, 0.085, 1.12, 0.085, lean);
  if (fresh) add("concrete", 0, 0, 0.3, 0.05, 0.34);
  add(fresh ? "zinc" : "lead", 0, fresh ? 0.05 : 0, 0.21, fresh ? 0.03 : 0.08);
  if (splint) {
    add("wood", -0.068, 0.12, 0.05, 0.74, 0.09);
    for (const y of [0.2, 0.46, 0.72]) add("iron", -0.025, y, 0.155, 0.035, 0.11);
  }
}

function layOut() {
  const roll = random(5);
  /** Chance for wear and tear, apart from the one that lays out the city. */
  const wear = random(77);
  const tools = createTools();
  const { vents, gather, stroll, light, pool, place, put, trim, build, mark, holds, nextBeam, hold, lineUp, blocks, floorAt, pier, carry, main } = tools;
  const of = (...surfaces: string[]) => route.filter((b) => surfaces.includes(b.surface));
  trim("terrace", ...of("terrace"));
  // Low walls of brick under pale coping stones.
  for (const { center, half } of of("wall")) {
    const top = center.y + half.y;
    trim("brick_red", boxAt(center.x, top - 0.1, center.z, half.x * 2 - 0.04, half.y * 2 - 0.1, half.z * 2 - 0.05));
    const stones = Math.round(half.x * 2);
    // Most of the stones are whole. Some have lost a corner or cracked across, and one was cast anew in concrete.
    for (let i = 0; i < stones; i++) {
      const roll = noise(center.z * 3.1 + i * 5.3, i * 2.9 + center.x), kind = i % 9 === 4 ? "-cast" : ["", "-chipped", "", "-cracked", "-worn"][(i * 3 + Math.floor(roll * 3)) % 5];
      put(`terrace-coping${kind}`, { x: center.x - half.x + i + .5, y: top, z: center.z + (roll - .5) * .024, turn: roll < .5 ? 0 : Math.PI });
    }
    trim("concrete_dark", boxAt(center.x, top - half.y * 2 + .105, center.z, half.x * 2, .105, half.z * 2));
    // Water finds the joints between the stones, runs down from there and feeds moss at the foot.
    for (const s of [-1, 1]) for (let i = 1 + Math.floor(wear() * 3); i < stones; i += 2 + Math.floor(wear() * 4)) {
      const x = center.x + (i / stones - 0.5) * half.x * 2;
      const [z, turn] = [center.z + s * (half.z - 0.025), s < 0 ? Math.PI : 0];
      const down = (half.y * 2 - 0.1) * (0.45 + 0.5 * wear());
      mark(RUNOFF, x, top - 0.06 - down / 2, z, 0.18 + wear() * 0.3, down, turn);
      const high = 0.1 + wear() * 0.16;
      if (wear() < 0.7) mark(MOSS, x + wear() * 0.3 - 0.15, top - half.y * 2 + high / 2, z + s * .025, 0.3 + wear() * 0.8, high, turn);
    }
  }
  // Glazed troughs with a rim to sit on.
  for (const { center, half } of of("planter")) {
    const [x, y, z, wide, deep] = [center.x, center.y + half.y, center.z, half.x * 2, half.z * 2];
    trim("glaze", boxAt(x, y - 0.08, z, wide - 0.04, 0.72, deep - 0.04));
    trim("concrete_dark", boxAt(x, y - .68, z, wide, .12, deep));
    put("planter-rim", { x, y, z });
    trim("soil", boxAt(x, y - .065, z, wide - .36, .05, deep - .36));
    for (const s of [-1, 1]) {
      const edge = x + s * (half.x - .02);
      const length = (deep - .36) / 6;
      for (const i of [-2.5, -.5, 1.5]) mark(MOSS, edge, y - .61, z + i * length, .94, .22, s * Math.PI / 2);
      mark(RUNOFF, edge, y - .39, z + s * length, .52, .63, s * Math.PI / 2);
      mark(MOSS, x, y - .61, z + s * (half.z - .02), 1.2, .21, s < 0 ? Math.PI : 0);
    }
  }
  // Rain runs off the terraces into iron channels, and out over a zinc edge through short spouts.
  for (const { center, half } of of("terrace")) {
    const [x, y, z] = [center.x, center.y + half.y - 0.01, center.z];
    for (const s of [-1, 1]) {
      trim("zinc", boxAt(x + s * (half.x + 0.02), y, z, 0.06, 0.32, half.z * 2 + 0.1), boxAt(x + s * (half.x + 0.05), y - 0.32, z, 0.1, 0.03, half.z * 2 + 0.1));
      if (half.y > 1.2) trim("zinc", boxAt(x, y, z + s * (half.z + 0.02), half.x * 2, 0.32, 0.06), boxAt(x, y - 0.32, z + s * (half.z + 0.05), half.x * 2, 0.03, 0.1));
      if (half.x < 6) continue;
      // Ochre setts edge the walk. A stone kerb separates each gutter from the paving.
      const run = half.z * 2;
      trim("brick_ochre", boxAt(s * 2.84, y + .015, z, .56, .02, run));
      for (const side of [-1, 1]) {
        trim("limestone", boxAt(s * 2.84 + side * .30, y + .016, z, .04, .02, run));
        trim("concrete_dark", boxAt(x + s * (half.x - 3) + side * .18, y + .017, z, .1, .02, run));
      }
      if (s > 0) for (let dz = 6 - half.z; dz < half.z; dz += 6) trim("grating", boxAt(x, y + .013, z + dz, half.x * 2, .018, .029));
      trim("grating", boxAt(x + s * (half.x - 3), y + .018, z, .26, .03, run - .1));
      for (let along = 4 - half.z; along < half.z; along += 8) {
        mark(GRATE, x + s * (half.x - 3), y + .018, z + along, 0.4, 0.4, 0, true);
        trim("zinc", boxAt(x + s * (half.x + 0.12), y - 0.1, z + along, 0.26, 0.09, 0.18));
        if (half.y > 1.2) mark(RUNOFF, x + s * half.x, y - 1.5, z + along, 1.6, 2.3, (s * Math.PI) / 2);
      }
    }
  }
  // Leave the ends of the run open for the jumps. The east edge steps out around the fan.
  const guard = (x: number, y: number, z: number, dx: number, dz: number) => {
    const spans = Math.ceil(Math.hypot(dx, dz) / 2.2);
    tools.solid.push(boxAt(x + dx / 2, y + 1.13, z + dz / 2, Math.abs(dx) || 0.08, 1.13, Math.abs(dz) || 0.08, "lead"));
    for (const up of [0.57, 1.1]) dressing.push(boxAt(x + dx / 2, y + up, z + dz / 2, Math.abs(dx) || 0.065, 0.065, Math.abs(dz) || 0.065, "lead"));
    for (let i = 0; i <= spans; i++) {
      const px = x + dx * i / spans, pz = z + dz * i / spans;
      mendedPost(matrixAt({ x: px, y, z: pz, turn: dx ? Math.PI / 2 : 0 }), i > 0 && i < spans);
      // Where a rail broke, a sleeve holds the two ends together.
      if (i < spans && noise(px * 7.7 + 3, pz * 7.7) > 0.74) for (const k of [-1, 1]) {
        const along = matrixAt({ x: x + dx * (i + 0.5) / spans, y: y + 1.0675, z: z + dz * (i + 0.5) / spans, turn: dx ? Math.PI / 2 : 0 });
        if (k > 0) dressing.push(part("zinc", 0, 0, 0, 0.088, 0.088, 0.34)(along));
        dressing.push(part("iron", 0, 0, k * 0.11, 0.115, 0.105, 0.035)(along));
      }
    }
  };
  guard(-8.8, 40, -25.8, 0, 59.6);
  guard(8.8, 40, 4.8, 0, 29);
  guard(8.8, 40, -25.8, 0, 5);
  guard(13.3, 40, -20.8, 0, 25.6);
  for (const z of [-20.8, 4.8]) guard(8.8, 40, z, 4.5, 0);
  guard(-8.8, 40, 33.8, 17.6, 0);
  for (const x of [-9.3, 7.3]) {
    guard(x, 39, -49, 0, 17.8);
    guard(x, 41, -58.8, 0, 9.6);
  }
  // The home terrace has a hut over the stair from the workshops, and a deck to sit on.
  build("plaster", boxAt(-5.6, 43, 30.4, 5.4, 3, 4.4));
  build("zinc", boxAt(-5.6, 43.16, 30.3, 6, 0.16, 5.2));
  put("door-bay/plaster", { x: -4.4, y: 40, z: 27.95, turn: Math.PI });
  mark(CITRUS, -7.2, 41.6, 28.2, 0.95, 0.95, Math.PI);
  light(-4.4, 42.6, 27, 9, AMBER, 0.6);
  for (let i = 0; i < 26; i++) trim("wood", boxAt(6.2, 40.05, 9.2 + i * 0.6, 4.4, 0.06, 0.575));
  for (const [z, turn] of [[11, 0], [17, 0.1], [23, -0.05]]) put("bench", { x: 8.1, y: 40.05, z, turn: turn - Math.PI / 2 });
  put("bench", { x: -6.35, y: 40, z: 4, turn: Math.PI / 2 });
  put("bench", { x: -6.9, y: 39, z: -38, turn: Math.PI / 2 });
  put("bench", { x: -7.9, y: 39, z: -46.8, turn: Math.PI / 2 });
  // The step up to the last terrace: warm render, a pale lip, and what is left of a mural.
  for (const { center, half } of of("terrace").filter((b) => b.half.y === 1)) {
    const [x, y, z] = [center.x, center.y + half.y, center.z + half.z];
    trim("lime", boxAt(x, y - 0.12, z, half.x * 2 - 0.02, 1.88, 0.05));
    trim("limestone", boxAt(x, y + 0.01, z, half.x * 2, 0.12, 0.16));
    trim("concrete_dark", boxAt(x, y - 1.85, z + 0.02, half.x * 2 - 0.02, 0.15, 0.06));
    mark(ESTUARY, x - 3.4, y - 0.98, z + 0.025, 2.7, 1.6);
    mark(PATCH, x + 3.6, y - 1.1, z + 0.025, 0.9, 0.7);
    mark(RUNOFF, x + 6, y - 0.8, z + 0.025, 1.3, 1.3);
  }
  for (const { center, half } of of("pitch")) {
    const top = center.y + half.y;
    trim("pitch", boxAt(center.x, top, center.z, half.x * 2 - 0.5, 0.3, half.z * 2 - 0.5));
    trim("wall", boxAt(center.x, top - 0.02, center.z, half.x * 2, half.y * 2 - 0.02, half.z * 2));
    // A rubber track runs around the grass.
    for (const s of [-1, 1]) trim("rubber", boxAt(center.x + s * (half.x - 0.68), top + 0.01, center.z, 0.85, 0.02, half.z * 2 - 0.5), boxAt(center.x, top + 0.01, center.z + s * (half.z - 0.68), half.x * 2 - 2.21, 0.02, 0.85));
  }
  trim("street", ...of("street"));
  trim("slab", ...of("bridge"));
  for (const { center, half } of of("fence")) {
    const [x, top, z] = [center.x, center.y + half.y, center.z];
    const long = half.z > half.x;
    trim("net", boxAt(x, top - 0.01, z, long ? 0.02 : half.x * 2, half.y * 2, long ? half.z * 2 : 0.02));
    for (const down of [0, 1.95, 3.6]) trim("steel", boxAt(x, top - down, z, long ? 0.07 : half.x * 2, 0.07, long ? half.z * 2 : 0.07));
    const posts = Math.round(Math.max(half.x, half.z) / 1.5);
    for (let i = 0; i <= posts; i++) {
      const at = (i / posts) * 2 - 1;
      trim("steel", boxAt(x + (long ? 0 : at * half.x), top + 0.08, z + (long ? at * half.z : 0), 0.11, half.y * 2 + 0.3, 0.11));
    }
  }
  of("tower").forEach((tower, i) => trim(facadeOf(WALLS[(i + (i >> 2)) % 4]), tower));
  // Flagstones along the lane, with covers and drains.
  if (ordinary) trim("flags", boxAt(-5, STREET + 0.02, -240, 8.6, 0.04, 176));
  for (let z = -156; ordinary && z > -380; z -= 9) {
    mark(COVER, -5 + 5 * (wear() - 0.5), STREET + 0.02, z, 0.8, 0.8, 0, true);
    mark(GRATE, -0.9, STREET + 0.02, z + 3, 0.55, 0.55, 0, true);
  }

  // ---------------------------------------------------------------- the lower city
  const around = ([x0, x1, z0, z1]: number[], [a, b, c, d]: number[]) =>
    [[x0, x1, Math.max(z0, d), z1], [x0, x1, z0, Math.min(z1, c)], [x0, Math.min(x1, a), Math.max(z0, c), Math.min(z1, d)], [Math.max(x0, b), x1, Math.max(z0, c), Math.min(z1, d)]].filter(([a, b, c, d]) => a < b && c < d);
  const ground = PLACES.flatMap(({ dug }) => (dug ? [dug] : [])).reduce((parts, hole) => parts.flatMap((part) => around(part, hole)), [[-FOOT - 15, FOOT + 15, QUAY, 170]]);
  build("ground", ...ground.map(([x0, x1, z0, z1]) => boxAt((x0 + x1) / 2, GROUND, (z0 + z1) / 2, x1 - x0, 8, z1 - z0)));
  // At the end of the orchard line stands the fruit house, by the water.
  const fruitHouse = boxAt(-13, 1, -428, 20, 25, 26);
  if (!placeAt(-13, -428)) blocks.push(fruitHouse);
  /** Ground that is spoken for. A place takes houses away, and the rest of the city stays as it was. */
  const taken = [...blocks, ...oldStreet.filter((b) => b.surface === "tower"), ...of("street")];
  const free = (x: number, z: number, wide: number, deep: number) => taken.every((b) => Math.abs(b.center.x - x) > b.half.x + wide / 2 + 5 || Math.abs(b.center.z - z) > b.half.z + deep / 2 + 5);
  for (let i = 0; i < 2400; i++) {
    const x = (roll() - 0.5) * 2 * (FOOT - 12);
    const z = 120 - roll() * (105 - QUAY);
    // Large blocks first, then small ones in the gaps between them.
    const large = i < 700;
    const wide = large ? 12 + Math.floor(roll() * 5) * 3 : 9;
    const deep = large ? 12 + Math.floor(roll() * 6) * 3 : 9 + Math.floor(roll() * 3) * 3;
    if (Math.abs(x) + wide / 2 > FOOT - 4 || z - deep / 2 < QUAY + 8 || !clearOfTrack(x, z, 9 + Math.max(wide, deep) * 0.6) || !free(x, z, wide, deep)) continue;
    const house = boxAt(x, GROUND + FLOOR * (3 + Math.floor(roll() * (Math.abs(x) < 50 ? 4 : 8))) + 0.8, z, wide, 60, deep);
    taken.push(house);
    if (!placeAt(x, z, wide / 2, deep / 2) && fromBranch(x, z) > 5 + Math.max(wide, deep) * 0.6 && !PLACES.some(({ houses: [x0, x1, z0, z1] = [0, 0, 0, 0] }) => x > x0 && x < x1 && z > z0 && z < z1)) blocks.push(house);
  }

  // Where Pom can hold on is listed in the order of `beams` first, so an index means the same in both.
  for (const { a, b } of beams) hold(a, b);
  // ---------------------------------------------------------------- terraces
  // Workshops hang between the piers under the decks, on a floor of their own.
  const HALL = 9.6;
  for (const slab of of("terrace", "pitch")) if (slab.half.y > 1.2) carry(slab, slab.center.z < -40 && slab.surface === "terrace" ? undefined : slab.center.y - slab.half.y - HALL - 0.9);
  const workshop = (x0: number, x1: number, z0: number, z1: number, top: number, sides: ("left" | "right" | "front")[]) => {
    const [x, z, wide, deep] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    build("brick", boxAt(x, top, z, wide - 1, HALL, deep - 1));
    build("concrete", boxAt(x, top - HALL, z, wide + 0.4, 0.9, deep + 0.4));
    for (const side of sides) {
      const long = side === "front" ? wide : deep;
      const bays = Math.round(long / 7);
      const turn = { left: -Math.PI / 2, right: Math.PI / 2, front: Math.PI }[side];
      for (let i = 0; i < bays; i++) {
        const at = ((i + 0.5) / bays - 0.5) * long;
        const spot = side === "front" ? { x: x + at, z: z0 } : { x: side === "left" ? x0 : x1, z: z + at };
        place("hall-bay", matrixAt({ ...spot, y: top - HALL, turn }).scale(new Vector3(long / bays / 7, 1, 1)));
      }
    }
  };
  workshop(-8.4, 8.4, -25.5, 33.5, 37, ["left", "right", "front"]);
  workshop(8.4, 13, -20.5, 4.5, 37, ["right", "front"]);
  workshop(-12.4, 12.4, -101.5, -66.5, 35, ["left", "right", "front"]);
  for (const box of of("planter")) {
    const { x, z } = box.center;
    const y = box.center.y + box.half.y;
    const scale = y > 41 || z > 10 ? .85 : .8 + .2 * roll();
    put("tree", { x, y, z: z + .8, turn: z, scale });
    for (const at of [-1.55, 1.65]) put("bush", { x, y: y - .06, z: z + at, turn: z + at, scale: .67 });
  }
  for (const [x, y, z] of [[5.8, 40, 7], [-5, 40, -13], [11, 40, -12], [-6.8, 39, -44], [5.5, 41, -56]]) gather(x, y, z);
  stroll(new Vector3(3.6, 40, 16), new Vector3(3.6, 40, -6.5));
  stroll(new Vector3(-4.6, 39, -46), new Vector3(4.9, 39, -34));
  put("terrace-lunch", { x: -4.94, y: 40, z: 11.6 });
  for (const s of [-1, 1]) put("roof-chair", { x: -4.94 + s * .29, y: 40, z: 11.6 - s * .85, turn: s > 0 ? -.14 : Math.PI + .22 });
  put("sail-repair", { x: 7.28, y: 40, z: -4.2, turn: -Math.PI / 2 });
  for (const [x, y, z] of [[-7.1, 40, -22], [-7.4, 41, -56.3]]) {
    put("orchards-bin", { x, y, z, turn: -.08 });
    put("orchards-bin", { x: x + 1.47, y, z: z - .24, turn: .26 });
  }
  put("touchline", { x: 0, y: 38, z: -84 });
  put("bench", { x: 12.43, y: 38.01, z: -75.8, turn: -Math.PI / 2 });
  put("chess-shade", { x: 5.61, y: 40.05, z: 20 });
  put("cycle", { x: -6.19, y: 40, z: -16, turn: Math.PI / 2 });
  put("yard-cart", { x: -6.64, y: 40, z: 23.7, turn: .18 });
  // A row of cells along the rail feeds the light over the stair.
  for (let i = 0; i < 4; i++) {
    const z = 19.6 + i * 1.83;
    trim("zinc", boxAt(-8.04, 41.2, z, 1.03, .086, 1.79));
    trim("cells", boxAt(-8.04, 41.212, z, .96, .025, 1.72));
    trim("steel", boxAt(-8.04, 41.12, z, 1.49, .09, .06));
  }
  tools.solid.push(boxAt(-8.04, 41.24, 22.35, 1.03, 1.24, 7.3, "steel"));
  trim("cable", boxAt(-8.37, 41.04, 23.51, .046, .046, 9.41));
  // Chalk hopscotch beside the washing.
  for (let i = 0; i < 7; i++) {
    const z = -41.2 - i * .56;
    const wide = i === 2 || i === 5 ? 1.1 : .55;
    trim("cream", boxAt(4.4, 39.007, z + .28, wide, .012, .024));
    for (const s of [-1, 1]) trim("cream", boxAt(4.4 + s * wide / 2, 39.007, z, .024, .012, .56));
    if (wide > 1) trim("cream", boxAt(4.4, 39.007, z, .024, .012, .56), boxAt(4.4, 39.007, z - .28, wide, .012, .024));
  }
  trim("cream", boxAt(4.4, 39.007, -44.84, .55, .012, .024));
  put("goal", { x: 11.4, y: 38, z: -84, turn: Math.PI / 2 });
  put("goal", { x: -11.4, y: 38, z: -84, turn: -Math.PI / 2 });
  for (const [x, y, z, turn] of [[0, 45.2, -17.5, 0.12], [1, 44.6, -40, -0.2]]) {
    put("washing", { x, y, z, turn, scale: 1.45 });
    // The posts stand where the line ends.
    for (const s of [-1, 1]) {
      const [px, pz] = [x + s * 8.7 * Math.cos(turn), z - s * 8.7 * Math.sin(turn)];
      const foot = floorAt(px, pz, y);
      build("steel", boxAt(px, y + 0.1, pz, 0.12, y + 0.1 - foot, 0.12));
    }
  }
  put("solar-fan", { x: 12, y: 40, z: -16, turn: 0.35, scale: 0.72 });
  // More of the upper city, each deck with a garden and a fan.
  for (const [x, top, z, wide, deep, fan] of [[-40, 33, -34, 24, 30, 1.1], [52, 27, -26, 24, 26, 1], [-40, 27, -118, 22, 34, 1.05], [40, 25, -128, 20, 26, 0.95], [-58, 24, -200, 24, 40, 1.2], [58, 31, 40, 26, 34, 1.1], [-58, 38, 60, 0, 0, 0]]) {
    if (!wide) continue;
    const slab = boxAt(x, top, z, wide, 2.6, deep);
    build("terrace", slab);
    for (const s of [-1, 1]) {
      trim("limestone", boxAt(x + s * (wide / 2 - 0.2), top + 1.15, z, 0.52, 0.12, deep + 0.12), boxAt(x, top + 1.15, z + s * (deep / 2 - 0.2), wide - 0.92, 0.12, 0.52));
      build("ashlar", boxAt(x + s * (wide / 2 - 0.2), top + 1.05, z, 0.4, 1.05, deep), boxAt(x, top + 1.05, z + s * (deep / 2 - 0.2), wide, 1.05, 0.4));
      for (let along = 2 - deep / 2; along < deep / 2; along += 3 + wear() * 5) mark(RUNOFF, x + (s * wide) / 2, top - 0.6, z + along, 1.6 + wear(), 2.6, (s * Math.PI) / 2);
      for (let along = 2 - wide / 2; along < wide / 2; along += 3 + wear() * 5) mark(RUNOFF, x + along, top - 0.6, z + (s * deep) / 2, 1.6 + wear(), 2.6, s < 0 ? Math.PI : 0);
    }
    carry(slab);
    put("solar-fan", { x: x * 1.04, y: top, z: z + deep * 0.22, turn: Math.atan2(-x, 120) * 0.6, scale: fan });
    // Trees that grow close together share one bed. Keep the trunks exactly where they stand.
    const beds: Box2[] = [];
    for (let i = 0; i < 9; i++) {
      const tx = x + (roll() - .5) * (wide - 5), tz = z + (roll() - .5) * (deep - 5);
      put("tree", { x: tx, y: top, z: tz, turn: roll() * 6, scale: .8 + roll() * .5 });
      const bed = new Box2().expandByPoint(new Vector2(tx, tz)).expandByScalar(1.16);
      for (let j = beds.length - 1; j >= 0; j--) {
        if (!bed.intersectsBox(beds[j])) continue;
        bed.union(beds.splice(j, 1)[0]);
        j = beds.length;
      }
      beds.push(bed);
    }
    for (const { min: { x: left, y: back }, max: { x: right, y: front } } of beds) {
      const cx = (left + right) / 2, cz = (back + front) / 2;
      trim("soil", boxAt(cx, top + .19, cz, right - left, .2, front - back));
      for (const side of [left, right]) trim("limestone", boxAt(side, top + .25, cz, .19, .26, front - back + .19));
      for (const end of [back, front]) trim("limestone", boxAt(cx, top + .25, end, right - left - .19, .26, .19));
      trim("steel", boxAt(left + .24, top + .226, cz, .042, .04, front - back));
    }
    for (let i = 0; i < deep / 2 - 1; i++) for (const s of [-1, 1]) put("bush", { x: x + s * (wide / 2 - 0.3), y: top + 1, z: z - deep / 2 + 1.5 + i * 2, turn: (s * Math.PI) / 2, scale: 0.9 + roll() * 0.4 });
  }

  layOutHills(tools, landAt);

  // ---------------------------------------------------------------- beams and rails
  beams.forEach(({ a, b, bridge }) => {
    lineUp("beam-bay", a, b);
    const low = a.y < 25;
    for (const end of [a, b]) pier(low ? "steel" : "concrete", end.x, end.y + (low ? 1.7 : 1.9), end.z, low ? 0.9 : 1.7);
    if (bridge) {
      // A footbridge from house to house.
      const along = b.clone().sub(a);
      const length = along.length();
      const turn = Math.atan2(-along.z, along.x);
      const posts = Math.round(length / 2);
      const flat = (side: number, up: number, wide: number, thick: number) => {
        const middle = a.clone().add(b).multiplyScalar(0.5);
        const box = boxAt(middle.x - (side * along.z) / length, a.y + up, middle.z + (side * along.x) / length, length + 4, thick, wide);
        return { ...box, turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn) };
      };
      for (const side of [-1.2, 1.2]) {
        for (const up of [2.6, 3.15]) build("steel", flat(side, up, 0.06, 0.06));
        trim("steel", flat(side, 1.84, 0.11, 0.32), flat(side, 1.54, 0.24, 0.05));
        for (let i = 0; i <= posts; i++) {
          const at = a.clone().addScaledVector(along, i / posts);
          const x = at.x - side * along.z / length, z = at.z + side * along.x / length;
          build("steel", boxAt(x, a.y + 3.15, z, 0.06, 1.15, 0.06));
          trim("steel", boxAt(x, a.y + 2.1, z, 0.18, 0.05, 0.18));
        }
      }
      for (const k of [0.3, 0.72]) gather(a.x + along.x * k, a.y + 2.05, a.z + along.z * k, 0.35);
      return;
    }
    main("truss-main", a, b);
    if (low) for (const k of [0.25, 0.75]) light(MathUtils.lerp(a.x, b.x, k), a.y - 0.6, MathUtils.lerp(a.z, b.z, k), 15, AMBER, 0.4);
  });
  // Under the decks run mains of their own, slung from the girders beside a row of piers.
  for (const [x, y, z0, z1, wall] of [[8.85, 19.85, -97.4, -70.6, Math.PI], [-4.85, 21.85, -21.4, 29.4, 0], [34.15, 17.75, -136.4, -119.6, 0]]) {
    const [a, b] = [new Vector3(x, y, z0), new Vector3(x, y, z1)];
    main("hung-main", a, b, wall);
    hold(...[a, b].map((end) => end.clone().setY(y + 1.5)));
  }
  // Where a main comes down at the edge of a deck, a great pier holds a service bay. `side` is which side of the main the pier is on.
  for (const [mainX, mainZ, under, walk, side, facing] of [[8.85, -99.5, 24.5, 17.6, 1, 1], [-4.85, -23.5, 26.5, 19.4, -1, -1]]) {
    const wide = 3.54;
    const x = mainX + side * (0.62 + wide / 2);
    const z = mainZ + facing * 1.7;
    const foot = pier("boards", x, under, z - (facing * wide) / 2, wide);
    // Every pour of concrete left a joint.
    for (let y = walk - 2.4; y > foot + 2; y -= 4.8) trim("concrete_dark", boxAt(x, y, z - (facing * wide) / 2, wide + 0.05, 0.07, wide + 0.05));
    put("service-bay", { x, y: walk, z, turn: facing > 0 ? 0 : Math.PI });
    light(x + facing * 1.35, walk + 2.7, z + facing * 1.1, 15, AMBER, 1.9);
    light(x - facing * 0.8, walk - 0.9, z + facing * 0.9, 9, AMBER, 1);
    // One more lights the vaults from below.
    light(x - facing * 1.5, under - 2.6, z + facing * 2.4, 11, PALE, 0.9);
    mark(side > 0 ? SEVEN : THREE, x + facing * 1.1, walk - 2.7, z, 1.2, 1.1, facing > 0 ? 0 : Math.PI);
    mark(RUNOFF, x - facing * 0.9, walk - 1.8, z, 1.5, 3, facing > 0 ? 0 : Math.PI);
    mark(DANGER, x - facing * 0.62, walk + 1.25, z, 0.26, 0.24, facing > 0 ? 0 : Math.PI);
  }
  // Trusses take the power from the fans across to the next deck, from pier to pier.
  for (const [ax, az, y, bx, bz] of [[-30.6, -34, 27, -6.9, -33.5], [11, -18.5, 21.4, 42.6, -26], [-31.6, -103.5, 21.4, -10.4, -99.5], [10.4, -99.5, 19.4, 32.6, -117.5]]) {
    const [a, b] = [new Vector3(ax, y, az), new Vector3(bx, y, bz)];
    lineUp("beam-bay", a, b);
    lineUp("tray-bay", a.clone().setY(y + 1.8), b.clone().setY(y + 1.8));
    hold(a.clone().lerp(b, 0.05), a.clone().lerp(b, 0.95));
  }
  // The mains are looked after from walks on the piers.
  for (const [x, y, z] of [[-24, 24, -133.15], [24, 27, -127.15], [32.6, 13, -116.6], [-31.6, 15, -102.6]]) {
    put("pier-walk", { x, y, z });
    light(x + 0.75, y + 2.3, z + 0.8, 9, AMBER, 0.7);
    mark(DANGER, x - 0.72, y + 1.5, z, 0.3, 0.27);
  }
  mark(THREE, -24, 34.6, -133.15, 1.3, 1.2);
  mark(TWELVE, 24, 35.4, -127.15, 1.3, 1.2);
  // The orchard line.
  const { ride } = orchardLine;
  const cable = nextBeam();
  for (let along = 4; along < ride.length - 4; along += 3) holds.push({ point: ride.at(along, new Vector3()), beam: cable, along });
  PYLONS.forEach((head, i) => {
    const across = besideLine(i);
    const turn = Math.atan2(-across.z, across.x);
    const last = !i || i === PYLONS.length - 1;
    put(last ? "line-wheel" : "line-pylon", { x: head.x, y: head.y, z: head.z, turn });
    const foot = pier("girder", head.x, head.y + 0.3, head.z, last ? 0.7 : 0.55);
    for (let y = head.y - 3; y > foot + 1; y -= 6) trim("zinc", boxAt(head.x, y, head.z, 0.75, 0.12, 0.75));
    if (last) for (const [dx, dz] of [[3.4, 4], [3.8, 5.6], [-3.6, 4.6]]) put("fruit-crates", { x: head.x + dx, y: foot, z: head.z + dz, turn: dx * dz });
  });
  if (blocks.includes(fruitHouse)) gather(-18, 1, -436);
  /** The bed of the railway along a row of spots 6 m apart, and what holds it up. */
  const layRails = (track: RailBay[]) => {
    const arched = new Set<number>();
    const corbels = new Map<number, Box3>();
    const pierTurn = ({ at, next }: (typeof track)[number]) => Math.atan2(at.x - next.x, at.z - next.z);
    const laid = track.map(({ at }) => placeAt(at.x, at.z)?.laysRails?.(at));
    track.forEach(({ at, next, slot, turnout }, i) => {
      if (laid[i]) return;
      const m = reach(at, next, 6);
      if (!turnout) place("rail-bay", m);
      place("rail-walk", m);
      if (placeAt(at.x, at.z)?.carries?.(at)) return;
      if (slot % 15 === 4) place("rail-signal", m);
      if (slot % 5) return;
      const turn = pierTurn(track[i]);
      const top = matrixAt({ ...at, turn });
      tools.solid.push(part("concrete", 0, -2.2, 0, 3.6, 0.9, 3.6)(top));
      // Where the branch has begun to leave, a crosshead reaches out under its girder.
      const gap = turnout ? apart(turnout.end, turnout.s) : 0;
      if (gap > 0.5) build("concrete", part("concrete", -(gap + 1.3) / 2, -2.2, 0, gap + 1.3, 0.8, 1.6)(top));
      // Soot and oily water drop from the line onto the cap first, and run over its edge.
      trim("rail_cap", part("rail_cap", 0, -2.375, 0, 3.6, 0.55, 3.6)(top), part("rail_cap", 0, -2.12, 0, 3.68, 0.14, 3.68)(top));
      const stain = (cell: number, x: number, y: number, z: number, wide: number, high: number, side = 0) => {
        const spot = new Vector3(x, y, z).applyMatrix4(top);
        mark(cell, spot.x, spot.y, spot.z, wide, high, turn + side);
      };
      const spill = random(Math.round(at.x * 43 + at.z * 97));
      for (let side = 0; side < 4; side++) {
        const a = turn + (side * Math.PI) / 2, long = 1.6 + spill() * 2.6;
        const offset = (spill() - .5) * 1.1, wide = 1.4 + spill() * .96;
        mark(SOOT, at.x + Math.sin(a) * 1.8 + Math.cos(a) * offset, at.y - 2.42, at.z + Math.cos(a) * 1.8 - Math.sin(a) * offset, wide, .46, a);
        mark(SOOT, at.x + Math.sin(a), at.y - 2.05 - long / 2, at.z + Math.cos(a), 1.08 + spill() * .56, long, a);
      }
      for (const side of [-1, 1]) {
        trim("steel", part("steel", side * 1.1, -2.06, 0, 0.68, 0.18, 0.68)(top));
        stain(RUST, side * 1.8, -2.42, 0, 0.8, 0.52, side * Math.PI / 2);
      }
      const foot = pier("boards", at.x, at.y - 2.5, at.z, 2, turn);
      put("rail-foot", { x: at.x, y: foot, z: at.z, turn });
      const weep = random(Math.round(at.x * 37 + at.z * 59));
      for (let y = foot + 3.2; y < at.y - 2.7; y += 3.2) {
        trim("concrete_dark", part("concrete_dark", 0, y - at.y - 0.0225, 0, 2.025, 0.045, 2.025)(top));
        // Lime weeps from a joint that was cast badly.
        if (weep() > 0.45) continue;
        const a = turn + Math.floor(weep() * 4) * Math.PI / 2, wide = 0.6 + weep() * 0.8, s = (weep() - 0.5) * (2 - wide), long = 0.6 + weep() * 0.9;
        mark(SALTS, at.x + Math.sin(a) * 1.005 + Math.cos(a) * s, y - long / 2, at.z + Math.cos(a) * 1.005 - Math.sin(a) * s, wide, long, a);
      }
      trim("steel", part("steel", -0.67, -2.435, 1.47, 0.21, 0.15, 0.99)(top));
      stain(RUNOFF, -0.67, -4.05, 1, 0.56, 2.8);
      if (slot % 3 === 0) stain([THREE, TWELVE, SEVEN][(slot / 5) % 3], 0, -5.4, 1, 1.2, 1.1);
      stain(RUST, 0.4, -4.1, 1, 0.5, 1.4);
      // High up and where it runs straight, the line is a viaduct.
      const span = track[i + 5];
      if (!span) return;
      const middle = at.clone().add(span.at).multiplyScalar(0.5);
      const strays = track[i + 2].at.clone().add(track[i + 3].at).multiplyScalar(0.5).sub(middle).setY(0).length();
      if (at.y - foot < 15 || strays > 1.3) return;
      for (let k = 0; k < 5; k++) arched.add(i + k);
      const arch = new Matrix4().lookAt(span.at, at, new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationY(Math.PI));
      place("viaduct-arch", arch.scale(new Vector3(1, 1, at.distanceTo(span.at) / 30)).setPosition(middle));
      // On a slope an arch leans past the shaft at one end. The corbel has to reach as far out as the ribs go into it.
      for (const [end, s] of [[i, 1], [i + 5, -1]]) {
        const local = matrixAt({ ...track[end].at, turn: pierTurn(track[end]) }).invert().multiply(arch);
        const seat = corbels.get(end) ?? new Box3();
        for (const x of [-1.6, 1.6]) for (const [y, z] of [[-10.6, 13.6], [-10.6, 14.5], [-11.2, 14.5]]) seat.expandByPoint(new Vector3(x, y, s * z).applyMatrix4(local));
        corbels.set(end, seat);
      }
    });
    // The arches stand on a corbel cast with the shaft: a ledge, and two steps that narrow into it.
    for (const [i, { min, max }] of corbels) {
      const top = matrixAt({ ...track[i].at, turn: pierTurn(track[i]) });
      const ledge = max.y - min.y + 0.2;
      const step = Math.max(0.6, (Math.max(max.z, -min.z) - 1) * 0.45);
      build("boards", ...[1, 0.64, 0.28].map((out, k) => {
        const [left, right, back, front] = [min.x, max.x, min.z, max.z].map((edge, n) => (n % 2 ? 1 : -1) * (1 + Math.max(0.15, (n % 2 ? edge : -edge) - 1) * out));
        const high = k ? step : ledge, over = k ? ledge + (k - 1) * step : 0;
        return part("boards", (left + right) / 2, max.y - over - high / 2, (back + front) / 2, right - left, high, front - back)(top);
      }));
    }

    // Pom can hold on under both sides of the line, from pier to pier. Under an arch the holds follow the rib.
    for (let i = (5 - track[0].slot % 5) % 5; i + 5 <= track.length; i += 5)
      if (!laid.slice(i, i + 5).some(Boolean)) for (const side of [-1, 1])
        hold(...Array.from({ length: 11 }, (_, k) => {
          const { at, next, turnout } = track[i + Math.min(4, Math.floor(k * 0.4 + 0.5))];
          const along = k * 2.4 + 3 - 6 * Math.min(4, Math.floor(k * 0.4 + 0.5));
          if (turnout && !arched.has(i)) {
            const s = turnout.s + SWITCHES[turnout.end].way * along;
            if (s >= 0 && s <= TURNOUT) return beside(turnout.end, Number(side < 0 && s < TURNOUTS[turnout.end].split), s, side * 1.1, -1.95);
          }
          const way = next.clone().sub(at).normalize();
          const point = at.clone().addScaledVector(way, along);
          point.y -= arched.has(i) ? 3.55 + 7.6 * ((k * 2.4 - 12) / 14.4) ** 2 : 1.95;
          return point.add(new Vector3(-way.z, 0, way.x).setLength(side * (arched.has(i) ? 1.25 : 1.1)));
        }));
  };
  layRails(track);
  branchBays.forEach(layRails);
  layTurnouts(tools);
  // Inside the hill the branch runs through rings of brick, 3 m long. Every fourth meets the next under a rib of stone, and every fifth has a lamp.
  for (const [mouth, end] of TUNNELS) {
    const count = Math.ceil((end - mouth) / 3);
    for (let i = 0; i < count; i++) {
      const [a, b] = [0, 1].map((k) => branch.at(mouth + ((end - mouth) * (i + k)) / count, new Vector3()));
      const ring = new Matrix4().lookAt(b, a, new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationY(Math.PI));
      const middle = a.clone().lerp(b, 0.5);
      // Air comes down where the hill is high, some 90 m apart. Between lamps there are niches, and here and there the brick had to be braced.
      const airy = i % 30 === 17 && groundAt(middle.x, middle.z) > middle.y + 13;
      const kind = airy ? "tunnel-shaft" : i % 12 === 5 ? "tunnel-niche" : i > 4 && i < count - 5 && [21, 22, 23].includes(i % 48) ? "tunnel-patched" : "tunnel-ring";
      if (airy) {
        put("tunnel-vent", { x: middle.x, y: groundAt(middle.x, middle.z), z: middle.z, turn: 0 });
        light(middle.x, middle.y + 9.4, middle.z, 15, PALE, 3);
      }
      const upright = ring.clone().setPosition(a);
      if (i === 0 && MOUTHS.some(({ at }) => at.distanceTo(a) < 2)) place("tunnel-end-back", upright);
      if (i === count - 1 && MOUTHS.some(({ at }) => at.distanceTo(b) < 2)) place("tunnel-end", ring.clone().setPosition(b));
      place(kind, ring.scale(new Vector3(1, 1, a.distanceTo(b) / 3)).setPosition(middle));
      // A beam crosses the mouth of the shaft, where Pom can hold on.
      if (airy) hold(...[-1.2, 1.2].map((x) => new Vector3(x, 7.68, 0).applyMatrix4(ring)));
      if (i % 4 === 0) place("tunnel-rib", upright);
      if (i % 5 !== 2) continue;
      place("tunnel-lamp", upright);
      const side = new Vector3(a.z - b.z, 0, b.x - a.x).setLength(2.8);
      light(a.x + side.x, a.y + 4.3, a.z + side.z, 19, AMBER, 1.5);
    }
  }
  // Under the crown a hoist runs along. Pom can hold on to its foot.
  for (const { along, way } of HOISTS) {
    const [near, far] = [3, 9].map((inside) => branch.at(along - way * inside, new Vector3()));
    place("tunnel-hoist", new Matrix4().lookAt(far, near, new Vector3(0, 1, 0)).scale(new Vector3(1, 1, near.distanceTo(far) / 6)).setPosition(near.clone().lerp(far, 0.5)));
    hold(...[near, far].map((end) => end.setY(end.y + 7.68)));
  }
  for (const { at, out } of MOUTHS) put("tunnel-mouth", { x: at.x, y: at.y, z: at.z, turn: Math.atan2(-out.x, -out.z) });

  // ---------------------------------------------------------------- the street
  for (const [i, { center, half }] of of("tower").entries()) {
    const side = Math.sign(center.x - 6);
    const face = center.x - side * half.x;
    const top = center.y + half.y;
    const turn = (-side * Math.PI) / 2;
    const floors = Math.floor((top - STREET) / FLOOR);
    // Every other house has a workshop at the bottom, as tall as three floors.
    const hall = i % 4 === 0 || i % 4 === 3;
    const wall = WALLS[(i + (i >> 2)) % 4];
    if (hall) for (const dz of [-7, 0, 7]) put(`hall-bay/${wall}`, { x: face - side * 0.45, y: STREET, z: center.z + dz, turn });
    const front = (name: string, floor: number, count: number, width: number) => {
      for (let b = 0; b < count; b++) place(`${name}/${wall}`, matrixAt({ x: face - side * 0.24, y: STREET + floor * FLOOR, z: center.z + ((b + 0.5) / count - 0.5) * 21, turn }).scale(new Vector3(21 / count / width, 1, 1)));
    };
    const { style, roof } = HOUSES[i];
    for (let floor = hall ? 3 : 0; floor < floors; floor++) {
      if (style === "works" && floor + 3 <= floors) {
        front("hall-bay", floor, 3, 7);
        floor += 2;
        continue;
      }
      if (floor && style === "loft") {
        front("loft-bay", floor, 4, 5.25);
        continue;
      }
      if (floor && style === "tall" && floor + 1 < floors) {
        front("tall-bay", floor++, 8, 2.625);
        continue;
      }
      for (let b = 0; b < 7; b++) {
        const z = center.z + (b - 3) * 3;
        const door = beams.some(({ a, b, bridge }) => bridge && Math.abs((side < 0 ? a : b).z - z) < 1 && Math.abs(a.y + 2.05 - STREET - floor * FLOOR) < 0.5);
        if (door) light(face - side * 1, STREET + floor * FLOOR + 2.6, z, 9, AMBER, 0.7);
        const kind = door ? "door-bay" : floor === 0 ? "shop-bay" : style === "oriel" && b % 4 === 1 && floor < floors - 1 ? "oriel-bay" : (b * 3 + floor * 5 + i) % 7 === 0 && floor < floors - 1 ? "balcony-bay" : "street-bay";
        put(`${kind}/${wall}`, { x: face - side * 0.24, y: STREET + floor * FLOOR, z, turn });
      }
    }
    // Rain runs down from the gutter at each end of the front.
    for (const s of [-1, 1]) trim("zinc", boxAt(face - side * 0.42, top - 0.4, center.z + s * 10.35, 0.15, top - 0.4 - STREET, 0.15));
    build("slab", boxAt(center.x, top + 0.02, center.z, half.x * 2 + 0.9, 0.5, half.z * 2 + 0.9));
    put(roof, { x: center.x, y: top, z: center.z });
    vents.push({ at: new Vector3(center.x + 3.2, top + (roof === "roof-gable" ? 7.1 : roof === "roof-saw" ? 5.3 : roof === "roof-works" ? 4.5 : 2.6), center.z - 6.2), size: 4.8, rise: 13 });
    // Some workshops lift their goods with a crane on the wall.
    if ([2, 3, 4, 7, 10, 15, 18].includes(i)) {
      const [x, y, z] = [face - side * 0.3, STREET + FLOOR * Math.min(8, floors - 2), center.z + 4.5];
      put("jib-crane", { x, y, z, turn: side < 0 ? 0 : Math.PI });
      hold(new Vector3(x - side * 2, y - 0.05, z), new Vector3(x - side * 7.2, y - 0.05, z));
    }
    if (hall) for (const dz of [-7, 0, 7]) light(face - side * 1.7, STREET + 3.6, center.z + dz, 13, AMBER, 1.1);
    else for (const dz of [-6, 6]) light(face - side * 1.6, STREET + 2.4, center.z + dz, 13, PALE, 0.7);
  }
  if (ordinary) {
    // The yard in front of the house that stands back: trees in glazed troughs under lamps, benches and people.
    const yard = { x: -23.5, z: -227 };
    trim("flags", boxAt(yard.x, STREET + 0.04, yard.z, 9.6, 0.08, 20));
    for (const dz of [-6.5, 0, 6.5]) {
      build("glaze", boxAt(yard.x + 0.6, STREET + 0.62, yard.z + dz, 2, 0.62, 2));
      build("limestone", boxAt(yard.x + 0.6, STREET + 0.7, yard.z + dz, 2.24, 0.08, 2.24));
      put("tree", { x: yard.x + 0.6, y: STREET + 0.66, z: yard.z + dz, turn: dz, scale: 1.25 });
      if (!dz) continue;
      put("bench", { x: yard.x + 2.6, y: STREET + 0.04, z: yard.z + dz, turn: Math.PI / 2 });
      put("street-lamp", { x: yard.x - 1.6, y: STREET, z: yard.z + dz / 2, turn: 0 });
      light(yard.x - 1.6, STREET + 4.8, yard.z + dz / 2, 14, PALE, 1);
      gather(yard.x - 0.8, STREET + 0.04, yard.z + dz * 0.55);
    }
    // A main runs the length of the street beside the stalls, and dives under it at both ends.
    for (let z = -166; z > -380; z -= 12) put("main-run", { x: -15.6, y: STREET, z });
    put("main-end", { x: -15.6, y: STREET, z: -160, turn: Math.PI });
    put("main-end", { x: -15.6, y: STREET, z: -376 });

    /** Chance of its own for who stands by the stalls, so that nothing before them moves anyone. */
    const chat = random(535621116);
    const stalls = ["stall-red", "stall-gold", "stall-purple"];
    for (const [i, box] of of("stall").entries()) {
      const { x, z } = box.center;
      // Every row faces open ground: the lane, the swing or the track.
      const way = x < -5 || (x > 3 && x < 20) ? 1 : -1;
      put(stalls[i % 3], { x, y: STREET, z, turn: (way * Math.PI) / 2 });
      light(x + way * 2.4, STREET + 2.3, z, 13, AMBER, 0.7);
      if (i % 2) continue;
      if (x < 3) gather(x + way * 4.5, STREET, z + chat() * 5);
    }
  }

  // ---------------------------------------------------------------- the station
  // A brick hall whose roof is level with the roofs of the trains.
  for (const { center, half } of of("stop")) {
    const top = center.y + half.y;
    const [wide, high, deep] = [half.x * 2, half.y * 2, half.z * 2];
    const face = center.x - half.x;
    if (high < 1.5) {
      trim("slab", boxAt(center.x, top, center.z, wide, 0.3, deep));
      trim("concrete", boxAt(center.x, top - 0.3, center.z, wide - 0.34, high - 0.3, deep - 0.3));
      // The landing is short and rests on the walls beside it.
      if (deep > 7.2) for (let z = center.z - half.z + 1.5; z < center.z + half.z; z += 7.2) pier("concrete", center.x, top - 1, z, 1);
      continue;
    }
    trim("slab", boxAt(center.x, top, center.z, wide + 0.6, 0.35, deep));
    trim("brick", boxAt(center.x, top - 0.35, center.z, wide - 0.3, high - 0.35, deep));
    // Whoever sweeps the two chimneys walks past the roof lights on the side of the trains.
    const roof = leadRoof(matrixAt({ x: center.x, y: top, z: center.z, turn: Math.PI / 2 }), deep, wide, 0);
    const [north, south] = [-347.2, -324.8].map((z) => new Vector3(9.4, top, z));
    roof.smoke.push(north, south);
    roof.walks.push([north, south].map(({ z }) => new Vector3(12.6, top, z)), ...[north, south].map((at) => [at.clone().setX(12.6), at.clone().setX(10.2)]));
    props.push({ name: "roof-sweep", place: matrixAt({ x: 9.95, y: top + 0.03, z: south.z, turn: Math.PI / 2 }) }, { name: "roof-leftovers", place: matrixAt({ x: 11.6, y: top + 0.03, z: -347.4, turn: Math.PI }) });
    mark(TRAIN, 14.36, -8.6, -332.2, 1.35, 1.12, Math.PI / 2);
    mark(CITRUS, 14.36, -8.7, -341, 0.95, 0.95, Math.PI / 2);
    for (const k of [-1, 0, 1]) mark(SALTS, face + 0.15, STREET + 0.75, center.z + (k + 0.5) * 8, 2.4, -1.3, -Math.PI / 2);
    for (const k of [-1, 0, 1]) place("hall-bay", matrixAt({ x: face - 0.3, y: STREET, z: center.z + (k * deep) / 3, turn: -Math.PI / 2 }).scale(new Vector3(deep / 21, 1, 1)));
    for (let k = 0; k < 8; k++) place("arch-bay", matrixAt({ x: face - 0.09, y: STREET + 10.2, z: center.z + ((k - 3.5) * deep) / 8, turn: -Math.PI / 2 }).scale(new Vector3(deep / 24, 1, 1)));
    for (const k of [-1, 0, 1]) light(face - 1.7, STREET + 3.6, center.z + (k * deep) / 3, 13, AMBER, 1.1);
  }
  const PLATFORM = STAIR.top;
  for (let z = -326; z > -348; z -= 5) {
    // Waiting rooms behind the platform, with a lamp over each door.
    trim("window", boxAt(14.4, PLATFORM + 2.2, z, 0.08, 1.4, 2.4));
    trim("steel", boxAt(14.42, PLATFORM + 2.3, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 0.82, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 2.2, z, 0.12, 1.4, 0.07));
    light(15.6, PLATFORM + 2.1, z - 2.5, 9, PALE, 0.8);
    trim("lamp", boxAt(14.6, PLATFORM + 2.2, z - 2.5, 0.3, 0.16, 0.3));
  }
  trim("tread", boxAt(17, PLATFORM + 0.012, -334, 0.6, 0.02, 29));
  trim("limestone", boxAt(16.62, PLATFORM + 0.012, -334, 0.1, 0.02, 29));
  for (const z of [-331, -336, -346.6]) put("bench", { x: 14.55, y: PLATFORM, z, turn: Math.PI / 2 });
  for (const z of [-327, -334, -343]) gather(16.2, PLATFORM, z, 0.35);
  // On its roof stand a row of roof lights and two chimneys, clear of the side where the trains pass.
  for (let z = -344; z < -326; z += 3) put("roof-light", { x: 10.4, y: -7.4, z });
  for (const z of [-347.2, -324.8]) {
    build("brick", boxAt(9.4, -5, z, 0.9, 2.4, 0.9));
    trim("lead", boxAt(9.4, -7.22, z, 1.14, 0.19, 1.14), boxAt(9.4, -4.86, z, 1.12, 0.16, 1.12));
    trim("steel", boxAt(9.4, -4.85, z, 0.65, 0.02, 0.65));
  }
  guard(11.05, PLATFORM, -323.5, 0, 4);
  guard(15.05, PLATFORM, -319.65, 2.1, 0);
  guard(14.65, PLATFORM, -348.35, 2.5, 0);
  // The stair stands on solid brick, with windows under the higher part.
  for (const { center, half, turn } of of("stair")) {
    const { x, wide, top, head, foot } = STAIR;
    const [rise, run] = [top - STREET, head - foot];
    // Three flights share the same straight collision ramp. Each landing straddles its third point.
    const steps = Math.round(rise / 3 / 0.19);
    const landing = 1.05, tread = (-run / 3 - landing) / steps;
    for (let flight = 0; flight <= 3; flight++) {
      const y = top - rise * flight / 3, z = head - run * flight / 3;
      trim("slab", boxAt(x, y + .014, z, wide, .1, landing));
      if (flight < 3) {
        trim("brick", boxAt(x, y - .092, z, wide - .1, y - .092 - STREET, landing));
        tools.solid.push(boxAt(x, y - .4, z, wide - .1, y - .4 - STREET, landing, "brick"));
      }
      if (flight === 1 || flight === 2) {
        const post = x + (flight === 1 ? -2.05 : 2.05);
        trim("steel", boxAt(post, y + 2.35, z, .1, 2.48, .1), boxAt(post, y + 2.81, z, .42, .09, .42));
        trim("lamp", boxAt(post, y + 2.72, z, .29, .39, .29));
        light(post, y + 2.53, z, 9, AMBER);
        pool(x, y + 1, z, 5, AMBER, .8);
      }
      if (flight === 3) break;
      for (let k = 0; k < steps; k++) {
        const height = y - rise * (k + .5) / (3 * steps);
        const at = z + landing / 2 + (k + .5) * tread;
        trim("slab", boxAt(x, height, at, wide, .1, tread));
        trim("nosing", boxAt(x, height + .005, at + tread / 2, wide, .045, .07));
        const worn = 1.35 + .19 * Math.sin(k * 4 + flight);
        trim("kerb", boxAt(x, height + .01, at + tread / 2, worn, .04, .08));
        trim("brick", boxAt(x, height - .1, at, wide - .1, height - STREET, tread));
        // Solid to just below the ramp, which is what the feet run on.
        tools.solid.push(boxAt(x, height - .4, at, wide - .1, height - STREET, tread, "brick"));
      }
    }
    for (const s of [-1, 1]) {
      const rail = (surface: string, up: number, thick: number) => build(surface, { center: center.clone().add(new Vector3(s * (half.x + 0.05), 0.5 + up, 0)), half: new Vector3(thick / 2, thick / 2, half.z), turn, surface: "stair" });
      rail("concrete", 0.05, 0.3);
      rail("steel", 1.15, 0.07);
      rail("steel", 0.65, 0.05);
      const posts = Math.round(Math.abs(run) / 2.6);
      for (let k = 0; k <= posts; k++) {
        const px = x + s * (half.x + 0.05), y = top - rise * k / posts, z = head - run * k / posts;
        build("steel", boxAt(px, y + 1.15, z, 0.07, 1.2, 0.07));
        trim("steel", boxAt(px, y + 0.29, z, 0.16, 0.32, 0.16));
        if (!k || k === posts) {
          const end = z + (k ? 0.19 : -0.19);
          trim("steel", boxAt(px, y + 1.15, end, 0.07, 0.07, 0.42), boxAt(px, y + 1.14, 2 * end - z, 0.07, 0.25, 0.07));
        }
      }
    }
    for (let k = 0; k < 4; k++) {
      const down = 1.7 + k * 3.1;
      for (let y = STREET + 0.3; y + 4 < top - (rise * (down + 1.5)) / Math.abs(run); y += 3.8) put("arch-bay", { x: x - wide / 2 - 0.19, y, z: head - Math.sign(run) * down, turn: -Math.PI / 2 });
    }
  }
  for (const { clears } of PLACES) if (clears) clearOut(tools, clears);
  for (const place of PLACES) place.layOut(tools);
  digOut(tools);
  layOutFloats(tools);
  // The houses come last, because they make room for everything that stands on them.
  foundations(tools);
  blocks.push(...mills);
  buildHouses(tools, blocks);
  layYards(tools, blocks);
  groundFloors(tools);
  spanStreets(tools);
  holdStacks(tools);
  movers.forEach(({ grips }, mover) => {
    const beam = nextBeam();
    for (const grip of grips) holds.push({ point: onMover(mover, grip, new Vector3()), beam, mover, grip });
  });
  return tools;
}

/** One bed under both lines where they part: long timbers under all four rails, a girder along each outer side, and beams across.
 * Where the two are far enough apart, each gets its own sleepers and an inner girder. */
function layTurnouts({ place, solid }: Tools) {
  SWITCHES.forEach((_, end) => {
    const { toe, frog, split } = TURNOUTS[end];
    const { way } = SWITCHES[end];
    /** From one spot to the other in the order the trains pass them. */
    const lay = (name: string, a: Vector3, b: Vector3, long = 1) => place(name, way > 0 ? reach(a, b, long) : reach(b, a, long));
    const across = (name: string, a: Vector3, b: Vector3) => place(name, reach(a, b));
    const girder = (branched: number, side: number, from: number) => {
      for (let s = from; s < TURNOUT; s += 6) lay("rail-truss", beside(end, branched, s, side * 1.1), beside(end, branched, Math.min(TURNOUT, s + 6), side * 1.1), 6);
    };
    girder(0, 1, 0);
    girder(1, -1, 0);
    girder(0, -1, split);
    girder(1, 1, split);
    for (let s = 0.3; s < TURNOUT; s += 0.65) {
      const gap = s < split ? Math.max(0, apart(end, s)) : 0;
      across("rail-timber", beside(end, 0, s, -gap - 1.25, -0.25), beside(end, 0, s, 1.25, -0.25));
      if (s >= split) across("rail-timber", beside(end, 1, s, -1.25, -0.25), beside(end, 1, s, 1.25, -0.25));
    }
    for (let s = 0; s < TURNOUT; s += 3) {
      const gap = s < split ? Math.max(0, apart(end, s)) : 0;
      for (const up of [-0.55, -1.72]) {
        across("rail-cross", beside(end, 0, s, -gap - 1.1, up), beside(end, 0, s, 1.1, up));
        if (s >= split) across("rail-cross", beside(end, 1, s, -1.1, up), beside(end, 1, s, 1.1, up));
      }
    }
    for (let s = 0; s < TURNOUT; s += 3) {
      const gap = s < split ? Math.max(0, apart(end, s + 1.5)) : 0;
      const slab = (branched: number, from: number, to: number) => {
        const [a, b] = [s, s + 3].map((d) => beside(end, branched, d, (from + to) / 2));
        solid.push(part("steel", 0, -1, 0, to - from, 1.7, 1)(way > 0 ? reach(a, b) : reach(b, a)));
      };
      slab(0, -gap - 1.25, 1.25);
      if (s >= split) slab(1, -1.25, 1.25);
    }
    const { running, check } = fixedRails(end);
    for (const [a, b] of [...running, ...check].flat()) lay("rail-length", a, b);
    lay("rail-frog", beside(end, 0, frog[0] - 0.7, -0.75), beside(end, 0, frog[0] + 0.7, -0.75));
    lay("rail-motor", beside(end, 0, toe + 0.15, 1.13), beside(end, 0, toe + 1.15, 1.13));
  });
}

/** Takes away everything laid out so far whose middle lies in a box, so that a place can build there itself. */
function clearOut({ solid, spots, built, marks, lamps, pools, holds }: Tools, box: Box3) {
  const keep = <T>(list: T[], at: (item: T) => Vector3) => list.splice(0, list.length, ...list.filter((item) => !box.containsPoint(at(item))));
  const middle = (matrix: Matrix4) => new Vector3().setFromMatrixPosition(matrix);
  keep(solid, ({ center }) => center);
  for (const boxes of built.values()) keep(boxes, ({ center }) => center);
  for (const places of spots.values()) keep(places, middle);
  keep(marks, ({ place }) => middle(place));
  for (const lights of [lamps, pools]) keep<Lamp | Pool>(lights, ({ at }) => at);
  keep(holds, ({ point }) => point);
}

const DUG = new Set(["hillside", "rock"]);
const PLANTS = /oak|wood|scrub|shrub|tree|bush|hill-(pine|cypress|blossom)/;
/** Takes away what the land and its woods leave in the way of a train, or of someone on its roof. */
function digOut({ solid, spots }: Tools) {
  const [spot, normal] = [new Vector3(), new Vector3()];
  const inTheWay = (box: Box) => branchBy(box.center.x, box.center.z).some(({ at }) =>
    Math.hypot(at.x - box.center.x, at.z - box.center.z) < box.half.x + box.half.z + 4 && [2.7, 5.2].some((up) => overlap(box, spot.copy(at).setY(at.y + up), 2.6, normal) > 0));
  const kept = solid.filter((box) => !DUG.has(box.surface) || !inTheWay(box));
  solid.splice(0, solid.length, ...kept);
  for (const [name, places] of spots) if (PLANTS.test(name)) spots.set(name, places.filter((place) => {
    // Trees reach further than bushes, and hang over what stands below them.
    const scale = place.getMaxScaleOnAxis();
    const reach = scale * (/wood/.test(name) ? 13 : /oak|pine|tree|blossom/.test(name) ? 6.5 : /scrub/.test(name) ? 4 : 2.5);
    const height = /pine|cypress/.test(name) ? 16 * scale : 2 * reach;
    const room = 2.5 + reach;
    spot.setFromMatrixPosition(place);
    return !branchBy(spot.x, spot.z).some(({ at }) => spot.y > at.y - height && spot.y < at.y + 8.5 && Math.hypot(at.x - spot.x, at.z - spot.z) < room);
  }));
}

export const city = layOut();
