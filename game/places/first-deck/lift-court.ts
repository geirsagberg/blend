// The Lift Court, where people and goods from the lower city come up: its paving, the winding house, the frames of the two lifts, and what lies about for the theater.
import { MathUtils, Matrix4, Quaternion, Vector2, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { ladders } from "../../world/ladders";
import { type Box, GROUND } from "../../world/level";
import { AMBER, RUST, boxAt, matrixAt } from "../../world/place";
import { type Shape, leaning, part, railing, solid } from "../../world/shapes";
import { DECK, type Kit, ROOMS, SPRING, at, bar, slab } from "./kit";
import { CAGE, LIFTS, SHAFT, WEIGHT } from "./lifts";

/** The court keeps clear of the railway, which curves past its inland corner. */
const COURT = [[-28, -6.5, 36, 72], [-6.5, 0, 36, 64]];
const PAVING = 0.12, UNDER = DECK - 3;
/** The ribs of the wide part, which run along it from arch to arch. */
const RIBS = 9, ribAt = (i: number) => COURT[0][0] + 0.3 + ((COURT[0][1] - COURT[0][0] - 0.6) * i) / (RIBS - 1);
/** The walks for people stand a step above the way for carts. */
const WALK = DECK + 0.14;
const LANDING = 0.9;

export const route: Box[] = COURT.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, DECK, PAVING, "court_way"));

type Spot = [x: number, z: number, radius?: number];
/** A walk: the line its curb follows, with rounded corners, and the corners along the edge of the deck that close it. */
type Walk = { curb: Spot[]; rest: Spot[] };
const WALKS: Walk[] = [
  // Goods stand on the walk to the east and north.
  { curb: [[0, 36.2], [-4.4, 36.2, 0.9], [-8.9, 40.3, 2.2], [-8.9, 69, 1.4], [-28, 69]], rest: [[-28, 72], [-6.5, 72], [-6.5, 64], [0, 64]] },
  // People wait for the lifts on the one to the south, among the planters.
  { curb: [[-5.6, 33.85], [-10.1, 38.55, 2], [-24.6, 38.8, 0.9], [-24.6, 43, 0.9], [-28, 43]], rest: [[-28, 36], [-13, 36], [-13, 33.85]] },
  // The winding house stands on an island. Carts reach both landings on the level.
  { curb: [[-28, 48.4], [-20.6, 48.4, 0.8], [-20.6, 42.4, 0.8], [-12.2, 42.4, 1.7], [-12.2, 65.6, 1.7], [-20.6, 65.6, 0.8], [-20.6, 59.6, 0.8], [-28, 59.6]], rest: [] },
];

/** The line through a row of spots, with its corners rounded. */
function rounded(spots: Spot[]): Vector2[] {
  return spots.flatMap(([x, z, radius = 0], i) => {
    const corner = new Vector2(x, z);
    if (!radius) return [corner];
    const [before, after] = [spots[i - 1], spots[i + 1]].map(([a, b]) => new Vector2(a, b).sub(corner).normalize());
    const half = Math.acos(before.dot(after)) / 2, middle = corner.clone().addScaledVector(before.clone().add(after).normalize(), radius / Math.sin(half));
    const [from, to] = [before, after].map((way) => corner.clone().addScaledVector(way, radius / Math.tan(half)).sub(middle));
    const sweep = Math.atan2(from.cross(to), from.dot(to)), steps = Math.max(2, Math.round((Math.abs(sweep) * radius) / 0.4));
    return Array.from({ length: steps + 1 }, (_, k) => from.clone().rotateAround(new Vector2(), (sweep * k) / steps).add(middle));
  });
}

/** Level paving inside an outline, as strips along x. */
function paved(outline: Vector2[], surface: string): Box[] {
  const STRIP = 0.12, levels = outline.map(({ y }) => y), strips: number[][] = [];
  const cuts = [...new Set([...levels, ...Array.from({ length: Math.ceil((Math.max(...levels) - Math.min(...levels)) / STRIP) }, (_, i) => Math.min(...levels) + i * STRIP)])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const z = (cuts[i - 1] + cuts[i]) / 2;
    const ends = outline.flatMap((a, k) => {
      const b = outline[(k + 1) % outline.length];
      return a.y < z === b.y < z ? [] : [a.x + ((b.x - a.x) * (z - a.y)) / (b.y - a.y)];
    }).sort((a, b) => a - b);
    for (let k = 0; k < ends.length; k += 2) {
      const same = strips.find(([x0, x1, , z1]) => Math.abs(x0 - ends[k]) < 0.001 && Math.abs(x1 - ends[k + 1]) < 0.001 && Math.abs(z1 - cuts[i - 1]) < 0.001);
      if (same) same[3] = cuts[i];
      else strips.push([ends[k], ends[k + 1], cuts[i - 1], cuts[i]]);
    }
  }
  return strips.map(([x0, x1, z0, z1]) => slab(x0, x1, z0, z1, WALK, WALK - DECK, surface));
}

/** The winding house, with its ridge from west to east and its door toward the lane. Its model stands with its middle here. */
const HOUSE = { x: -23.25, z: 54.25, turn: Math.PI / 2, rope: 3.2, hood: 5.05 };
const MAIN = { x: -23.3, z: 49.2 };

/** Flat steel bars along both sides of the slab. They tie the free corner of a half arch back over the piers, so that the two ends balance. A round plate of cast iron holds each end, and one smaller plate ends the rod in every rib. */
function layTies({ put, lineUp, mark }: Tools) {
  const Y = DECK - 1.45, IN = 0.8, [[WEST, STEP, SEA, LAND], [, EAST, , CORNER]] = COURT;
  const plate = (name: string, x: number, z: number, turn: number, r: number) => {
    put(name, { x, y: Y, z, turn });
    mark(RUST, x, Y - r - 0.5, z, r * 1.7, 1.3, turn);
  };
  // Along the edge that steps in, the bars bear against the corner of the slab.
  for (const [x, a, b, ends] of [[WEST, SEA + IN, LAND - IN, [SEA + IN, LAND - IN]], [EAST, CORNER - IN, SEA + IN, [CORNER - IN, SEA + IN]], [STEP, LAND - IN, CORNER, [LAND - IN]]] as const) {
    lineUp("tie-bar", at(x, Y, a), at(x, Y, b), 2);
    for (const z of ends) plate("anchor-plate", x, z, x === WEST ? -Math.PI / 2 : Math.PI / 2, 0.62);
  }
  put("tie-end", { x: STEP, y: Y, z: CORNER });
  for (let i = 0; i < RIBS; i++) plate("anchor-plate-small", MathUtils.clamp(ribAt(i), WEST + 0.45, STEP - 0.45), LAND, 0, 0.36);
}

export function layLiftCourt(tools: Tools, { rope, balustrade, pier, arch, span, rooms }: Kit) {
  const { build, trim, solid: firm, hold, put, place, light, meet, stroll, gather, tread, hollow, vents } = tools;
  // ---------------------------------------------------------------- what holds it up
  for (const [x0, x1, z0, z1] of COURT) build("concrete", slab(x0, x1, z0, z1, DECK - PAVING, 1 - PAVING));
  // Ribs run along the slab from arch to arch.
  for (const [[x0, x1, z0, z1], count] of [[COURT[0], RIBS], [COURT[1], 3]] as const) {
    for (let i = 0; i < count; i++) {
      const x = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / (count - 1);
      build("concrete", slab(x - 0.3, x + 0.3, z0, z1, DECK - 1, 2));
    }
    for (const z of [z0, z1 - 0.6]) build("concrete", slab(x0, x1, z, z + 0.6, DECK - 1, 2));
  }
  // The lifts want a pier each, 16 m apart, and a pair of piers carries the slab there. At both ends half an arch reaches out under what hangs over.
  const WEST = -25.9, EAST = -5.3, [SEAWARD, INLAND] = LIFTS.map(({ z }) => z), RISE = UNDER - 0.5 - SPRING;
  for (const z of [SEAWARD, INLAND]) {
    for (const x of [WEST, EAST]) pier(x, z, 4, UNDER);
    span({ axis: "x", line: z, thick: 4 }, WEST + 2, EAST - 2, UNDER);
    build("concrete", slab(WEST + 2, EAST - 2, z - 0.7, z + 0.7, ROOMS - 0.9, 1.4));
  }
  for (const x of [WEST, EAST]) {
    span({ axis: "z", line: x, thick: 4 }, SEAWARD + 2, INLAND - 2, UNDER);
    // The inland corner steps in with the court.
    const inland = x === EAST ? { axis: "z", line: -6.9, thick: 0.8 } as const : { axis: "z", line: x, thick: 4 } as const;
    arch({ axis: "z", line: x, thick: 4 }, SEAWARD - 2, 2 * COURT[0][2] - (SEAWARD - 2), SPRING, RISE, () => UNDER, true);
    arch(inland, INLAND + 2, 2 * COURT[0][3] - (INLAND + 2), SPRING, RISE, () => UNDER, true);
  }
  // The workshops between the arches have the brick fronts of those under the other decks.
  const [ROOM0, ROOM1, HIGH] = [-24.2, -7.6, UNDER - ROOMS], BAY = 3.6, PROUD = 0.24;
  rooms(ROOM0, ROOM1, SEAWARD - 1, INLAND + 1, UNDER, [], "brick");
  const bay = (x: number, z: number, turn: number, name = "workshop-bay") => place(name, matrixAt({ x, y: ROOMS, z, turn }).scale(at(1, HIGH / 10.7, 1)));
  for (const [x, s] of [[ROOM0, -1], [ROOM1, 1]]) for (const i of [-1, 0, 1]) bay(x + s * PROUD, (SEAWARD + INLAND) / 2 + i * BAY, (s * Math.PI) / 2, s < 0 && i < 0 ? "workshop-door-bay" : undefined);
  for (const [z, s] of [[SEAWARD - 1, -1], [INLAND + 1, 1]]) for (const i of [-1.5, -0.5, 0.5, 1.5]) bay((ROOM0 + ROOM1) / 2 + i * BAY, z + s * PROUD, s > 0 ? 0 : Math.PI);
  // One bay has a door. Its landing runs past the pier to the frame of the lift, where a gate opens to the shaft.
  {
    const [SIDE, OUT, FAR] = [SEAWARD + 2, SEAWARD + 3.3, SEAWARD + 5.3], [GATE, TURN, EDGE] = [-30.55, -26.1, ROOM0 - 0.3], low = ROOMS - 0.16;
    build("grating", slab(GATE, EDGE, SIDE, OUT, ROOMS, 0.06), slab(TURN, EDGE, OUT, FAR, ROOMS, 0.06));
    const beam = (x0: number, z0: number, x1: number, z1: number) => build("lift_green", bar("lift_green", at(x0, low, z0), at(x1, low, z1), 0.1, 0.2));
    const SHAFTSIDE = SEAWARD + SHAFT.half;
    beam(SHAFT.x0, SHAFTSIDE, SHAFT.x1, SHAFTSIDE);
    for (const x of [GATE + 0.05, SHAFT.x1]) beam(x, SHAFTSIDE, x, OUT - 0.05);
    beam(GATE, OUT - 0.05, EDGE, OUT - 0.05);
    beam(TURN + 0.05, OUT, TURN + 0.05, FAR);
    beam(TURN, FAR - 0.05, EDGE, FAR - 0.05);
    // Struts lean on the pier and on the edge of the floor.
    for (const x of [-27.4, -25]) build("lift_green", bar("lift_green", at(x, ROOMS - 1.5, SIDE), at(x, low, OUT - 0.05), 0.1));
    build("lift_green", bar("lift_green", at(EDGE, ROOMS - 0.8, FAR - 0.05), at(TURN + 0.1, low, FAR - 0.05), 0.1));
    const guard = [[GATE + 0.05, SIDE], [GATE + 0.05, OUT - 0.05], [TURN + 0.05, OUT - 0.05], [TURN + 0.05, FAR - 0.05], [EDGE, FAR - 0.05]].map(([x, z]) => at(x, ROOMS, z));
    guard.slice(1).forEach((spot, i) => balustrade(guard[i], spot));
    const gate = [GATE + 0.05, -29.9, -28.8, -27.95].map((x) => at(x, ROOMS, SIDE));
    gate.slice(1).forEach((spot, i) => balustrade(gate[i], spot));
    light(ROOM0 - PROUD - 0.44, ROOMS + 3.4, (SEAWARD + INLAND) / 2 - BAY, 6, AMBER, 0.8);
  }
  layTies(tools);

  // ---------------------------------------------------------------- the paving
  for (const { curb, rest } of WALKS) {
    const line = rounded(curb), outline = [...line, ...rest.map(([x, z]) => new Vector2(x, z))];
    const area = outline.reduce((sum, a, i) => sum + a.cross(outline[(i + 1) % outline.length]), 0);
    // The flags end under the middle of the curb.
    const sides = line.map((_, i) => [line[i - 1], line[i], line[i + 1]]).map(([a, b, c]) => {
      const ways = [a && b.clone().sub(a).normalize(), c && c.clone().sub(b).normalize()].filter((way) => way !== undefined);
      const way = ways.reduce((sum, w) => sum.add(w), new Vector2()).normalize();
      return new Vector2(-way.y, way.x).multiplyScalar(Math.sign(area) / way.dot(ways[0]));
    });
    const inner = line.map((spot, i) => spot.clone().addScaledVector(sides[i], 0.12));
    // Where the curb bends, the stones on both sides reach on until their outer corners meet.
    const reach = sides.map((side) => 0.12 * Math.sqrt(Math.max(0, side.lengthSq() - 1)));
    build("court_flags", ...paved([...inner, ...outline.slice(line.length)], "court_flags"));
    for (let i = 1; i < inner.length; i++) {
      const [a, b] = [inner[i - 1], inner[i]], long = a.distanceTo(b), count = Math.max(1, Math.round(long));
      firm.push(bar("kerb_stone", at(a.x, WALK - 0.15, a.y), at(b.x, WALK - 0.15, b.y), 0.24, 0.3));
      const out = b.clone().sub(a).normalize().rotateAround(new Vector2(), Math.PI / 2).multiplyScalar(-Math.sign(area));
      for (let k = 0; k < count; k++) {
        const from = k ? (long * k) / count : -reach[i - 1], to = k < count - 1 ? (long * (k + 1)) / count : long + reach[i];
        const { x, y: z } = a.clone().lerp(b, (from + to) / 2 / long);
        place("first-deck-kerb", matrixAt({ x, y: WALK + 0.006, z, turn: Math.atan2(out.x, out.y) }).scale(at(to - from, 1, 1)));
      }
    }
  }
  // Along the edge runs a coping with the railing, and inside it a channel under a cast-iron grate. Both stop where a lift lands.
  const ends = (z: number) => [z - LANDING, z + LANDING];
  const RIM: [number, number, number][][] = [
    [[-13, 36.1, WALK], [-27.9, 36.1, WALK], [-27.9, 43, WALK]], [[-27.9, 43, DECK], [-27.9, ends(46)[0], DECK]], [[-27.9, ends(46)[1], DECK], [-27.9, 48.4, DECK]],
    [[-27.9, 48.4, WALK], [-27.9, 59.6, WALK]], [[-27.9, 59.6, DECK], [-27.9, ends(62)[0], DECK]], [[-27.9, ends(62)[1], DECK], [-27.9, 69, DECK]],
    [[-27.9, 69, WALK], [-27.9, 71.9, WALK], [-6.6, 71.9, WALK], [-6.6, 63.9, WALK], [-0.1, 63.9, WALK], [-0.1, 36.2, WALK]], [[-0.1, 36.2, DECK], [-0.1, 34, DECK]],
  ];
  for (const line of RIM) line.slice(1).forEach(([x1, z1, y], i) => {
    const [x0, z0] = line[i], [a, b] = [at(x0, y, z0), at(x1, y, z1)], way = b.clone().sub(a).normalize();
    // The court lies to the left of a line that runs with the clock.
    const inward = at(way.z, 0, -way.x);
    if (inward.dot(at(-14, 0, 52).sub(a)) < 0) inward.negate();
    const strip = (surface: string, from: number, to: number, top: number, thick: number, trimmed = 0) => {
      const [p, q] = [a, b].map((end, k) => end.clone().addScaledVector(inward, (from + to) / 2).addScaledVector(way, k ? -trimmed : trimmed).setY(y + top - thick / 2));
      return bar(surface, p, q, to - from, thick);
    };
    balustrade(a.clone().setY(y + 0.03), b.clone().setY(y + 0.03));
    build("kerb_stone", strip("kerb_stone", -0.18, 0.14, 0.03, 0.36));
    trim("cast_iron", strip("cast_iron", 0.2, 0.46, 0.004, 0.02, 0.2));
    trim("grating", strip("grating", 0.23, 0.43, 0.007, 0.02, 0.23));
  });
  // Feet and wheels take the short ways between the lane, the landings and the door of the house.
  const path = (wide: number, ...spots: Spot[]) => spots.slice(1).forEach(([x, z], i) => tread(at(spots[i][0], WALK, spots[i][1]), at(x, WALK, z), wide, true));
  path(1.2, [1, 34.6], [-4, 35.4], [-9.6, 40.1], [-12, 41], [-21, 41.6], [-27, 46]);
  path(1.2, [-9.4, 40], [-10.4, 43], [-10.6, 63], [-13, 66.8], [-21, 66.6], [-27, 62]);
  path(1, [-10.8, 53.2], [-14.5, 54.2], [-19.8, 54.25]);
  path(0.8, [-20, 53.6], [-17.2, 48.6], [-20.4, 46], [-27, 46]);
  path(0.8, [-20, 54.9], [-17.6, 60], [-20.8, 62], [-27, 62]);
  path(0.7, [-26.2, 42], [-26.4, 46]);
  path(0.7, [-25.6, 69.4], [-26, 62.6]);
  path(0.8, [-7.8, 41.5], [-7.7, 52], [-7.7, 62]);
  // Carts have worn two tracks into the way, which part where it forks.
  const cart = (...spots: Spot[]) => {
    const line = rounded(spots);
    for (const s of [-0.42, 0.42]) line.slice(1).forEach((b, i) => {
      const a = line[i], out = b.clone().sub(a).normalize().rotateAround(new Vector2(), Math.PI / 2).multiplyScalar(s);
      tread(at(a.x + out.x, DECK, a.y + out.y), at(b.x + out.x, DECK, b.y + out.y), 0.42, true);
    });
  };
  cart([-2, 34.8], [-5, 35.3, 1.5], [-10.4, 40.6, 2.5], [-22.6, 40.8, 2.5], [-22.6, 45.8, 1.5], [-26.8, 46]);
  cart([-6.6, 37], [-10.6, 40.9, 3], [-10.6, 67.3, 2.5], [-22.6, 67.3, 2.5], [-22.6, 62.1, 1.5], [-26.8, 62]);
  for (const [x0, z0, x1, z1, wide] of [[-8.1, 41, -8.3, 42.1, 0.9], [-10.9, 45.3, -10.2, 48.4, 1.1], [-13.6, 47.6, -14.4, 48.8, 1], [-9.8, 57, -10.3, 58.4, 0.9], [-15.2, 39.8, -17.4, 39.7, 1], [-3.2, 47.2, -2.6, 48.2, 1], [-16.4, 61.8, -15.6, 62.6, 0.9], [-6.8, 57.6, -6.4, 58.5, 0.8], [-22.4, 44.6, -21.6, 44.4, 0.8], [-12.8, 34.9, -12.4, 35.4, 0.8]]) hollow(at(x0, WALK, z0), at(x1, WALK, z1), wide);

  // ---------------------------------------------------------------- the winding house
  put("first-deck-winding-house", { x: HOUSE.x, y: DECK, z: HOUSE.z, turn: HOUSE.turn });
  // Steam from below drives the lifts. Its main climbs beside a pier and comes up through the court.
  for (let y = GROUND + 0.4; y < ROOMS; y += 3.2) put("main-drop", { ...MAIN, y, turn: -0.927, scale: 0.8 });
  build("concrete_dark", boxAt(MAIN.x, GROUND + 0.4, MAIN.z, 1.7, 0.6, 1.7));
  vents.push({ at: at(HOUSE.x - 1.75, DECK + 7.2, HOUSE.z - 2.1), size: 1, rise: 4 });
  light(HOUSE.x + 1.3, DECK + 3.2, HOUSE.z, 6.5, AMBER, 1.6);

  // ---------------------------------------------------------------- the lifts
  /** Riveted plate girders in lengths of about a meter, which keep Pim out like the straight bar they make up. */
  const girder = (a: Vector3, b: Vector3, thick: number, deep = thick, up?: Vector3) => {
    const [model, wide, high] = deep > 0.35 ? ["first-deck-rake", 0.4, 0.5] as const : ["first-deck-post", 0.3, 0.3] as const;
    const whole = bar("lift_green", a, b, thick, deep, up), long = a.distanceTo(b), count = Math.max(1, Math.round(long));
    firm.push(whole);
    for (let i = 0; i < count; i++) place(model, new Matrix4().compose(a.clone().lerp(b, (i + 0.5) / count), whole.turn, at(thick / wide, deep / high, long / count)));
  };
  const steel = (a: Vector3, b: Vector3, thick: number, deep?: number) => build("lift_green", bar("lift_green", a, b, thick, deep));
  for (const { z } of LIFTS) {
    const { x0, x1, half, head } = SHAFT;
    // The cage stops below the deck. The treads span the gap to the court.
    const sill = CAGE.x + CAGE.wide / 2 + 0.035, step = (-28 - sill) / 3;
    for (let i = 0; i < 3; i++) build("tread", slab(sill + i * step, sill + (i + 1) * step, z - LANDING, z + LANDING, CAGE.court + (i * (DECK - CAGE.court)) / 3, 0.32));
    for (const side of [-LANDING, LANDING]) balustrade(at(sill, CAGE.court, z + side), at(-27.9, DECK, z + side));
    const levels = [...Array.from({ length: 10 }, (_, i) => GROUND + 6.4 * i), 40.2, 47, head];
    const corners = [[x0, z - half], [x1, z - half], [x1, z + half], [x0, z + half]];
    for (const [x, d] of corners) {
      steel(at(x, GROUND, d), at(x, UNDER, d), 0.3);
      girder(at(x, UNDER, d), at(x, head, d), 0.3);
    }
    levels.slice(1).forEach((y, i) => {
      corners.forEach(([x, d], k) => {
        const [nx, nd] = corners[(k + 1) % 4];
        // Every joint is held by a plate on both sides of the corner.
        for (const turn of [d > z ? 0 : Math.PI, x > -30 ? Math.PI / 2 : -Math.PI / 2])
          if (y !== 40.2 || k === 0 || k === 3) put("first-deck-lift-gusset", { x: x + Math.sin(turn) * 0.152, y, z: d + Math.cos(turn) * 0.152, turn });
        if (k === 1 && y === 40.2) return; // The landing crosses here.
        (y > DECK ? girder : steel)(at(x, y, d), at(nx, y, nd), y > DECK ? 0.26 : 0.18);
        // The side toward the court stays open for the cage, and so does the foot.
        if (k !== 1 && i) steel(at(x, levels[i], d), at(nx, y, nd), 0.12);
      });
      if (y < UNDER) build("lift_green", boxAt(-28.1, y, z, 0.5, 0.25, 2));
    });
    build("concrete", slab(x0 - 0.5, x1 + 0.3, z - half - 0.5, z + half + 0.5, GROUND + 0.3, 0.3));

    // The headframe leans on two raking legs, so that the pull of the ropes ends in the deck.
    const FOOT = -19.5;
    for (const s of [-1, 1]) {
      const [a, b] = [at(x1, head - 0.4, z + s * half), at(FOOT, DECK + 0.3, z + s * half)];
      girder(a, b, 0.4, 0.5);
      put("first-deck-shoe", { x: FOOT, y: DECK, z: z + s * half });
      girder(at(x1, 47, z + s * half), at(-24.05, 47, z + s * half), 0.24);
      for (const side of [-1, 1]) put("first-deck-lift-gusset", { x: -24.05, y: 47, z: z + s * half + side * 0.202, turn: side > 0 ? 0 : Math.PI });
    }
    const [west, east] = [x0 - 0.7, x1 + 0.7], top = head + 0.2;
    for (const [from, to] of [[-2.5, -1.3], [1.3, 2.5]]) {
      build("grating", slab(west, east, z + from, z + to, top, 0.06));
      for (const d of [from + 0.07, to - 0.07]) build("lift_green", slab(west, east, z + d - 0.07, z + d + 0.07, top - 0.05, 0.2));
      balustrade(at(west + 0.04, top, z + from + 0.05), at(west + 0.04, top, z + to - 0.05));
    }
    hold(at(east, head - 0.1, z - 2.4), at(east, head - 0.1, z + 2.4));
    girder(at(east, head, z - 2.5), at(east, head, z + 2.5), 0.25);
    // Whoever oils the wheel climbs a ladder from the landing, to a stage on the side that the wheel leans away from.
    const away = Math.sign(z - HOUSE.z), side = (out: number) => z + away * out, rung = { x: east + 0.16, z: side(2.95) };
    build("grating", slab(east - 0.85, east, Math.min(side(2.5), side(3.4)), Math.max(side(2.5), side(3.4)), top, 0.06));
    for (const x of [east - 0.8, east - 0.05]) steel(at(x, top - 0.15, side(half)), at(x, top - 0.15, side(3.4)), 0.1, 0.16);
    balustrade(at(west, top, side(-2.45)), at(east, top, side(-2.45)));
    balustrade(at(west, top, side(2.45)), at(east - 0.85, top, side(2.45)));
    balustrade(at(east - 0.81, top, side(2.5)), at(east - 0.81, top, side(3.36)));
    balustrade(at(east - 0.81, top, side(3.36)), at(east, top, side(3.36)));
    const floor = DECK, spacing = 0.28, rungs = Math.floor((top + 0.9 - floor - 0.3) / spacing) + 1;
    for (const s of [-1, 1]) trim("lift_green", boxAt(rung.x, top + 1, rung.z + s * 0.27, 0.06, top + 1 - floor, 0.03));
    for (let i = 0; i < rungs; i++) trim("cast_iron", boxAt(rung.x, floor + 0.32 + i * spacing, rung.z, 0.035, 0.035, 0.54));
    for (const y of [42.8, 45.4, 48, 50.8]) for (const s of [-1, 1]) trim("lift_green", bar("lift_green", at(rung.x, y, rung.z + s * 0.27), at(x1, y, side(half + 0.1)), 0.05));
    ladders.push({ foot: at(rung.x, floor + 0.3, rung.z), out: at(1, 0, 0), lean: 0, spacing, rungCount: rungs, land: at(east - 0.4, top, rung.z), crest: top + 0.1 });

    // The wheel stands in line with a hood in the roof of the winding house, and its rope comes down over the middle of the cage.
    const cx = CAGE.x, radius = 2.4;
    const hood = at(HOUSE.x, DECK + HOUSE.hood, HOUSE.z + away * HOUSE.rope);
    const way = hood.clone().sub(at(cx, hood.y, z)).normalize(), across = at(-way.z, 0, way.x);
    const wheel = at(cx, CAGE.ropeTop, z).addScaledVector(way, radius);
    const rim = (a: number) => wheel.clone().addScaledVector(way, Math.cos(a) * radius).setY(wheel.y + Math.sin(a) * radius);
    place("first-deck-sheave", new Matrix4().makeBasis(way, at(0, 1, 0), across).setPosition(wheel));
    for (let i = 0; i < 16; i++) firm.push(bar("lift_green", rim((i / 16) * Math.PI * 2), rim(((i + 1) / 16) * Math.PI * 2), 0.22));
    for (let i = 0; i < 4; i++) firm.push(bar("lift_green", rim((i / 4) * Math.PI), rim((i / 4 + 1) * Math.PI), 0.12));
    for (const s of [-1, 1]) {
      const bearing = wheel.clone().addScaledVector(across, s * 0.55).setY(wheel.y - 0.2);
      for (const d of [-1.5, 1.5]) girder(bearing, at(bearing.x, top, z + d), 0.24);
    }
    // The rope lies over the top of the wheel, and leaves its rim where the line to the hood touches it.
    const [out, up] = [hood.clone().sub(wheel).dot(way), hood.y - wheel.y], leaves = Math.atan2(up, out) + Math.acos(radius / Math.hypot(out, up)), bends = 16;
    for (let i = 0; i < bends; i++) rope(rim(Math.PI + ((leaves - Math.PI) * i) / bends), rim(Math.PI + ((leaves - Math.PI) * (i + 1)) / bends));
    rope(rim(leaves), hood);

    // The weight runs between two rails outside the braced frame. Only its pulley spans the guide.
    const guide = z + WEIGHT.dz;
    for (const d of [guide - WEIGHT.deep / 2 - 0.13, guide + WEIGHT.deep / 2 + 0.13]) {
      build("lift_green", boxAt(WEIGHT.x, head, d, 0.26, head - GROUND, 0.14));
      build("concrete", boxAt(WEIGHT.x, GROUND + 0.28, d, 0.4, 0.28, 0.22));
    }
    steel(at(WEIGHT.x, head, z - half), at(WEIGHT.x, head, guide - 0.6), 0.23);
    build("lift_green", boxAt(WEIGHT.x, head + 0.2, guide, 0.3, 0.4, 0.4));
  }

  // ---------------------------------------------------------------- the landings
  // The attendant sees the cage from the window, and answers the yard below with the bell and the lamps.
  put("first-deck-booth", { x: -26.2, y: WALK, z: 40.6, turn: Math.PI / 2 });
  put("first-deck-booth", { x: -26.3, y: WALK, z: 70.4, turn: Math.PI / 2 });
  for (const [z, y] of [[42.2, WALK], [66.4, DECK]]) put("first-deck-signal", { x: -27.66, y, z, turn: Math.PI / 2 });
  meet("keeper", at(-25.1, WALK, 42), at(-27, WALK, 45));
  meet("striker", at(-24.9, WALK, 69.6), at(-27, WALK, 64));
  put("first-deck-slate", { x: -17.6, y: WALK, z: 51.6, turn: 2.1 });
  put("first-deck-slate", { x: -24.2, y: WALK, z: 71.2, turn: Math.PI - 0.3 });
  for (const [x, z] of [[-12.75, 51.9], [-8.25, 53.2], [-22, 69.8], [-20.2, 37.9], [-13.3, 63.4]]) {
    put("first-deck-lamp-post", { x, y: WALK, z });
    light(x, WALK + 3.7, z, 9, AMBER, 1);
  }

  // ---------------------------------------------------------------- where people wait
  /** A planter with an olive in it. */
  const planter = (x: number, z: number, turn: number) => {
    put("first-deck-planter", { x, y: WALK, z, turn });
    put("first-deck-olive", { x, y: WALK + 0.68, z, turn: turn * 3 + z });
  };
  planter(-9.29, 36.14, 0.75);
  put("first-deck-bench", { x: -10.4, y: WALK, z: 37.42, turn: 0.82 });
  put("first-deck-lemons", { x: -11.75, y: WALK, z: 37.95, turn: 0.4 });
  planter(-13.1, 37.45, 0);
  put("first-deck-bench", { x: -15.6, y: WALK, z: 36.9 });
  planter(-18.1, 37.45, Math.PI / 2);
  put("first-deck-bench", { x: -22.1, y: WALK, z: 36.9 });
  planter(-13.6, 50, Math.PI);
  put("first-deck-bench", { x: -14, y: WALK, z: 57.4, turn: Math.PI / 2 });
  planter(-13.6, 59.6, 0);
  planter(-1.4, 44.6, 0.1);
  put("first-deck-bench", { x: -0.75, y: WALK, z: 55, turn: -Math.PI / 2 });
  planter(-1.4, 57.4, Math.PI / 2);
  put("first-deck-bench", { x: -17.4, y: WALK, z: 71.25, turn: Math.PI });
  planter(-14.4, 70.8, 0);
  gather(-15.6, WALK, 45.6, 0.7);
  put("first-deck-luggage", { x: -14.3, y: WALK, z: 46.9, turn: 0.7 });
  meet("walker", at(-23.3, WALK, 69.6), at(-26, DECK, 62));
  stroll(at(-10.6, DECK, 47), at(-10.6, DECK, 62), 0.6);

  // ---------------------------------------------------------------- goods for the theater
  const goods = (name: string, x: number, z: number, turn = 0, y = WALK) => put(name.startsWith("rope") ? name : `first-deck-${name}`, { x, y, z, turn });
  // What came up last stands by the lane, clear of the short way into the court: a case of props, canvas, battens and a new coil.
  goods("case-theater", -5.16, 40.6, 2.86);
  goods("coil", -5.16, 40.6, 0.4, WALK + 1.01);
  goods("case-canvas", -4.35, 41.95, 2.5);
  goods("battens", -6.05, 42.9, -0.06);
  goods("coil-loose", -6.35, 38.75, -0.75);
  goods("canvas", -4.05, 43.75, 0.08);
  goods("cart", -7.55, 42.6, Math.PI / 2 - 0.12);
  goods("case-paint", -7.5, 43, 1.45, WALK + 0.37);
  goods("tins", -7.62, 42.08, 0, WALK + 0.37);
  goods("sack-truck", -6.3, 44.75, 2.4);
  meet("docker", at(-6.9, WALK, 45.5), at(-4.5, WALK, 43.4));
  goods("case-long", -3.9, 45.9, 1.45);
  goods("case-plain", -3.95, 45.95, 1.62, WALK + 0.626);
  goods("slatted", -2.9, 42.6, 0.5);
  // Everything is weighed before it goes down.
  goods("scale", -6.3, 51.6, 1.3);
  goods("case-plain", -4.9, 52.6, 0.3);
  goods("rope-spool", -3.4, 51.4);
  goods("sack-truck", -4.4, 51.2, 0.6);
  // Costumes and rope wait for the lift to the north.
  goods("case-long", -4.6, 60.2, 0.2);
  goods("case-canvas", -4.75, 61.5, 3.0);
  goods("coil", -2.6, 61.7);
  goods("canvas", -10.4, 71.1);
  goods("cart", -20.4, 70.6, 0.05);
  goods("case-paint", -20.75, 70.6, 3.1, WALK + 0.37);
  goods("lemons", -19.95, 70.55, 0.2, WALK + 0.37);
  goods("battens", -7.9, 66.8, 0);
  // The puppet makers file iron outside, below the windows in the end of their row.
  put("first-deck-shop-gable", { x: -11, y: DECK, z: 33.84 });
  goods("workbench", -9.4, 34.28);
  light(-9.85, DECK + 2.2, 34.7, 6, AMBER, 0.7);
}

/** A shape turned about an upright line at x and n. */
const swung = (shape: Shape, x: number, n: number, turn: number): Shape => (place) => shape(place.clone().multiply(matrixAt({ x, y: 0, z: -n, turn })));

/** The solid parts of the winding house. They have to match `winding_house` in `models/places/first_deck_lifts.py`. */
function house(): Shape[] {
  const [w, d, thick, eaves, pitch] = [4.25, 2.75, 0.35, 4.2, 2.486 / 4.55], over = 4.62, out = d + 0.28, ridge = eaves + 0.14 + over * pitch;
  const both = (make: (s: number) => Shape[]) => [-1, 1].flatMap(make);
  const between = (surface: string, a: number, b: number, y0: number, y1: number, n0: number, n1: number) => solid(surface, Math.min(a, b), Math.max(a, b), y0, y1, Math.min(n0, n1), Math.max(n0, n1));
  return [
    solid("court_flags", -w, w, 0, 0.18, -d - 0.32, d),
    solid("brick", -w, w, 0, eaves + 0.1, d - thick, d),
    solid("brick", -1.15, 1.15, 3.1, eaves + 0.1, -d, thick - d),
    ...both((s) => [
      between("brick", s * 1.15, s * w, 0, eaves + 0.1, -d, thick - d),
      between("brick", s * w, s * (w - thick), 0, eaves + 0.1, -d, d),
      // The gable narrows toward the ridge.
      ...[0, 1, 2, 3].map((i) => between("brick", -(w - 0.5 - i), w - 0.5 - i, eaves + 0.1 + i * pitch, eaves + 0.1 + (i + 1) * pitch, s * d, s * (d - thick))),
      leaning("roof_lead", [[s * over, eaves + 0.14, -out], [s * over, eaves + 0.14, out]], [[0, ridge, -out], [0, ridge, out]], 0.15),
      swung(part("deck_green", 0, 1.3, 0.58, 0.1, 2.3, 1.15), s * 1.13, -d - 0.02, s * 0.314),
      between("lift_green", s * 2.2, s * 3.3, 3.2, 4.2, -0.5, -0.1),
      between("engine_green", s * 1.05, s * 1.62, 0.18, 1.45, -1.2, 1.75),
      solid("harbor_timber", -w, w, eaves - 0.05, eaves + 0.05, s * 1.3 - 0.05, s * 1.3 + 0.05),
    ]),
    solid("roof_lead", -0.68, 0.68, ridge - 0.4, ridge + 0.85, -1.5, 1.5),
    solid("cast_iron", 1.92, 2.28, ridge - 1.4, ridge + 0.6, 1.57, 1.93),
    // The engine and its fittings.
    solid("brick_dark", -1.65, 1.65, 0.18, 0.4, -1.3, 1.9),
    solid("engine_green", -1.14, 1.14, 0.4, 2.75, -0.8, 1.75),
    solid("engine_green", 2.0, 2.7, 0.18, 2.1, -0.2, 0.8),
    solid("ceramic", 2.6, w, 1.4, 2.1, -0.3, 0.4),
    solid("cast_iron", -1.45, -1.2, 0.8, 3.2, 1.6, 2.2),
    solid("engine_green", -2.15, -1.35, 0.18, 1.35, -0.9, -0.5),
    solid("coach_panel", -2.25, -1.25, 0.18, 2.25, -0.52, -0.4),
    solid("harbor_timber", -3.85, -1.95, 1.3, 1.6, 2.05, 2.4),
    railing("brass", [-1.05, 0.18, -1.62], [1.95, 0.18, -1.62], 1.1), railing("brass", [1.95, 0.18, -1.62], [1.95, 0.18, -0.2], 1.1),
    // The main outside, with its valve.
    solid("ceramic", 4.7, 5.4, 0, 2.05, -0.3, 0.4), solid("ceramic", w, 5.1, 1.4, 2.05, -0.3, 0.4),
    solid("brass", 4.8, 5.3, 0.66, 1.16, -0.72, -0.3), solid("brass", 5.36, 5.62, 1.05, 1.7, -0.1, 0.2),
  ];
}

const crate = (wide: number, deep: number, high: number, brace = 0.02) => [part("wood", 0, (high + 0.026) / 2, 0, wide + brace * 2, high + 0.026, deep + brace * 2)];
/** A coil of rope is a ring, with the floor bare in its middle. */
const coiled = Array.from({ length: 12 }, (_, i) => swung(part("rope", 0.4, 0.105, 0, 0.25, 0.21, 0.285), 0, 0, (i / 12) * Math.PI * 2));
const bench = [solid("wood", -0.85, 0.85, 0, 0.455, -0.55, -0.08), solid("wood", -0.85, 0.85, 0.4, 0.86, -0.1, 0.03)];
export const shapes: Record<string, Shape[]> = {
  "first-deck-winding-house": house(),
  "first-deck-shoe": [solid("concrete", -0.6, 0.6, 0, 0.5, -0.5, 0.5)],
  // The roof rises in steps low enough to walk up.
  "first-deck-booth": [
    solid("deck_green", -0.78, 0.78, 0, 2.2, -0.78, 0.78), solid("oak_worn", -0.72, 0.72, 0.9, 0.99, -0.92, -0.75),
    ...[0.95, 0.76, 0.57, 0.38, 0.19].map((half, i) => solid("roof_lead", -half, half, 2.18 + i * 0.1, 2.3 + i * 0.1, -half, half)),
  ],
  "first-deck-signal": [solid("cast_iron", -0.07, 0.07, 0, 2.85, -0.07, 0.07)],
  "first-deck-slate": [solid("wood", -0.37, 0.37, 0, 1.34, -0.03, 0.26)],
  "first-deck-lamp-post": [solid("cast_iron", -0.1, 0.1, 0, 4.4, -0.1, 0.1), solid("cast_iron", -0.2, 0.2, 0, 0.45, -0.2, 0.2)],
  "first-deck-bench": bench,
  "first-deck-planter": [solid("concrete", -0.75, 0.75, 0, 0.74, -0.75, 0.75)], "first-deck-olive": [solid("wood", -0.06, 0.1, 0, 0.9, -0.08, 0.08)],
  "first-deck-case-theater": crate(1.3, 0.95, 0.98), "first-deck-case-canvas": crate(0.92, 0.72, 0.7), "first-deck-case-paint": crate(0.82, 0.78, 0.76),
  "first-deck-case-long": crate(1.6, 0.62, 0.6), "first-deck-case-plain": crate(0.78, 0.74, 0.72), "first-deck-lemons": crate(0.66, 0.46, 0.3, 0), "first-deck-slatted": crate(0.66, 0.46, 0.31, 0),
  "first-deck-coil": coiled, "first-deck-coil-loose": coiled,
  "first-deck-battens": [solid("wood", -0.31, 0.31, 0, 0.38, -1.22, 1.22)],
  "first-deck-canvas": [solid("linen", -1.4, 1.4, 0, 0.37, -0.19, 0.19)],
  "first-deck-tins": [solid("zinc", -0.14, 0.42, 0, 0.27, -0.18, 0.43)],
  "first-deck-sack-truck": [solid("wood", -0.3, 0.3, 0, 1.33, -0.03, 0.27)],
  "first-deck-cart": [solid("wood", -0.88, 0.88, 0, 0.37, -0.45, 0.45), solid("cast_iron", 0.84, 1.02, 0.3, 1.1, -0.4, 0.4)],
  "first-deck-scale": [solid("cast_iron", -0.43, 0.43, 0, 0.19, -0.36, 0.36), solid("engine_green", -0.62, -0.4, 0, 1.38, -0.12, 0.12), solid("engine_green", -0.86, -0.17, 1.15, 1.4, -0.04, 0.04)],
  "first-deck-luggage": [solid("leather", -0.32, 0.38, 0, 0.46, -0.12, 0.42), solid("cream", -0.68, -0.32, 0, 0.27, 0.05, 0.4)],
  "first-deck-shop-gable": [solid("brick", 0, 6.6, 0, 3.6, -0.02, 0.14), solid("lead", 0.59, 0.73, 0, 3.5, -0.21, -0.02), solid("cast_iron", 3.8, 4.1, 0.71, 1.13, -0.17, -0.02)],
  "first-deck-workbench": [solid("wood", -0.95, 0.95, 0, 0.88, -0.31, 0.31), solid("cast_iron", -0.77, -0.59, 0.88, 1.13, -0.38, -0.08)],
};
