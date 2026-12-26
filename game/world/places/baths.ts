// The baths: a swimming pool with a glass floor that spans the street like a bridge, between two stone bathhouses.
import { Matrix4, Quaternion, Vector3 } from "three";
import { AMBER, PALE, boxAt, random } from "../place";
import { GROUND, STREET } from "../level";
import { type Shape, part } from "../shapes";
import type { Place } from "./index";

/** The models share one frame. Its origin lies on the street under the front of the pool, with the sea ahead. */
const [X, Z] = [100, -266];
/** Where the balcony of the east bathhouse bulges out from: its middle and its floor in that frame. */
const BALCONY = { x: 12.35, y: 6.05, n: -4.55, wide: 2.37 };
/** Where the water is: x from and to, then z from and to. */
export const POOL = [X - 8, X + 11, Z - 31, Z];
export const GLASS = STREET + 7.9;
export const WATER_TOP = STREET + 10.4;
export const DECK = STREET + 10.95;
export const BALCONY_FLOOR = STREET + BALCONY.y;
/** The ropes between the lanes, by z. */
export const ROPES = Array.from({ length: 11 }, (_, i) => Z - 2.4 - i * 2.62);
const ARCHES = [0.28, 6.2, 12.4, 18.6, 24.8, 30.72];
/** Where the upper walk ends towards the pool. */
const SQUARE = -19.5;
/** The upper walk that Pim comes in by, and the lane from the lower city that leads up to it. */
const WALK = STREET + 1.36;

/** A solid part of a model, given by where it begins and ends: x, then up, then towards the sea. */
const solid = (surface: string, x0: number, x1: number, y0: number, y1: number, n0: number, n1: number): Shape =>
  part(surface, (x0 + x1) / 2, (y0 + y1) / 2, -(n0 + n1) / 2, x1 - x0, y1 - y0, n1 - n0);

/** A slab that leans from one edge up to another, each given by its two ends in x, up and n. It holds Pim on the side that faces up. */
function leaning(surface: string, [a, b]: number[][], [c, d]: number[][], thick = 1): Shape {
  const at = ([x, y, n]: number[]) => new Vector3(x, y, -n);
  const along = at(b).sub(at(a)).normalize();
  const low = at(a).add(at(b)).divideScalar(2);
  const high = at(c).add(at(d)).divideScalar(2);
  const up = high.clone().sub(low);
  up.addScaledVector(along, -up.dot(along));
  const out = up.clone().cross(along).normalize();
  if (out.y < 0) out.negate();
  const own = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, out, along.clone().cross(out)));
  const wide = (at(a).distanceTo(at(b)) + at(c).distanceTo(at(d))) / 2;
  const middle = low.add(high).divideScalar(2).addScaledVector(out, -thick / 2);
  return (place) => ({ center: middle.clone().applyMatrix4(place), half: new Vector3(wide / 2, thick / 2, up.length() / 2), turn: new Quaternion().setFromRotationMatrix(place).multiply(own), surface });
}
/** A roof that rises from its eaves to a smaller flat top. Both are given by their corners in x and n. Rows of slabs follow the hips. */
function roof(eaves: number[][], low: number, top: number[][], high: number): Shape[] {
  const ROWS = 8;
  const sides = eaves.flatMap((_, i) => {
    const corner = (k: number, t: number) => [0, 1].map((axis) => eaves[k][axis] + (top[k][axis] - eaves[k][axis]) * t);
    const edge = (t: number) => [i, (i + 1) % eaves.length].map((k) => corner(k, t)).map(([x, n]) => [x, low + (high - low) * t, n]);
    return Array.from({ length: ROWS }, (_, row) => leaning("copper", edge(row / ROWS), edge((row + 1) / ROWS)));
  });
  const [xs, ns] = [0, 1].map((axis) => top.map((corner) => corner[axis]));
  return [...sides, solid("copper", Math.min(...xs), Math.max(...xs), high - 1, high, Math.min(...ns), Math.max(...ns))];
}
/** It has to match `hip_roof` in `models/places/baths.py`. */
function hipRoof(x0: number, x1: number, n0: number, n1: number, low: number, rise: number, over: number) {
  const run = (Math.min(x1 - x0, n1 - n0) / 2 + over) * 0.92;
  const corners = (r: number) => [[x0 - over + r, n0 - over + r], [x1 + over - r, n0 - over + r], [x1 + over - r, n1 + over - r], [x0 - over + r, n1 + over - r]];
  return roof(corners(0), low, corners(run), low + rise);
}
const awning = (x: number, n0: number, n1: number, high: number, low: number, out: number) => leaning("awning", [[x + out, low, n0], [x + out, low, n1]], [[x, high, n0], [x, high, n1]], 0.2);
/** The shops beyond the pool: where each begins and ends, and how high its wall is. They have to match `shops` in `models/places/baths.py`. */
const SHOPS = [{ from: 32.2, to: 41.2, high: 10.6 }, { from: 41.4, to: 49.4, high: 13.6, gable: true, hood: true }, { from: 49.6, to: 59, high: 11, hood: true }, { from: 59.2, to: 66.4, high: 14.2, gable: true, hood: true }, { from: 66.6, to: 76, high: 10.8, hood: true }];

export const baths: Place = {
  name: "baths",
  area: [56, 116, -408, -225],
  views: {
    wide: { stand: [X - 0.6, WALK, Z + 24.2], yaw: -0.03, pitch: 0.14, weather: "clear" },
    eye: { stand: [X - 3.6, STREET, Z + 3.5], yaw: -0.076, pitch: 0.29, weather: "clear" },
  },
  weather: "clear",
  floors: [
    // The railway's piers stand on the roof of the west wing and among the shops.
    boxAt(X - 12, DECK, Z - 15.5, 8, 11, 31),
    boxAt(X - 13, STREET + 10.6, Z - 54, 10, 11, 44),
    boxAt(82, WALK, -237, 36, 2, 24),
  ],
  shapes: {
    "baths-pool": [
      // Pim wades: the eyes stay above the water, and the rim is within reach.
      solid("pool", -8, 11, 7.35, 9.2, 0, 31),
      solid("steel", -8, 11, 7.35, 10.7, -0.1, 0.2),
      solid("steel", -8, 11, 7.35, 10.7, 30.8, 31.1),
    ],
    // The feet of an arch, as steps up to the flat middle.
    "baths-arch": [[-7.9, -6.4, 4.25, 7.3], [-6.4, -4.4, 5.9, 7.3], [7.4, 9.4, 5.9, 7.3], [9.4, 10.9, 4.25, 7.3]].map(([a, b, low, high]) => solid("steel", a, b, low, high, -0.27, 0.27)),
    "baths-front": [[-7.9, -6.4, 4.25, 7.3], [-6.4, -4.4, 5.4, 7.3], [-4.4, 7.4, 6, 7.3], [7.4, 9.4, 5.4, 7.3], [9.4, 10.9, 4.25, 7.3]].map(([a, b, low, high]) => solid("steel", a, b, low, high, -0.3, 0.3)),
    "baths-deck": [
      solid("limestone", -9.6, 12.4, 10.75, 10.95, -0.3, 1.25),
      solid("limestone", -9.6, 12.4, 10.75, 10.95, 29.75, 31.3),
      solid("limestone", -9.6, -7.95, 7.9, 10.95, 1.25, 29.75),
      solid("limestone", 10.95, 12.4, 7.9, 10.95, 1.25, 29.75),
      solid("steel", -8, 11, 10.95, 12.05, -0.2, -0.1),
      solid("steel", -8, 11, 10.95, 12.05, 31.1, 31.2),
    ],
    "baths-passage": [
      solid("dressed", -8.6, -8, 0, 7.9, 0, 31),
      solid("dressed", 11, 11.6, 0, 7.9, 0, 31),
      ...ARCHES.flatMap((n) => {
        const y = Math.min(Math.max(n, 0.62), 30.38);
        return [solid("dressed", -8, -7, 0, 4.25, y - 0.65, y + 0.65), solid("dressed", 10, 11, 0, 4.25, y - 0.65, y + 0.65)];
      }),
    ],
    "baths-main": [solid("ceramic", -30, -8.5, 8.35, 10.3, -10.5, -8.6), solid("ceramic", -10.4, -8.6, 8.35, 10.3, -9.6, 0), solid("ceramic", -10.4, -8.6, 5.5, 8.4, -2, 0)],
    "baths-west": [
      solid("dressed", -30, -10.7, 0, 11.7, -8.2, -0.1),
      solid("dressed", -10.7, -8, 0, 5.5, -1.75, 0),
      solid("dressed", -10.8, -8, 5.5, 12, -0.9, 0),
      awning(-10.65, -7.05, -1.95, 5.65, 3.55, 2.5),
      ...hipRoof(-30, -10.6, -8.3, 9, 11.72, 3, 0.45),
    ],
    "baths-east": [
      solid("dressed", 11, 21.5, 0, 12.1, -2.6, 0),
      solid("dressed", 13.4, 21.5, 0, 12.1, -5.4, -2.6),
      (place) => ({ ...solid("dressed", 11.12, 14.8, 0, 12.1, -4.35, -2.35)(place), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -0.862) }),
      solid("dressed", 12.95, 14.75, 0, 4.9, -6.15, -5.2),
      solid("dressed", 10.9, 13.5, 10.95, 12.8, -1.8, 2.9),
      ...roof([[10.5, 0.3], [10.5, -2.8], [13.2, -5.9], [21.9, -5.9], [21.9, 0.3]], 12.14, [[15.2, -1.2], [15.2, -2.6], [15.9, -3.3], [18.5, -3.3], [18.5, -1.2]], 14.4),
      // The balcony is round. Two boxes over each other come close enough.
      solid("limestone", 10.3, 13.4, 5.45, 6.05, -6.6, -2.8),
      solid("limestone", 11.2, 14.4, 5.45, 6.05, -7.0, -4),
      ...Array.from({ length: 8 }, (_, i): Shape => (place) => {
        const a = -3.87 + i * 0.386;
        const { x, y, n } = BALCONY;
        // Thicker than it looks, inwards, so that a hand finds the rail before it finds the floor.
        const wide = BALCONY.wide - 0.14;
        return { ...part("steel", x + Math.cos(a) * wide, y + 0.56, -(n + Math.sin(a) * wide), 0.36, 1.12, 0.94)(place), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), a) };
      }),
    ],
    "baths-planting": [solid("dressed", -14.6, -8.2, 0, 1.6, -12.1, -10.9)],
    "baths-approach": [solid("limestone", -36, 1.1, 0, 2.2, SQUARE - 0.75, SQUARE + 0.05)],
    "baths-shops": SHOPS.flatMap(({ from, to, high, gable, hood }) => {
      const [middle, long] = [(from + to) / 2, to - from];
      const ridge = [[-18, high + 3.3, middle], [-7.7, high + 3.3, middle]];
      return [
        solid("dressed", -18, -8, 0, high + 0.45, from, to),
        solid("brick", -11.4, -10.6, high, high + 4, from + long * 0.2 - 0.45, from + long * 0.2 + 0.45),
        ...(gable ? [from, to].map((n) => leaning("copper", [[-18, high + 0.4, n], [-7.7, high + 0.4, n]], ridge)) : hipRoof(-18, -8, from, to, high + 0.5, 2, 0.3)),
        ...(hood ? [awning(-7.95, from + long * 0.08, to - long * 0.08, 4, 2.95, 1.7)] : []),
      ];
    }),
    "baths-pot": [solid("stone", -0.45, 0.45, 0, 1.16, -0.45, 0.45)],
    "baths-retaining": [
      // The wall climbs a little on its way to the sea.
      ...[31, 43, 55, 67].map((n) => solid("boards", 10.9, 11.9, 0, 6.02 + 0.02 * (n - 31), n, n + 12)),
       solid("dressed", 14.1, 14.9, 0, 4.1, -40, -5.4),
      solid("dressed", 17.5, 18.4, 0, 8, -40, -5.4),
    ],
    "baths-hut": [solid("dressed", -2.7, 2.7, 0, 8.8, -2.7, 2.7), ...hipRoof(-2.6, 2.6, -2.6, 2.6, 8.85, 1.5, 0.35)],
    "baths-casing": [solid("steel", -1.55, 1.55, 0, 24.6, -1.55, 1.55)],
  },
  layOut({ build, trim, put, gather, solid: solids, hold, light, vents }) {
    const roll = random(61);
    const here = { x: X, y: STREET, z: Z };
    /** A box in the frame of the models. */
    const box = (surface: string, x0: number, x1: number, y0: number, y1: number, n0: number, n1: number) =>
      build(surface, boxAt(X + (x0 + x1) / 2, STREET + y1, Z - (n0 + n1) / 2, x1 - x0, y1 - y0, n1 - n0));
    for (const name of ["pool", "deck", "passage", "main", "west", "east", "planting", "approach", "shops", "retaining"]) put(`baths-${name}`, here);
    ARCHES.forEach((n, i) => put(i ? "baths-arch" : "baths-front", { ...here, z: Z - n }));
    put("baths-end", here);
    put("baths-end", { x: X + 3, y: STREET, z: Z - 31, turn: Math.PI });

    // The street, the upper walk behind its wall, and a ramp down beside it.
    box("flagged", -12, 15, -2.2, 0, -41, 79);
    box("flagged", -36, 1.1, -2, 1.36, -41, SQUARE - 0.5);
    // Steps come up to it from the lane between the houses. Pim runs on a slope just under their edges.
    const [low, high] = [GROUND - STREET, WALK - STREET];
    const count = 20;
    for (let k = 0; k < count; k++) trim("limestone", boxAt(X - 43.5 + (k + 0.5) * (7.5 / count), GROUND + ((k + 1) * (high - low)) / count, -239.5, 7.5 / count, 0.17, 5.6));
    const slope = Math.atan2(high - low, 7.5);
    const ramp = { center: new Vector3(X - 39.75, (GROUND + WALK) / 2, -239.5).add(new Vector3(Math.sin(slope), -Math.cos(slope), 0).multiplyScalar(0.45)), half: new Vector3(Math.hypot(high - low, 7.5) / 2, 0.42, 2.75), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), slope), surface: "stair" };
    trim("dressed", ramp);
    solids.push(ramp);
    for (const n of [-23.55, -29.45]) box("dressed", -43.5, -36, low, 2.4, n - 0.2, n + 0.2);
    // The court at the top: a wall at its back, trees in stone troughs, and places to sit.
    box("dressed", -36, 14, -2, 2.5, -41, -40.5);
    box("coping", -36, 14, 2.5, 2.62, -41.1, -40.4);
    for (const [x, n, size] of [[-29, -34, 1.1], [-20.5, -33.5, 1.25], [-9.5, -36.5, 1.15]] as const) {
      box("dressed", x - 1.2, x + 1.2, 1.3, 2.05, n - 1.2, n + 1.2);
      box("coping", x - 1.32, x + 1.32, 2.05, 2.15, n - 1.32, n + 1.32);
      put("tree", { x: X + x, y: STREET + 2.1, z: Z - n, turn: x, scale: size });
    }
    for (const [x, n, turn] of [[-26.5, -39.9, 0], [-19.5, -39.8, 0], [-15.5, -24.6, Math.PI]] as const) put("bench", { x: X + x, y: WALK, z: Z - n, turn });
    for (const [x, n] of [[-19, -25], [-3.5, -38.5]] as const) {
      put("street-lamp", { x: X + x, y: WALK, z: Z - n });
      light(X + x + 0.9, WALK + 4.7, Z - n, 14, PALE, 0.8);
    }
    gather(X - 25, WALK, Z + 36);
    gather(X + 7, STREET, Z - 47);
    // Broad steps go down from the walk to the street.
    for (let k = 1; k < 5; k++) box("limestone", 1.1 + (k - 1) * 0.5, 1.1 + k * 0.5, -0.2, 1.36 - k * 0.27, -40, SQUARE - 1.5);
    box("flagged", -44, -12, -2.2, 0, SQUARE - 0.5, 0);
    // The back rooms of the west bathhouse, under the same roof.
    box("dressed", -30, -16, 0, 11.1, -0.2, 9);
    // The west wing carries the railway's pier on its roof, and the east wing leans on the hill.
    box("dressed", -16, -9.3, 0, 10.75, 0, 31);
    box("dressed", 12.3, 16, 0, 10.75, 0, 31);
    box("limestone", -16, -9.6, 10.75, 10.95, 0, 31);
    box("limestone", 12.4, 16, 10.75, 10.95, 0, 31);
    box("dressed", -16.3, -15.9, 0, 11.9, 0, 31);
    // Earth behind the walls of the garden.
    box("soil", 14.8, 17.6, 0, 3.8, -40, -5.4);
    box("soil", 18.3, 26, 0, 7.7, -40, -5.4);
    box("soil", 11.7, 20, 0, 5.4, 31, 79);

    // Plates and rivets around the railway's pier.
    put("baths-casing", { x: 87.1, y: DECK, z: -273, turn: 0.05 });
    put("baths-hut", { x: X - 12.6, y: DECK, z: Z - 14.5 });
    // Brick houses behind the west bathhouse, each with a roof of its own.
    for (const [surface, x, top, z, wide, deep, roof, turn] of [["facade", 61, 16, -280, 10, 11, "roof-top", 0], ["facade", 69, 5, -294, 13, 14, "roof-gable", Math.PI / 2], ["facade_ochre", 64, -6, -312, 15, 18, "roof-gable", Math.PI / 2], ["facade", 75, -9, -328, 12, 16, "roof-saw", 0], ["facade_plaster", 63, -11, -334, 11, 14, "roof-top", 0]] as const) {
      build(surface, boxAt(x, top, z, wide, top - STREET + 2, deep));
      build("slab", boxAt(x, top + 0.02, z, wide + 0.7, 0.45, deep + 0.7));
      put(roof, { x, y: top, z, turn, scale: Math.min(turn ? deep / 18 : wide / 18, turn ? wide / 21 : deep / 21) });
    }

    // The street goes on as an avenue between houses and trees. Where it bends towards the quay, more houses close the view.
    box("flagged", -12, 26, -2.2, -0.02, 79, 141);
    for (const [surface, x, n, wide, long, high, roof] of [
      ["facade_plaster", -13.5, 84.5, 13, 13, 11, "roof-gable"], ["facade_ochre", -13.5, 99, 13, 14, 14, "roof-top"], ["facade_plaster", -13.5, 115, 13, 16, 12, "roof-gable"],
      ["facade_plaster", -7, 133, 13, 14, 15, "roof-gable"], ["facade_ochre", 4.5, 136, 9, 10, 11.5, "roof-gable"], ["facade_plaster", 21, 131, 12, 15, 13, "roof-top"],
    ] as const) {
      const at = { x: X + x, y: STREET + high, z: Z - n };
      build(surface, boxAt(at.x, at.y, at.z, wide, high + 2, long));
      build("slab", boxAt(at.x, at.y + 0.02, at.z, wide + 0.7, 0.45, long + 0.7));
      put(roof, { ...at, turn: Math.PI / 2, scale: Math.min(long / 18, wide / 21) });
    }
    for (let n = 82; n < 124; n += 6.5) for (const x of [-4.2, 13.5]) put("tree", { x: X + x + roll(), y: STREET, z: Z - n - roll() * 2, turn: roll() * 6, scale: 0.85 + roll() * 0.35 });

    // Pom can hold on under the crown of every arch, and along the bars between them.
    for (const n of ARCHES) hold(new Vector3(X - 5, GLASS - 0.12, Z - n), new Vector3(X + 8, GLASS - 0.12, Z - n));

    for (const [x, y, n, reach, power] of [[-10, 3.7, -7.45, 11, 1], [-7.3, 3.3, -1.3, 9, 0.8], [-7, 3.5, 5.05, 12, 1.35], [-7.2, 3.5, 21.7, 10, 0.9], [10.2, 3.7, -1.55, 10, 1]] as const) light(X + x, STREET + y, Z - n, reach, AMBER, power * 1.7);
    for (const n of [36.7, 45.4, 54.3, 62.8, 71.3]) light(X - 6.5, STREET + 2.6, Z - n, 12, PALE, 0.5);
    for (const [x, y, n] of [[16.9, 16, -2.2], [13.4, 15, -1.6]]) vents.push({ at: new Vector3(X + x, STREET + y, Z - n), size: 3.4, rise: 4.5 });

    // White flowers in pots, by the doors and along the street.
    for (const [x, n, scale] of [[-9.5, -9.35, 1.3], [-9.6, -2.55, 0.92], [-7, 34.2, 0.9], [-7.05, 40, 0.8], [-7.05, 46.3, 0.95], [-7.05, 50.4, 1], [-7.05, 58.4, 0.85], [-7.05, 65.6, 0.95], [-7.05, 72, 0.8]] as const) put("baths-pot", { x: X + x, y: STREET, z: Z - n, turn: n, scale });
    // The garden spills over both of its walls.
    for (const [x, y, wild] of [[14.75, 4.1, 0.75], [18.3, 8, 0.6]]) {
      for (let n = -39; n < -6.3; n += 1.35 + roll() * 0.6) {
        put(roll() < wild ? "baths-bloom" : "baths-shrub", { x: X + x + roll() * 0.5, y: STREET + y, z: Z - n, turn: roll() * 6, scale: 0.85 + roll() * 0.45 });
        if (roll() < 0.65) put("baths-trail", { x: X + x - 0.72, y: STREET + y, z: Z - n - roll(), turn: -Math.PI / 2, scale: 0.6 + roll() * 0.55 });
      }
    }
    for (let n = 32.5; n < 78; n += 2.6 + roll() * 2) put(roll() < 0.25 ? "baths-bloom" : "baths-shrub", { x: X + 11.9, y: STREET + 5.8, z: Z - n, turn: roll() * 6, scale: 0.8 + roll() * 0.5 });

    // Trees on the walls and up the hill.
    for (let i = 0; i < 26; i++) put("tree", { x: X + 13 + roll() * 5, y: STREET + 5.2, z: Z - 33 - i * 1.8, turn: roll() * 6, scale: 0.75 + roll() * 0.4 });
    for (const [x, y, n, scale] of [[20.2, 7.6, -8.4, 1.35], [23, 7.6, -14, 1.1], [21, 7.6, -21, 1.3]]) put("tree", { x: X + x, y: STREET + y, z: Z - n, turn: roll() * 6, scale });
  },
};
