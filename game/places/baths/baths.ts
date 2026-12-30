// The baths: a swimming pool with a glass floor that spans the street like a bridge, between two stone bathhouses.
import { Matrix4, Quaternion, Vector3 } from "three";
import { AMBER, PALE, boxAt, matrixAt, random } from "../../world/place";
import { GROUND, STREET } from "../../world/level";
import { type Shape, leaning, part, solid } from "../../world/shapes";
import { buildHouses } from "../../world/houses";
import type { Place } from "../place";
import { surfaces } from "./surfaces";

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
/** The middle of the lane between a rope and the next, from where a swimmer turns to where they turn back. They keep to the right. */
export const lane = (rope: number) => {
  const z = (ROPES[rope] + ROPES[rope + 1]) / 2;
  return { from: new Vector3(POOL[0] + 1.8, WATER_TOP, z), to: new Vector3(POOL[1] - 1.8, WATER_TOP, z), wide: 1.1 };
};
const ARCHES = [0.28, 6.2, 12.4, 18.6, 24.8, 30.72];
/** Where the upper walk ends towards the pool. */
const SQUARE = -19.5;
/** The upper walk that Pim comes in by, and the lane from the lower city that leads up to it. */
const WALK = STREET + 1.36;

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
  surfaces,
  name: "baths",
  area: [56, 116, -408, -225],
  // The walled garden beds reach out onto the hill.
  outside: [...Array.from({ length: 11 }, (_, i) => [122, -223 - i * 4, 5.5] as [number, number, number]), ...Array.from({ length: 14 }, (_, i) => [116.5, -296 - i * 4, 5] as [number, number, number])],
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
    "baths-main": [solid("ceramic", -30, -8.5, 8.35, 10.3, -10.5, -8.6), solid("ceramic", -10.4, -8.6, 8.35, 10.3, -9.6, 0), solid("ceramic", -10.4, -8.6, 5.5, 8.4, -2, 0), solid("steel", -17.55, -16.85, 10.3, 11.2, -9.65, -9.1)],
    "baths-west": [
      solid("dressed", -30, -10.7, 0, 11.7, -8.2, -0.1),
      solid("dressed", -10.7, -8, 0, 5.5, -1.75, 0),
      solid("dressed", -10.8, -8, 5.5, 12, -0.9, 0),
      awning(-10.65, -7.05, -1.95, 5.65, 3.55, 2.5),
      ...hipRoof(-30, -10.6, -8.3, 9, 11.72, 3, 0.45),
      ...[[-13, 14.5, 1.6], [-13.4, 14.6, -5.2], [-20, 16.1, -3.5]].map(([x, top, n]) => solid("copper", x - 0.6, x + 0.6, top - 2.5, top, n - 0.6, n + 0.6)),
    ],
    "baths-east": [
      solid("dressed", 11, 21.5, 0, 12.1, -2.6, 0),
      solid("dressed", 13.4, 21.5, 0, 12.1, -5.4, -2.6),
      (place) => ({ ...solid("dressed", 11.12, 14.8, 0, 12.1, -4.35, -2.35)(place), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -0.862) }),
      solid("dressed", 12.95, 14.75, 0, 4.9, -6.15, -5.2),
      solid("dressed", 10.9, 13.5, 10.95, 12.8, -1.8, 2.9),
      ...roof([[10.5, 0.3], [10.5, -2.8], [13.2, -5.9], [21.9, -5.9], [21.9, 0.3]], 12.14, [[15.2, -1.2], [15.2, -2.6], [15.9, -3.3], [18.5, -3.3], [18.5, -1.2]], 14.4),
      ...[[13.45, 15.1, -1.6], [16.9, 15.75, -2.2]].map(([x, top, n]) => solid("copper", x - 0.6, x + 0.6, top - 2.5, top, n - 0.6, n + 0.6)),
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
        solid("dressed", -18, -8, -2.2, high + 0.45, from, to),
        solid("brick", -11.4, -10.6, high, high + 4, from + long * 0.2 - 0.45, from + long * 0.2 + 0.45),
        ...(gable ? [from, to].map((n) => leaning("copper", [[-18, high + 0.4, n], [-7.7, high + 0.4, n]], ridge)) : hipRoof(-18, -8, from, to, high + 0.5, 2, 0.3)),
        ...(hood ? [awning(-7.95, from + long * 0.08, to - long * 0.08, 4, 2.95, 1.7)] : []),
      ];
    }),
    "baths-tap": [solid("stone", -0.48, 0.48, 0, 1.22, -0.31, 0), solid("stone", -0.62, 0.62, 0, 0.2, -1.15, -0.31)],
    "baths-towels": [solid("cloth", -0.96, 0.96, 0, 1.4, -0.17, 0.05)],
    "baths-clogs": [solid("wood", -0.85, 0.85, 0, 0.52, -0.35, 0)],
    "baths-baskets": [solid("rope", -0.65, 0.47, 0, 0.42, -0.34, 0.27), solid("rope", 0.4, 0.86, 0, 0.72, -0.4, 0.08)],
    "baths-hamper": [solid("steel", -0.52, 0.52, 0, 0.95, -0.36, 0.36)],
    ...Object.fromEntries(["baths-lounger", "baths-lounger-blue"].map((name) => [name, [solid("wood", -0.36, 0.36, 0, 0.45, -0.66, 0.76)]])),
    "baths-pot": [solid("stone", -0.45, 0.45, 0, 1.16, -0.45, 0.45)],
    "baths-retaining": [
      // The wall climbs a little on its way to the sea.
      ...[31, 43, 55, 67].map((n) => solid("boards", 10.9, 11.9, 0, 6.02 + 0.02 * (n - 31), n, n + 12)),
      solid("concrete", 10.9, 11.8, 0, 6.7, 79, 80.1),
      solid("dressed", 14.1, 14.9, 0, 4.1, -40, -5.4),
      // The coping hangs over the face, and that is what the hands take.
      solid("dressed", 14.01, 14.99, 3.8, 4.1, -40, -5.4),
      solid("dressed", 17.5, 18.4, 0, 8, -40, -5.4),
    ],
    "baths-hut": [solid("dressed", -2.7, 2.7, 0, 8.8, -2.7, 2.7), ...hipRoof(-2.6, 2.6, -2.6, 2.6, 8.85, 1.5, 0.35)],
    "baths-casing": [solid("steel", -1.55, 1.55, 0, 24.6, -1.55, 1.55)],
  },
  layOut(tools) {
    const { build, trim, put, gather, meet, swim, linger, stroll, solid: solids, hold, light, vents } = tools;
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
    // The east wing and the bed south of it reach past the street, out over the lower ground.
    box("dressed", 14.9, 21.62, -2.6, -0.02, -5.52, 0.05);
    box("dressed", 14.9, 18.42, -2.6, -0.02, -40, -5.4);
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
    box("dressed", -36.04, 14, -2.2, 2.5, -41.04, -40.5);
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
    // Carts have always gone straight across, from the steps in the lane to the broad ones down to the street. Setts take their wheels better than slabs.
    trim("setts_dark", boxAt(X - 17.49, WALK + 0.012, Z + 26.5, 37.02, 0.05, 5.2));
    for (const s of [-1, 1]) trim("kerb", boxAt(X - 17.45, WALK + 0.018, Z + 26.5 + s * 2.72, 37.1, 0.06, 0.24));
    // Somebody is picking the oranges of the court.
    put("fruit-crates", { x: X - 26.6, y: WALK, z: Z + 36.3, turn: 0.5 });
    put("baths-baskets", { x: X - 18.4, y: WALK, z: Z + 35, turn: 2.2 });
    put("market-street-handcart", { x: X - 14, y: WALK, z: Z + 37.4, turn: 1.35 });
    put("market-street-clutter-crates-food", { x: X - 11.8, y: WALK, z: Z + 39.9, turn: 0.05 });
    // Oma Quill holds her plumb line up to the lamp in the court.
    meet("oma", new Vector3(X - 17.6, WALK, Z + 26.4), new Vector3(X - 10, WALK, Z + 34));
    light(X - 17.3, WALK + 1.25, Z + 27.2, 5, AMBER, 0.5);
    gather(X - 23.6, WALK, Z + 34.6);
    gather(X + 7, STREET, Z - 47);
    stroll(new Vector3(X - 33, WALK, Z + 22), new Vector3(X - 2, WALK, Z + 35));
    stroll(new Vector3(X - 2, STREET, Z - 74), new Vector3(X - 2, STREET, Z - 20));
    // Broad steps go down from the walk to the street.
    for (let k = 1; k < 5; k++) box("limestone", 1.1 + (k - 1) * 0.5, 1.1 + k * 0.5, -0.2, 1.36 - k * 0.27, -40, SQUARE - 1.5);
    box("flagged", -44, -12, -2.2, 0, SQUARE - 0.5, 0);
    // The drying court shares the bathhouse floor. Steps lead up from both lanes.
    for (const [x, z, turn, width] of [[61, -266, Math.PI, 7], [56, -251, -Math.PI / 2, 5]]) {
      const frame = matrixAt({ x, y: STREET, z, turn });
      solids.push(leaning("stair", [[-width / 2, -2, -4], [width / 2, -2, -4]], [[-width / 2, 0, 0], [width / 2, 0, 0]], 0.4)(frame));
      for (let k = 0; k < 10; k++) {
        const high = 2 - 0.2 * k;
        trim("limestone", part("", 0, high / 2 - 2, 0.2 + k * 0.4, width, high, 0.4)(frame));
        for (const side of [-1, 1]) build("dressed", part("", side * (width / 2 + 0.2), high / 2 - 1.85, 0.2 + k * 0.4, 0.4, high + 0.3, 0.4)(frame));
      }
    }
    // The back rooms of the west bathhouse, under the same roof.
    box("dressed", -30, -16, 0, 11.1, -0.2, 9);
    // The west wing carries the railway's pier on its roof, and the east wing leans on the hill.
    box("dressed", -16, -9.3, 0, 10.75, 0, 31);
    box("dressed", 12.3, 16, 0, 10.75, 0, 31);
    box("limestone", -16, -9.6, 10.75, 10.95, 0, 31);
    box("limestone", 12.4, 16, 10.75, 10.95, 0, 31);
    box("dressed", -16.3, -15.9, 0, 11.9, 0, 31);
    // Behind them the ground lies two meters lower, so they stand on a plinth.
    box("dressed", -30.12, -12, -2.2, 0.01, -0.32, 9.12);
    box("dressed", -16.42, -12, -2.2, 0, 9, 31.12);
    // Earth behind the walls of the garden.
    box("soil", 14.88, 17.56, 0.05, 3.8, -40, -5.4);
    box("soil", 18.35, 26, 0, 7.7, -40, -5.4);
    box("soil", 11.7, 20, 0, 5.4, 31, 79);
    box("dressed", 14.05, 17.6, -2.6, 4.1, -40.5, -40);
    box("coping", 13.99, 17.6, 4.1, 4.22, -40.56, -39.94);
    // Walls hold the high beds up on the side of the hill, and at their ends.
    for (const [x0, x1, top, n0, n1] of [[18.3, 26, 7.7, -40, -5.4], [11.7, 20, 5.4, 31, 79]]) {
      for (const [a, b, from, to] of [[x1, x1 + 0.5, n0 - 0.5, n1 + 0.5], [x0, x1, n0 - 0.5, n0], [x0, x1, n1, n1 + 0.5]]) {
        box("dressed", a, b, -2.6, top + 0.3, from, to);
        box("coping", a - 0.06, b + 0.06, top + 0.3, top + 0.42, from - 0.06, to + 0.06);
      }
    }

    // Plates and rivets around the railway's pier.
    put("baths-casing", { x: 87.1, y: DECK, z: -273, turn: 0.05 });
    put("baths-hut", { x: X - 12.6, y: DECK, z: Z - 14.5 });
    /** A block for a house: its middle on the map, its size, and how many storeys it has over the ground it stands on. */
    const block = (x: number, z: number, wide: number, deep: number, storeys: number, ground: number) => boxAt(x, ground + 0.8 + 3.2 * storeys, z, wide, 60, deep);
    // Brick houses behind the west bathhouse.
    buildHouses(tools, [[61, -280, 10, 11, 12], [69, -294, 13, 14, 9], [64, -312, 15, 18, 5], [74.2, -328, 11, 16, 4], [63, -334, 11, 14, 4]].map(([x, z, wide, deep, storeys]) => block(x, z, wide, deep, storeys, GROUND)));

    // The street goes on as an avenue between houses and trees. Where it bends towards the quay, more houses close the view.
    box("flagged", -12, 26, -2.2, -0.02, 78.96, 141);
    box("dressed", -20.15, -12, -2.2, 0, 77.85, 123.15);
    box("dressed", -13.65, -12, -2.2, 0, 125.85, 140.15);
    buildHouses(tools, [[-13.5, 84.5, 13, 13, 3], [-13.5, 99, 13, 14, 4], [-13.5, 115, 13, 16, 3], [-7, 133, 13, 14, 4], [4.5, 136, 9, 10, 3], [21, 131, 12, 15, 4]]
      .map(([x, n, wide, long, storeys]) => block(X + x, Z - n, wide, long, storeys, STREET)), undefined, STREET);
    // Carts keep to the setts in the middle. A gutter runs along each kerb, and the trees stand in beds in the pavements.
    trim("setts_dark", boxAt(X + 4.8, STREET + 0.005, Z - 101.5, 14.2, 0.05, 45));
    for (const s of [-1, 1]) {
      trim("kerb", boxAt(X + 4.8 + s * 7.3, STREET + 0.07, Z - 101.5, 0.32, 0.2, 45.3));
      trim("kerb", boxAt(X + 4.8 + s * 6.9, STREET + 0.012, Z - 101.5, 0.36, 0.05, 45));
      for (let n = 84; n < 123; n += 9) trim("grating", boxAt(X + 4.8 + s * 6.9, STREET + 0.02, Z - n, 0.3, 0.03, 0.5));
    }
    for (let n = 82; n < 120; n += 6.5) for (const x of [-4.2, 13.5]) {
      const [tx, tz] = [X + x + roll(), Z - n - roll() * 2];
      put("tree", { x: tx, y: STREET, z: tz, turn: roll() * 6, scale: 0.85 + roll() * 0.35 });
      trim("soil", boxAt(tx, STREET + 0.04, tz, 1.5, 0.12, 1.5));
      for (const s of [-1, 1]) trim("limestone", boxAt(tx + s * 0.83, STREET + 0.09, tz, 0.16, 0.2, 1.82), boxAt(tx, STREET + 0.09, tz + s * 0.83, 1.5, 0.2, 0.16));
    }
    for (const [x, n, turn] of [[-5.9, 86.4, 1], [-5.9, 106, 1], [15.6, 92.6, -1], [15.6, 112.2, -1]]) put("bench", { x: X + x, y: STREET, z: Z - n, turn: (turn * Math.PI) / 2 });
    for (const [x, n] of [[-3.5, 92.2], [13.1, 105.6]]) {
      put("street-lamp", { x: X + x, y: STREET, z: Z - n });
      light(X + x + 0.9, STREET + 4.7, Z - n, 14, PALE, 0.8);
    }
    // The oranges are ripe, and somebody is halfway through picking a tree.
    put("fruit-crates", { x: X - 5.6, y: STREET, z: Z - 97.2, turn: 0.2 });
    put("cycle", { x: X - 6.4, y: STREET, z: Z - 112.6, turn: 0.1 });

    // Pom can hold on under the crown of every arch, and along the bars between them.
    for (const n of ARCHES) hold(new Vector3(X - 5, GLASS - 0.12, Z - n), new Vector3(X + 8, GLASS - 0.12, Z - n));

    for (const [x, y, n, reach, power] of [[-10, 3.7, -7.45, 11, 1], [-7.3, 3.3, -1.3, 9, 0.8], [-7, 3.5, 5.05, 12, 1.35], [-7.2, 3.5, 21.7, 10, 0.9], [10.2, 3.7, -1.55, 10, 1]] as const) light(X + x, STREET + y, Z - n, reach, AMBER, power * 1.7);
    for (const n of [36.7, 45.4, 54.3, 62.8, 71.3]) light(X - 6.5, STREET + 2.6, Z - n, 12, PALE, 0.5);
    for (const [x, y, n] of [[16.9, 16, -2.2], [13.4, 14.7, -1.6]]) vents.push({ at: new Vector3(X + x, STREET + y, Z - n), size: 3.4, rise: 5 });

    // A chimney rigger trains in the front lane, a retired tram driver takes her daily lengths at the far end, and a boilerman has stopped to talk to her.
    swim("rigger", "crawl", lane(0), 3);
    swim("driver", "breaststroke", lane(9), 14);
    linger("boilerman", new Vector3(POOL[0] + 0.41, WATER_TOP, (ROPES[8] + ROPES[9]) / 2 - 0.3), 0);

    // White flowers in pots, by the doors and along the street.
    for (const [x, n, scale] of [[-9.5, -9.35, 1.3], [-9.6, -2.55, 0.92], [-7, 34.2, 0.9], [-7.05, 40, 0.8], [-7.05, 46.3, 0.95], [-7.05, 50.4, 1], [-7.05, 58.4, 0.85], [-7.05, 65.6, 0.95], [-7.05, 72, 0.8]] as const) put("baths-pot", { x: X + x, y: STREET, z: Z - n, turn: n, scale });
    // Bathers leave their clogs by the door, rinse the street off their feet at the tap, and dry their towels in the court.
    put("baths-clogs", { x: X - 10.5, y: STREET, z: Z + 7.55, turn: Math.PI / 2 });
    put("baths-tap", { x: X - 9.2, y: STREET, z: Z - SQUARE - 0.05, turn: Math.PI });
    for (const [x, n, turn] of [[-15.9, -10.1, 0.08], [-23.6, -9.9, -0.05], [-42.3, -3, 1.4], [-33.1, -1.4, -0.1]] as const) put("baths-towels", { x: X + x, y: STREET, z: Z - n, turn });
    put("baths-hamper", { x: X - 18.2, y: STREET, z: Z + 9.2, turn: 0.2 });
    // The roof of the changing rooms is where they lie in the sun afterwards, with a view of the sea.
    for (const [x, n, turn, blue] of [[-11, 19.4, 2.9, 0], [-11.1, 20.8, 3.05, 1], [-11, 23.6, 3.2, 1], [-11.2, 25.1, 3.35, 0], [-13.4, 26.6, 2.7, 0], [14.1, 12.2, 3.5, 1], [14.2, 13.7, 3.3, 0], [14, 18.4, 3.1, 0]] as const) {
      put(blue ? "baths-lounger-blue" : "baths-lounger", { x: X + x, y: DECK, z: Z - n, turn });
    }
    for (const [x, n, turn] of [[-14.2, 21.6, 1.5], [14.9, 15.9, 1.62]] as const) put("baths-towels", { x: X + x, y: DECK, z: Z - n, turn });
    put("baths-hamper", { x: X - 14.4, y: DECK, z: Z - 18.2, turn: -0.3 });
    for (const [x, n, turn] of [[-1, -0.24, 0], [6.4, 31.24, Math.PI]] as const) put("baths-buoy", { x: X + x, y: DECK + 1.1, z: Z - n, turn });

    // The shops lay out their goods under their windows. What came in this morning stands beside them.
    for (const [n, ware] of [[38.7, "bread"], [47.7, "fish"], [56.4, "citrus"], [63.9, "greens"], [74.2, "fish"]] as const) {
      const top = 0.74;
      build("joinery", boxAt(X - 7.35, STREET + top - 0.05, Z - n, 0.66, top - 0.05, 1.44));
      build("zinc", boxAt(X - 7.35, STREET + top, Z - n, 0.78, 0.05, 1.6));
      put(`market-street-ware-${ware}`, { x: X - 7.35, y: STREET + top, z: Z - n, turn: Math.PI / 2 });
    }
    for (const [x, n, turn] of [[-7.25, 36.5, 1.5], [-7.2, 45, 1.7], [-7.3, 59.75, 1.55]] as const) put("baths-baskets", { x: X + x, y: STREET, z: Z - n, turn });
    for (const [x, n, turn] of [[-7.3, 54.6, 1.62], [-9.9, -16.8, 0.1]] as const) put("market-street-clutter-crates-food", { x: X + x, y: STREET, z: Z - n, turn });
    put("fruit-crates", { x: X - 7.3, y: STREET, z: Z - 66.95, turn: 1.7 });
    put("market-street-handcart", { x: X + 8.9, y: STREET, z: Z - 45.5, turn: 0.12 });
    // People sit along the garden wall, across from the shops.
    for (const n of [36.4, 51.6, 60.2, 72.4]) put("bench", { x: X + 10.85, y: STREET, z: Z - n, turn: -Math.PI / 2 });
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
    // The gardener plants in rows across the beds, and leaves a path of bare earth between them.
    for (const [x0, x1, top, from, to] of [[19.9, 25.6, 7.7, -39, -6], [13.4, 19.6, 5.4, 32, 78]]) {
      for (let n = from; n < to; n += 2.7) for (let x = x0 + roll() * 0.5; x < x1; x += 1.25 + roll() * 0.7) {
        if (roll() < 0.18) continue;
        const kind = roll();
        put(kind < 0.62 ? "bush" : kind < 0.85 ? "baths-shrub" : "baths-bloom", { x: X + x, y: STREET + top - 0.04, z: Z - n - roll() * 0.4, turn: roll() * 6, scale: (kind < 0.62 ? 0.75 : 0.6) + roll() * 0.4 });
      }
    }
  },
};
