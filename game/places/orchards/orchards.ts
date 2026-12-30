import { Quaternion, Vector3 } from "three";
import { ladders } from "../../world/ladders";
import { placeAt } from "..";
import type { Mover, Place } from "../place";
import { surfaces } from "./surfaces";
import { type Box, GROUND } from "../../world/level";
import { AMBER, CITRUS, GRATE, MOSS, RUNOFF, RUST, boxAt, matrixAt, random } from "../../world/place";
import { buildHouses } from "../../world/houses";
import { part } from "../../world/shapes";
import { holdRib } from "../../world/sails";

const UP = new Vector3(0, 1, 0);
const start = new Vector3(-71, 46, 4);
const end = new Vector3(-48, 46.1, -1);
const heading = -Math.atan2(end.x - start.x, start.z - end.z);
/** The way the cable way goes from the deck, on the map. */
export const onward = end.clone().sub(start).setY(0).normalize();
/** The landing above the railway where the feeder ends: x, top, z, width and depth. */
const LANDING = { x: -47.2, top: 42, z: 1, wide: 8.4, deep: 16 };
/** The cistern that waters the beds, on a pier of its own. */
const CISTERN = { x: -51.5, top: 43.6, z: 23.6, wide: 4.6 };
export const feeder = (t: number, side = 0) =>
  start.clone().lerp(end, t).add(new Vector3(side * Math.cos(heading), -3 * t * (1 - t), -side * Math.sin(heading)));

/** The middles of the sheaves on the A-frame and of the wheels on the winch post, on the rope at `side`. The two sheaves are staggered, since each sits on a leg of its own. */
export const sheave = (side: number) => feeder(0, side).setY(45.5).addScaledVector(onward, -side * .84);
export const winchWheel = (side: number) => feeder(1, side).setY(45.7);
/** How far behind the middle of its sheave a rope hangs down. */
export const DROP = .53;
/** The trolley with its crate of oranges, which runs to and fro on the ropes and turns back before it meets the wheels. */
export const trolley = {
  course(time: number, position: Vector3, turn: Quaternion) {
    position.copy(feeder(.5 - .42 * Math.cos(time * .28 + .36)));
    turn.setFromAxisAngle(UP, heading);
  },
  shapes: [part("wood", 0, -1.36, 0, .8, .8, 1.2), part("girder", 0, .1, 0, 1.2, .3, 1.3)],
  // On the outside of its frame, where the line hangs clear of the crate.
  grips: [-1, 1].map(s => new Vector3(s * .55, .1, 0)),
  reach: 24,
  // Short enough that Pim swings between the two decks.
  line: 6,
} satisfies Mover;

/** The way out to the nursery of Graft Quay, once that is built: a gate in the north rail. Its trunk stands where the house at `foot` was. */
export const GATE = { x: -94.5, wide: 4, foot: [-95, -54] };
/** The beds: x, z and length. Some were cut short or in two for a way through, and no two rows end level. */
const beds = [
  [-76.7, 13.3, 7.8],
  [-82, 11.9, 11], [-86, 15.1, 5.6], [-91, 14.1, 6.2], [-96, 15, 8], [-101.3, 15.8, 6.4],
  [-106, 12.9, 10.2], [-106, 0, 11.4], [-87, -13.2, 10.6], [-82, -13.2, 10.6], [-77.3, -12.1, 8.4],
  [-92, -13, 12], [-97, -13, 12], [-106, -11.2, 5.6],
];
const roll = random(49);
const spill = random(61);
/** The shapes a tree can have, in `habit` in `models/places/orchards.py`. */
const [ROUND, OPEN, TALL, YOUNG, CUT] = [0, 1, 2, 3, 4];
/** What stands in a place in a row: mostly round trees, and never the same odd one twice in a row. */
const stands: { x: number; y: number; z: number; turn: number; scale: number; kind: number; felled: boolean }[] = [];
beds.forEach(([x, z, length], row) => {
  const count = Math.round(length / 2);
  for (let i = 0, last = -1; i < count; i++) {
    const chance = roll();
    let kind = chance < .4 ? ROUND : chance < .64 ? OPEN : chance < .8 ? TALL : chance < .9 ? YOUNG : CUT;
    if (kind === last) kind = kind === ROUND ? OPEN : ROUND;
    const felled = row > 0 && kind !== YOUNG && last !== YOUNG && roll() < .07;
    stands.push({ x: x + .4 * (roll() - .5), y: 40.67, z: z + length * ((i + .5 + .36 * (roll() - .5)) / count - .5), turn: roll() * 6.28, scale: (row ? .89 : .74) + roll() * .24, kind, felled });
    last = felled ? YOUNG : kind;
  }
});
export const trees = stands.filter(({ felled }) => !felled);

const shed = [
  part("wood", -2.75, 2, 4.5, 6.5, 4, .2), part("wood", 4.75, 2, 4.5, 2.5, 4, .2),
  part("wood", 2, 3.5, 4.5, 3, 1, .2), part("wood", 0, 2, -4.5, 12, 4, .2),
  ...[-1, 1].flatMap(s => [
    part("wood", s * 6, 2, 0, .2, 4, 9),
    part("wood", s * 6, 4.4, 1, .2, .8, 4.4),
    part("zinc", 0, 4.68, 2 + s * (s === 1 ? 1.47 : 3.5), 13, .17,
      Math.hypot(s === 1 ? 2.5 : 6.5, 1.5) + .52, s * Math.atan(1.5 / (s === 1 ? 2.5 : 6.5))),
  ]),
];

/** Low citrus that leans over the railing above the valley. */
const hedges = Array.from({ length: 7 }, (_, i) => ({ x: -67.35, y: 39.7, z: 6.6 + i * 2.35, turn: Math.PI / 2 + (i % 2) * Math.PI, scale: .95 + .1 * (i % 3) })).concat([-1.3, .9].map(x => ({ x: CISTERN.x + x, y: CISTERN.top - .8, z: CISTERN.z - CISTERN.wide / 2 - .5, turn: 0, scale: .8 })));
/** Trees in the trough at the corner of the cistern. */
export const pots = [-3.1, -1.95].map((z, i) => ({ x: CISTERN.x - 3.4, y: CISTERN.top - 1.75, z: CISTERN.z + z, turn: 2.2 * i, scale: .66, kind: i }));

/** The houses below: x, z, width, depth and storeys. */
const TOWN = [
  [-71, -38, 10, 11, 4], [-84, -36, 12, 9, 5], [-98, -38, 10, 12, 4],
  [-69, -53, 9, 11, 3], [-81, -52, 11, 10, 5], [-95, -54, 12, 10, 6],
  [-66, -68, 10, 11, 4], [-78, -67, 9, 12, 6], [-91, -69, 12, 11, 5],
  [-63, -84, 11, 10, 5], [-76, -83, 12, 11, 4], [-90, -85, 10, 12, 6],
  [-58, -101, 11, 11, 4], [-71, -99, 10, 10, 6], [-85, -101, 12, 11, 5],
];
/** Tall trees between them, and around the piers: x, z and scale. */
const GREEN = [
  [-64, -30], [-70, -28], [-76, -44], [-90, -45], [-74, -60], [-86, -60], [-62, -59], [-84, -76], [-70, -76], [-58, -77], [-83, -92], [-69, -91], [-56, -92], [-98, -62], [-98, -77],
  [-66, -20], [-81, -23], [-96, -26], [-67, -7], [-81, -7], [-67, 9], [-55, -20], [-53, -33], [-50, -60], [-81, 9],
].map(([x, z], i) => [x, z, 1.7 + .9 * ((i * .618) % 1)]);

/** A solid bar between two points. */
const strut = (a: Vector3, b: Vector3, thick: number, surface: string): Box => {
  const along = b.clone().sub(a);
  return { center: a.clone().lerp(b, .5), half: new Vector3(thick / 2, along.length() / 2, thick / 2), turn: new Quaternion().setFromUnitVectors(UP, along.normalize()), surface };
};

export const orchards: Place = {
  surfaces,
  name: "orchards",
  // The deck runs a little further west, but the hill beyond it keeps its houses where they are.
  area: [-98, -43, -30, 90],
  weather: "harvest",
  shadowless: ["orchards-post", "orchards-rail", "orchards-vine", "orchards-rim", "orchards-hedge"],
  views: {
    eye: { stand: [-71.4, 40, 14.5], yaw: .27, pitch: .04, weather: "harvest", at: 1.45, fov: 57 },
    wide: { stand: [-51.1, 43.6, 21.6], yaw: .6, pitch: -.24, weather: "harvest", at: 7.7 },
  },
  shapes: {
    "orchards-shed": shed,
    "orchards-picking": [part("wood", 0, 1.3, -.37, .68, 2.7, .09, -.277)],
    "orchards-apiary": [0, 1, 2].map((i) => part("wood", i * .91, .54, -.12 * i, .62, 1.08, .61)),
    "orchards-bin": [part("wood", 0, .4, 0, 1.2, .8, .8)],
    "orchards-fan": [part("steel", 0, 5, 0, 1.25, 10, 1.25)],
    "orchards-frame": [
      part("girder", 0, 4.4, 0, 1.75, .3, .3, 0),
    ],
    "orchards-receiver": [part("girder", 0, 2.3, -.6, .95, 3.9, .95), part("steel", 0, 3.7, 0, 1.3, .94, .94)],
  },
  houses: [-112, -44, -112, 90],
  movers: [trolley],
  layOut(tools) {
    const { build, trim, solid, put, place, mark, light, hold } = tools;
    // Below lies a quarter of low houses in pale brick, open enough for the sun to reach its streets.
    const roofed = (add: typeof build): typeof build => (surface, ...boxes) => add(surface === "slates" ? "orchards_roof" : surface, ...boxes);
    const nursery = placeAt(GATE.foot[0], GATE.foot[1]);
    buildHouses({ ...tools, build: roofed(build), trim: roofed(trim) }, TOWN.filter(([x, z]) => !nursery || x !== GATE.foot[0] || z !== GATE.foot[1]).map(([x, z, wide, deep, storeys]) => boxAt(x, GROUND + .8 + 3.2 * storeys, z, wide, 60, deep)), "brick_pale");
    for (const [x, z, scale] of GREEN) put("tree", { x, y: GROUND, z, turn: x * 7, scale });

    build("orchards_concrete", boxAt(-89, 39.83, 1, 42, 2.43, 46));
    trim("concrete", boxAt(-89, 39.99, 1, 42, .16, 46));
    solid.push(boxAt(-89, 40, 1, 42, .17, 46, "terrace"));
    /** A concrete pier under a deck. Half a vault sweeps up from it on both sides and meets the next one after 8 m. */
    const pillar = (x: number, top: number, z: number, scale = 1) => {
      put("orchards-pier", { x, y: top, z, scale });
      const foot = top - 12 * scale;
      build("cast", boxAt(x, foot, z, 4.4 * scale, foot - GROUND, 3.2 * scale));
      const side = x + 2.2 * scale;
      trim("orchards_enamel", boxAt(side + .14, foot - .01, z - .65, .21, foot - GROUND, .21));
      for (let y = foot; y > GROUND; y -= 4) {
        trim("orchards_steel", boxAt(side + .14, y, z - .65, .3, .15, .3));
        mark(RUNOFF, side, y - 1.35, z - .65, 1.1, 2.7, Math.PI / 2);
      }
      if (scale === 1) put("orchards-creeper", { x: side, y: foot, z: z - .95, turn: Math.PI / 2 });
      const bend = (t: number) => 1 - Math.sqrt(1 - Math.max(0, t) ** 2);
      const block = (out: number, wide: number, from: number, to: number) => {
        const across = 4.4 + 4.6 * bend(1 - (from + to) / 12);
        solid.push(boxAt(x, top - from * scale, z + out * scale, across * scale, (to - from) * scale, wide * scale, "boards"));
      };
      for (let i = 0; i < 6; i++) block(0, 3.2, i * 2, i * 2 + 2);
      for (let i = 0; i < 7; i++) {
        const out = 1.6 + 6.4 * (i + .5) / 7, low = .5 + 11.5 * bend((out - 1.6) / 6.4 * -1 + 1);
        for (const s of [-1, 1]) for (let from = 0; from < low; from += 3) block(s * out, 6.4 / 7, from, Math.min(low, from + 3));
      }
    };
    for (const x of [-105, -89, -73]) for (const z of [-15, 1, 17]) pillar(x, 37.4, z);
    // Guard the edge except for the jump towards the line and the steps to the cistern.
    const fence = (x: number, z: number, dx: number, dz: number, y = 40, drains = true) => {
      const length = Math.hypot(dx, dz);
      const n = Math.round(length / 2);
      const turn = dx ? 0 : Math.PI / 2;
      for (let i = 0; i <= n; i++) {
        const a = x + dx * i / n, b = z + dz * i / n;
        place("orchards-post", matrixAt({ x: a, y, z: b, turn }));
        if (i < n) place("orchards-rail", matrixAt({ x: a + dx / n / 2, y, z: b + dz / n / 2, turn }).scale(new Vector3(length / n / 2, 1, 1)));
        if (drains && i % 4 === 2) {
          const out = dx ? (z < 0 ? Math.PI : 0) : Math.sign(x + 89) * Math.PI / 2;
          mark(RUNOFF, a + .2 * Math.sin(out), 38.85, b + .2 * Math.cos(out), 1.18, 2.3, out);
          mark(GRATE, a - .26 * Math.sin(out), 40, b - .26 * Math.cos(out), .38, .38, 0, true);
        }
      }
      solid.push(boxAt(x + dx / 2, y + 1.1, z + dz / 2, dx || .08, 1.1, dz || .08, "steel"));
    };
    if (nursery) {
      const [west, east] = [GATE.x - GATE.wide / 2, GATE.x + GATE.wide / 2];
      fence(-109.8, -21.8, west + 109.8, 0);
      fence(east, -21.8, -68.2 - east, 0);
    } else fence(-109.8, -21.8, 41.6, 0);
    fence(-109.8, 23.8, 41.6, 0);
    fence(-109.8, -21.8, 0, 45.6);
    fence(-68.2, -21.8, 0, 3.8);
    fence(-68.2, -13, 0, 35.2);

    // The gardeners' way down to the valley, on the pier below the gap in the railing. One flight climbs the pier to a landing at the head of the drain,
    // where they rod it clear. The next stands on the landing and passes the edge of the deck, which reaches out further than the pier.
    {
      const face = -70.8, z = -15, top = 24.4, edge = -66.7, [north, south] = [z - 2.2, z + .2];
      const flight = (x: number, z: number, wall: number, from: number, to: number, land: Vector3) => {
        const foot = new Vector3(x, from + .32, z), spacing = .34, rungCount = Math.floor((to + .9 - foot.y) / spacing) + 1;
        for (const s of [-1, 1]) trim("orchards_steel", boxAt(x, to + 1.1, z + s * .3, .053, to + 1.1 - from, .053));
        for (let i = 0; i < rungCount; i++) trim("orchards_steel", boxAt(x, foot.y + i * spacing + .02, z, .04, .04, .6));
        ladders.push({ foot, out: new Vector3(1, 0, 0), lean: 0, spacing, rungCount, land, crest: to + .1 });
        /** Holds both sides of the ladder to the wall behind it. */
        return (y: number, back = wall) => { for (const s of [-1, 1]) trim("orchards_steel", boxAt((back + x) / 2, y, z + s * .3, x - back, .06, .06)); };
      };
      const lower = flight(face + .21, z + .635, face, GROUND, top, new Vector3(face + .8, top, z - .3));
      for (let y = GROUND + 1; y < top; y += 3) lower(y);
      const upper = flight(-67.86, z - 1.6, -68, top, 40, new Vector3(-68.7, 40, z - 1.6));
      for (const y of [37.7, 39.6]) upper(y);
      upper(31, face);

      build("grating", boxAt((face + edge) / 2, top, (north + south) / 2, edge - face, .06, south - north));
      for (const x of [face + .06, -69.2, -67.86, edge - .06]) trim("orchards_steel", boxAt(x, top - .06, (north + south) / 2, .1, .12, south - north));
      for (const b of [z - 1.4, z]) {
        build("orchards_steel", boxAt((face + edge) / 2, top - .18, b, edge - face, .2, .12), strut(new Vector3(face, top - 3.2, b), new Vector3(edge - .8, top - .3, b), .14, "orchards_steel"));
        for (const y of [top - .08, top - 3]) trim("orchards_steel", boxAt(face + .02, y, b, .06, .44, .34));
      }
      fence(face + .1, north + .06, edge - face - .16, 0, top, false);
      fence(edge - .06, north + .06, 0, south - north - .12, top, false);
      // Open where the lower flight arrives.
      fence(face + 1.1, south - .06, edge - face - 1.16, 0, top, false);
      // The drain comes out of the vault into a hopper.
      build("orchards_enamel", boxAt(face + .2, top + 1.3, z - .65, .4, .5, .4));
    }

    // Low citrus grows in a trough hung outside the railing.
    for (const hedge of hedges) put("orchards-hedge", hedge);
    build("orchards_concrete", boxAt(-67.35, 39.72, 13.6, 1.1, .9, 17.4));
    trim("orchards_soil", boxAt(-67.35, 39.74, 13.6, .86, .06, 17.1));
    for (const [x, y, z, turn] of [
      [-67.98, 39.6, -20, 1], [-67.98, 39.6, -10.4, 1], [-67.98, 39.6, -3.2, 1], [-67.98, 39.6, 2.6, 1], [-66.79, 39.6, 9, 1], [-66.79, 39.6, 18.4, 1],
      [-51.42, 41.7, 6.6, -1], [-51.42, 41.7, 5.1, -1], [-51.42, 41.7, 1.1, -1], [-51.42, 41.7, -3.7, -1],
    ]) put("orchards-vine", { x, y, z, turn: turn * Math.PI / 2 });
    for (const [x, z] of [[-50.6, 9.02], [-49.2, 9.02], [-46, 9.02]]) put("orchards-vine", { x, y: 41.7, z });

    // The landing. A goods train waits below for the bins, and a ladder leads down to it.
    {
      const { x, top, z, wide, deep } = LANDING;
      build("orchards_concrete", boxAt(x, top - .1, z, wide, 2.2, deep));
      build("orchards_stone", boxAt(x, top, z, wide + .08, .12, deep + .08));
      for (const s of [-1, 1]) {
        pillar(x, top - 2.3, z + s * 4, .5);
        fence(x - wide / 2 + .2, z + s * (deep / 2 - .2), wide - .4, 0, top, false);
      }
      fence(x - wide / 2 + .2, z - deep / 2 + .2, 0, deep - .4, top, false);
      fence(x + wide / 2 - .2, z - deep / 2 + .2, 0, 6.6, top, false);
      fence(x + wide / 2 - .2, z + .6, 0, deep / 2 - .8, top, false);
      const side = x + wide / 2 + .1;
      for (const s of [-1, 1]) trim("orchards_steel", boxAt(side, top + 1.1, z - .4 + s * .3, .06, top - GROUND, .06));
      const foot = new Vector3(side, GROUND + 0.4, z - 0.4);
      const spacing = 0.5;
      const rungCount = Math.ceil((top - foot.y) / spacing);
      for (let i = 0; i < rungCount; i++) trim("orchards_steel", boxAt(side, foot.y + i * spacing, foot.z, .04, .04, .6));
      // The fence is open where it arrives.
      ladders.push({ foot, out: new Vector3(1, 0, 0), lean: 0, spacing, rungCount, land: new Vector3(x + wide / 2 - 0.6, top, z - 0.4), crest: top + 0.1 });
      for (const [a, b, turn] of [[-45.4, -4.4, .3], [-44.4, -3.1, -.5]]) put("orchards-bin", { x: a, y: top, z: b, turn });
      for (const at of [-4.5, 2, 6]) mark(RUNOFF, x - wide / 2, top - 1.4, at, 1.6, 2.2, -Math.PI / 2);
    }

    // The cistern. Its main runs down along the steps to the beds.
    {
      const { x, top, z, wide } = CISTERN;
      const [west, south] = [x - wide / 2, z + wide / 2];
      pillar(x, top - 3.5, z, .33);
      build("boards", boxAt(x, top - 3.2, z, wide + .5, .4, wide + .5));
      build("corrugated", boxAt(x, top - .1, z, wide - .1, 3.1, wide - .1));
      build("orchards_timber", boxAt(x, top, z, wide, .14, wide));
      for (const y of [top - 3, top - 1.8, top - .6]) trim("orchards_steel", boxAt(x, y, z, wide, .09, wide));
      fence(x + wide / 2 - .1, z - wide / 2 + .1, 0, wide - .2, top, false);
      fence(west + .1, south - .1, wide - .2, 0, top, false);
      // A trough of citrus guards the two sides towards the valley.
      build("orchards_concrete", boxAt(west - .85, top - 1.7, z - 2.6, 1.7, .8, 2.4), boxAt(x, top - .75, z - wide / 2 - .5, wide, .8, 1));
      trim("orchards_soil", boxAt(west - .85, top - 1.68, z - 2.6, 1.45, .06, 2.15), boxAt(x, top - .73, z - wide / 2 - .5, wide - .24, .06, .76));
      for (const b of [z - 3.4, z - 1.8]) trim("orchards_steel", boxAt(west - .1, top - 2.5, b, 3.2, .16, .16));
      const foot = new Vector3(-68.3, 40, 0), head = new Vector3(west, top, z - .55);
      foot.z = head.z;
      const run = head.x - foot.x, slope = Math.atan2(top - 40, run), long = Math.hypot(run, top - 40);
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), slope);
      const tilted = (up: number, across: number, high: number, deep: number) => ({
        center: foot.clone().lerp(head, .5).add(new Vector3(0, up - high / 2, across).applyQuaternion(turn)), half: new Vector3(long / 2, high / 2, deep / 2), turn, surface: "stair",
      });
      solid.push(tilted(0, 0, .3, 1.5));
      for (const s of [-1, 1]) {
        trim("orchards_enamel", tilted(.05, s * .78, .36, .08));
        trim("orchards_steel", tilted(1.05, s * .78, .06, .06), tilted(.55, s * .78, .04, .04));
        solid.push({ ...tilted(1.05, s * .78, 1, .08), surface: "steel" });
        for (let i = 0; i <= 8; i++) trim("orchards_steel", boxAt(foot.x + run * i / 8, 41 + (top - 40) * i / 8, foot.z + s * .78, .06, 1.05, .06));
      }
      for (let i = 0; i < 40; i++) trim("orchards_steel", boxAt(foot.x + run * (i + .5) / 40, 40 + (top - 40) * (i + .75) / 40, foot.z, .33, .05, 1.5));
      trim("orchards_concrete", tilted(-.4, -.5, .34, .34));
    }

    // Lift house directly above the west shaft.
    build("concrete", boxAt(-103, 43.2, -15, 4, 3.2, 4));
    build("zinc", boxAt(-103, 43.4, -15, 4.4, .2, 4.4));
    for (const y of [GROUND, 40]) {
      build("steel", boxAt(-103, y + 2.6, -12.95, 2.8, 2.6, .1));
      for (const s of [-1, 1]) trim("corrugated", boxAt(-103 + s * .64, y + 2.45, -12.88, 1.25, 2.45, .08));
      mark(CITRUS, -103, y + 2.87, -13, .45, .45);
    }

    const mast = { x: -94, y: 40, z: 3, turn: .38 };
    put("orchards-fan", mast);
    const fan = matrixAt(mast);
    // The two lower ribs bow back towards the valley. They give Pom a high catch from the next terrace.
    const rib = (side: number) => Array.from({ length: 11 }, (_, i) => new Vector3(side * 2.176 * i, 9.87, -3 * (i / 10) ** 2).applyMatrix4(fan));
    hold(...rib(1));
    holdRib(tools, rib(-1));
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) {
      const r = (i + .5) / 22;
      const high = 18 * Math.sqrt(1 - r * r);
      solid.push(part("steel", s * (i + .5), 10 + high / 2, -1.5 * (1 + r * r), 1, high, .36, -Math.atan(3 * (1 - r * r) / high))(fan));
    }
    build("concrete", boxAt(-94, 40.95, 3, 3.3, .95, 3.3));
    for (let i = 0; i < 4; i++) {
      const a = .38 + (i + .5) * Math.PI / 2;
      const x = -94 + Math.cos(a) * 7, z = 3 - Math.sin(a) * 7;
      solid.push(strut(new Vector3(x, 41, z), new Vector3(-94, 48.9, 3), .19, "steel"));
      build("concrete", boxAt(x, 40.8, z, 1.55, .8, 1.55));
      mark(RUST, x, 40.39, z + .775, .66, .78);
    }
    for (const [x, z, length] of beds) {
      const end = z + length / 2;
      put("orchards-valve", { x: x + .68, y: 40.7, z: end - .31 });
      trim("orchards_enamel", boxAt(x + .68, 40.745, z, .045, .045, length - .54));
      for (const s of [-1, 1]) trim("limestone", boxAt(x + s * 1.29, 40.012, z, .18, .03, length + .36), boxAt(x, 40.012, z + s * (length / 2 + .09), 2.4, .03, .18));
      build("orchards_concrete", boxAt(x, 40.67, z, 2.4, 1.27, length));
      trim("orchards_soil", boxAt(x, 40.7, z, 2.1, .06, length - .3));
      for (const s of [-1, 1]) {
        build("orchards_concrete", boxAt(x + s * 1.12, 40.8, z, .16, .14, length), boxAt(x, 40.8, z + s * (length / 2 - .08), 2.08, .14, .16));
        // The beds spill over where the rim has sunk, so the stains come as they please.
        for (let i = .7 + 1.5 * spill(); i < length - .6; i += .9 + 3.4 * spill()) {
          const high = .22 + .6 * spill() ** 1.4;
          mark(RUNOFF, x + s * 1.2, 40.8 - high / 2, z - length / 2 + i, .28 + .85 * spill(), high, s * Math.PI / 2);
        }
      }
      mark(MOSS, x + .55, 40.47, z + length / 2, 1.1, .62);
    }
    for (const [x, z, length] of beds) {
      for (let at = 1.2; at < length - 1; at += 3.7) put("orchards-rim", { x: x + 1.2, y: 40.8, z: z - length / 2 + at, turn: Math.PI / 2 });
    }
    put("orchards-apiary", { x: -102, y: 40, z: -20.4 });
    for (const [x, z] of [[-82, 18.1], [-92, -6.3], [-101, 19.7]]) put("orchards-picking", { x, y: 40, z });
    for (const x of [-97, -92, -87]) {
      for (const z of [-17.8, -13, -8.4]) trim("orchards_timber", boxAt(x - .74, 42.47, z, .074, 1.8, .074));
      for (const y of [41.3, 41.83, 42.38]) trim("orchards_steel", boxAt(x - .74, y, -13.1, .017, .017, 9.45));
    }
    for (const { felled, ...spot } of stands) if (felled) put("orchards-stump", { ...spot, turn: spot.z > 0 ? 0 : Math.PI, scale: 1 });
    for (const tree of trees) solid.push(part("wood", 0, .75, 0, .24, 1.5, .24)(matrixAt(tree)));

    put("orchards-shed", { x: -79, y: 40, z: .5 });
    for (const [x, z] of [[-75.4, 4.4], [-79, -.3], [-75.4, -1.5]]) light(x, 42.48, z, 6, AMBER, .84);
    build("wood", boxAt(-78, 41, -.5, 5, .16, 1.2));
    for (const x of [-80.2, -75.8]) for (const z of [-1, 0]) build("wood", boxAt(x, 40.86, z, .13, .86, .13));
    for (const [x, y, z, turn] of [
      [-79, 41, -.5, 0], [-77.65, 41, -.5, .04], [-83.8, 40, 2, 1.5], [-76, 40, -2.9, 0],
      [-76, 40, 4.15, -.08], 
    ]) put("orchards-bin", { x, y, z, turn });
    for (const [x, z, turn] of [[-70.95, 5.5, -.12], [-69.4, 4.7, -.3]]) put("orchards-bin", { x, y: 40, z, turn, scale: 1.2 });

    put("orchards-frame", { x: start.x, y: 40, z: start.z });
    for (const s of [-1, 1]) {
      const foot = new Vector3(start.x + s * 1.6, 40.8, start.z - s * 1.2 + .7);
      const { x, z } = foot;
      const top = sheave(-s * .5);
      solid.push(boxAt(x, 40.8, z, 1.2, .8, 1.2, "concrete"), strut(foot, top, .6, "girder"));
      solid.push({ center: top, half: new Vector3(.36, .55, .55), turn: new Quaternion().setFromAxisAngle(UP, heading), surface: "steel" });
      const weight = top.clone().addScaledVector(onward, -DROP);
      solid.push(boxAt(weight.x, 41.05, weight.z, .5, .6, .5, "steel"));
    }
    put("orchards-receiver", { x: end.x, y: 42, z: end.z, turn: heading });
    const base = end.clone().add(new Vector3(-Math.sin(heading), 0, -Math.cos(heading)).multiplyScalar(.6));
    build("orchards_concrete", boxAt(base.x, 42.5, base.z, 1.7, .5, 1.7));
    hold(feeder(0, -.8).setY(44.66), feeder(0, .8).setY(44.66));
  },
};
