import { CatmullRomCurve3, MathUtils, Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { GRATE, boxAt, matrixAt, noise, random } from "../../world/place";
import { type Shape, part } from "../../world/shapes";
import { fromBranch, shapedLand, tunnelUnder } from "../../world/level";
import type { Place } from "../place";
import { surfaces } from "./surfaces";

const { clamp, lerp, smoothstep } = MathUtils;
// The convex side faces the basin so the falling sheet is visible looking along the rail.
// Follow the end wall as the water pours outward past the two-metre nose.
export function crest(t: number, r = 110, y = -11) {
  const a = lerp(0.113, 1.34, t);
  const drop = Math.min(7, 110 - r);
  const end = (2.12 * drop - 0.07 * drop * drop) * (1 - smoothstep(t, 0, 0.15));
  return new Vector3(65 + r * Math.cos(a), y, -503 - r * Math.sin(a) + end);
}

// Distances along the inspection path, starting at the quay. It rises to the crest, runs around the basin under two arches
// and ends at a lookout above the far end of the falling water.
const line = new CatmullRomCurve3([
  [101, -470], [102, -480], [117, -490], [144, -492], [158, -495], [170.7, -503],
  [180, -523], [181, -546], [174, -574], [160, -597], [145, -609], [128, -613.2], [108, -613.2], [88, -613.2],
].map(([x, z]) => new Vector3(x, 0, z)));
export const length = Math.round(line.getLength() / 6) * 6;
export function path(d: number, side = 0, up = 0) {
  const t = d / length;
  const p = line.getPointAt(t);
  const v = line.getTangentAt(t);
  p.x -= v.z * side;
  p.z += v.x * side;
  p.y = -24 + 14 * Math.min(1, d / 60) + up;
  return p;
}
export const bridgeTurn = -Math.atan2(101, 75);
export const bridge = (along: number, y: number, side = 0) =>
  new Vector3(along, y, side).applyAxisAngle(new Vector3(0, 1, 0), bridgeTurn).add(new Vector3(156.5, 0, -579.5));

/** The rail, and how far from the middle of the path it stands. */
export const RAIL = -2.72;
function road({ solid, put, mark, build, trim }: Tools) {
  for (let i = 0; i <= length; i += 2) {
    const a = path(i), b = path(Math.min(i + 2, length));
    const turn = Math.atan2(a.x - b.x, a.z - b.z);
    put("weir-post", { ...path(i, RAIL, 0.22), turn: i === length ? Math.PI / 2 : turn });
    if (i === length) break;
    if (i >= 66 && i % 6 === 0) {
      const grate = path(i + 0.4, -2.09);
      mark(GRATE, grate.x, grate.y, grate.z, 0.54, 0.76, turn, true);
    }
    // Rain and spray run out through the wall, and the algae follow.
    if (i >= 48 && i < 80 && i % 6 === 0) {
      const mouth = path(i + 0.4, -3, -2.2);
      trim("ink", part("ink", 0, 0, 0, 0.06, 0.55, 0.5)(matrixAt({ ...mouth, turn })));
    }
  }
  // The top of each box follows the grade. They are short and overlap, so that the floor has no gaps where the path bends.
  for (let i = 0; i < length; i++) {
    const a = path(i), b = path(i + 1);
    const turn = Math.atan2(a.x - b.x, a.z - b.z);
    for (const [side, up, wide, high, surface] of [
      [1.2, 0, 8.4, 19, i < 60 ? "stair" : "concrete"], [RAIL, 1.07, 0.13, 1.07, "steel"], [2.725, 0.55, 0.45, 0.55, "rock"],
    ] as const) {
      const start = path(i, side, up), end = path(i + 1, side, up);
      const floor = matrixAt({ ...start.clone().lerp(end, 0.5), turn });
      const box = part(surface, 0, 0, 0, wide, high, 1.7, Math.asin((end.y - start.y) / a.distanceTo(b)))(floor);
      box.center.add(new Vector3(0, -high / 2, 0).applyQuaternion(box.turn));
      solid.push(box);
    }
  }
  // Where it starts on the quay, the kerb ends in a stone.
  const first = path(0, 2.72), next = path(1, 2.72);
  build("weir_kerb", part("weir_kerb", 0, -0.1, 0, 0.56, 1.36, 0.4)(matrixAt({ ...first, turn: Math.atan2(first.x - next.x, first.z - next.z) })));
  // The rail turns across the end of the path, to the rock on the other side.
  const end = path(length, 0.2);
  solid.push(part("steel", 0, 0.54, 0, 0.13, 1.07, 5.9)(matrixAt(end)));
  for (const side of [-0.9, 0.95]) put("weir-post", { ...path(length, side, 0), turn: 0 });
  build("weir_kerb", part("weir_kerb", 0.1, -9.4, 0, 0.5, 19.2, 5.94)(matrixAt(path(length))));
}

function viaduct({ put, solid, hold, build }: Tools) {
  for (const center of [-42, 0, 42]) {
    const place = { ...bridge(center, 0), turn: bridgeTurn };
    put("weir-arch", place);
    for (const s of [-1, 1]) solid.push(part("steel", 0, 5.24, s * 3.36, 42, 1.1, 0.1)(matrixAt(place)));
    solid.push(part("slab", 0, 4.31, 0, 42, 0.8, 7)(matrixAt(place)));
    for (let x = -17.5; x < 18; x++) {
      const foot = -8 + 10 * Math.sqrt(1 - (x / 18) ** 2);
      solid.push(part("concrete", x, (foot + 4.4) / 2, 0, 1, 4.4 - foot, 6.4)(matrixAt(place)));
    }
    for (const s of [-1, 1]) hold(...Array.from({ length: 20 }, (_, i) => {
      const a = (5 + i * 2) * Math.PI / 48;
      return bridge(center + 18 * Math.cos(a), -8.19 + 10 * Math.sin(a), s * 3);
    }));
  }
  // The outer arches stop short of the two tunnels.
  put("weir-end", { ...bridge(63, 0), turn: bridgeTurn });
  put("weir-end-back", { ...bridge(-63, 0), turn: bridgeTurn + Math.PI });
  for (const x of [-63, -21, 21, 63]) {
    const base = matrixAt({ ...bridge(x, 0), turn: bridgeTurn });
    if (Math.abs(x) === 21) put("weir-socket", { ...bridge(x, 2.76, 3.36), turn: bridgeTurn });
    build("weir_lime", part("weir_lime", 0, -18, 0, 6, 20.1, 6.4)(base));
    build("concrete_dark", part("concrete_dark", 0, -11, 0, 6.15, 1.2, 6.55)(base));
    solid.push(part("boards", 0, -1.645, 0, 6, 12.71, 6.4)(base));
  }
}

/** The end of the bridge at a tunnel mouth: deck, railings, and the three steps up to the walk through the tunnel on the side where `z` has the sign `side`. */
const bridgeEnd = (side: number): Shape[] => [
  part("slab", 1.625, 4.31, 0, 3.25, 0.8, 7),
  part("steel", 1.625, 5.24, -side * 3.36, 3.25, 1.1, 0.1),
  // With the steps the railing climbs.
  part("steel", 1.175, 5.24, side * 3.36, 2.35, 1.1, 0.1),
  part("steel", 2.8, 5.95, side * 3.36, 0.9, 1.3, 0.1),
  ...[4.97, 5.18, 5.39].map((top, k) => part("slab", 2.5 + 0.3 * k, (top + 4.69) / 2, side * 2.84, 0.3, top - 4.69, 1.3)),
];

const middle = Array.from({ length: length + 1 }, (_, d) => path(d));
const midX = Float64Array.from(middle, (p) => p.x);
const midY = Float64Array.from(middle, (p) => p.y);
const midZ = Float64Array.from(middle, (p) => p.z);
const midLen = middle.length;
const portalA = bridge(-70, 0);
const portalB = bridge(70, 0);
/** The nearest spot on the path: how far along it is, and how far away on the side of the hill. Negative is on the side of the water. */
function fromPath(x: number, z: number) {
  let d = 0, best = Infinity;
  for (let i = 0; i < midLen; i++) {
    const dx = midX[i] - x, dz = midZ[i] - z;
    const away = dx * dx + dz * dz;
    if (away < best) { d = i; best = away; }
  }
  const a = d > 0 ? d - 1 : 0, b = d < length ? d + 1 : length;
  return { d, side: Math.sign((x - midX[d]) * (midZ[a] - midZ[b]) + (z - midZ[d]) * (midX[b] - midX[a])) * Math.sqrt(best) };
}
/** Straight lines between points, given as x and y. */
const profile = (points: number[][], x: number) => {
  let i = -1;
  for (let k = 0; k < points.length; k++) {
    if (points[k][0] > x) { i = k; break; }
  }
  if (i < 1) i = 1;
  const ax = points[i - 1][0], ay = points[i - 1][1], bx = points[i][0], by = points[i][1];
  return lerp(ay, by, clamp((x - ax) / (bx - ax), 0, 1));
};
/** The top of the headland that holds the far end of the weir. */
const HEADLAND = [[62, -33], [72, -24], [84, -13], [92, -7], [104, -1], [119, 5], [135, 9], [150, 11]];
const SEABED = -34;
/** Broken rock: slabs that lean the same way, with cracks between them. */
const rugged = (x: number, y: number, z: number) => 5 * (Math.abs(noise((x + z * 0.5) / 5.5, (z + y * 0.6) / 13) - 0.5) - 0.22) + 1.6 * (noise(x / 2.3, z / 2.3 + 9) - 0.5);

/** How high the land lies. The path is cut into the foot of the hill, with a wall of rock behind it. */
export function ground(x: number, z: number) {
  const { d, side } = fromPath(x, z);
  const level = midY[d] - 0.35;
  const back = side - 4.3;
  const beside = d < length || x > 88;
  let y = SEABED;
  if (beside) {
    if (back > 0) {
      const hill = smoothstep(x, 98, 150);
      y = level + (1.4 + 3.2 * hill * noise(d / 9, 3)) * smoothstep(back, 0, 2.4) + Math.max(0, back - 2) * (0.66 * hill - 0.4 * (1 - hill));
      y += rugged(x, y, z) * smoothstep(back, 0.6, 5);
      // The two ends of the railway run into the hill.
      const sb = smoothstep(back, 0, 9);
      y = Math.max(y, lerp(level, 14.5 - 1.35 * Math.hypot(x - portalA.x, z - portalA.z), sb));
      y = Math.max(y, lerp(level, 14.5 - 1.35 * Math.hypot(x - portalB.x, z - portalB.z), sb));
    } else if (back > -7) y = level;
  }
  const flank = Math.max(0, z + 619) * 1.15 + Math.max(0, -632 - z) * 0.85;
  if (back > 0 || (x < 88 && z < -606)) {
    const top = profile(HEADLAND, x) - flank;
    const shelf = beside && back > 0 ? smoothstep(back, 0, 3) : 1;
    y = Math.max(y, lerp(level, top + rugged(x, top, z), shelf));
  }
  // Toward the quay the ordinary slope takes over.
  const quay = smoothstep(-z, lerp(480, 455, smoothstep(x, 118, 135)), lerp(490, 494, smoothstep(x, 118, 135)));
  y = lerp(-25.5 + (x - 116) * 0.8, y, quay);
  const shaped = shapedLand(x, z, y);
  // The land over the tunnel stays behind the rocks along the path.
  return shaped > y && back < 14 && x > 150 ? lerp(y, shaped, smoothstep(back, 5, 14)) : shaped;
}
/** The land the place draws and makes solid. The headland reaches out of its area into the open sea, where there are no hills to meet. */
export const LAND = { x: [62, 206], z: [-662, -478] } as const;
export const isOurs = (x: number, z: number) => z > -644 || x < 113;

function land({ place, put, solid }: Tools) {
  const roll = random(784);
  const up = new Vector3(0, 1, 0);
  const [x0, x1, z0, z1] = weir.area;
  const SIZE = 1.5;
  for (let z = LAND.z[0] + SIZE / 2; z < LAND.z[1]; z += SIZE) for (let x = LAND.x[0] + SIZE / 2; x < LAND.x[1]; x += SIZE) {
    const [w, e, n, s] = [ground(x - SIZE / 2, z), ground(x + SIZE / 2, z), ground(x, z - SIZE / 2), ground(x, z + SIZE / 2)];
    const y = (w + e + n + s) / 4;
    if (Math.max(w, e, n, s) < -27.5 || !isOurs(x, z)) continue;
    const { d, side } = fromPath(x, z);
    if (side < 3.6 && side > -8 && (d < length || x > 88)) continue;
    const thick = Math.min(3, y - tunnelUnder(x, z, SIZE));
    const normal = new Vector3((w - e) / SIZE, 1, (n - s) / SIZE).normalize();
    const turn = new Quaternion().setFromUnitVectors(up, normal);
    const half = new Vector3(SIZE / 2 / Math.max(0.35, Math.hypot(normal.y, normal.z)) + 0.1, Math.max(0.4, thick / 2), SIZE / 2 / Math.max(0.35, Math.hypot(normal.y, normal.x)) + 0.1);
    solid.push({ center: new Vector3(x, y, z).addScaledVector(normal, -half.y), half, turn, surface: "rock" });
    // A steep slab is thin seen from above, so the rock behind it is filled in.
    if (normal.y < 0.85 && tunnelUnder(x, z, SIZE) < 0) solid.push(boxAt(x, Math.min(w, e, n, s) - 0.05, z, SIZE, 30, SIZE, "rock"));
  }
  /** A slab of rock that stands `h` meters out of the ground. */
  const rock = (x: number, y: number, z: number, w: number, h: number, d: number, turn = roll() * 6) => {
    const base = matrixAt({ x, y: y + h, z, turn }).scale(new Vector3(w, h + 3, d));
    place(`weir-rock-${Math.floor(roll() * 3)}`, base);
    solid.push(part("rock", 0, -0.5, 0, 0.72, 0.96, 0.72)(base));
  };
  /** Clear of the railway and its arches. */
  const open = (x: number, z: number, room: number) => {
    const from = new Vector3(x - 156.5, 0, z + 579.5).applyAxisAngle(up, -bridgeTurn);
    return (Math.abs(from.z) > room + 3 || Math.abs(from.x) > 72) && fromBranch(x, z) > room + 4;
  };
  // Slabs stand along the foot of the hill, taller and shorter by turns, with flowers and scrub between them.
  for (let d = 62; d < length - 8; d += 2.3 + roll() * 1.6) {
    const r = path(d, 5.9 + roll() * 1.2);
    if (!open(r.x, r.z, 0.5)) continue;
    rock(r.x, r.y, r.z, 3 + roll() * 2, 1.4 + 3.4 * noise(d / 7, 8), 3 + roll() * 2);
    const b = path(d + 1.2, 5.1 + roll() * 1.5);
    if (roll() < 0.72) put("weir-shrub", { x: b.x, y: Math.max(b.y, ground(b.x, b.z)) - 0.2, z: b.z, turn: roll() * 6, scale: 0.7 + roll() * 0.6 });
  }
  // The bend at the crest is thick with flowers.
  for (const [d, side, scale] of [[88, 5, 1.1], [91, 4.7, 1.3], [94, 5.3, 1.5], [97.5, 4.8, 1.2], [101, 5.4, 1.5], [105, 4.9, 1]]) put("weir-shrub", { ...path(d, side, -0.15), turn: d, scale });
  // Bedrock closes around the mouths of the two cuts.
  for (const s of [-1, 1]) for (const [along, y, side, w, h, deep] of [[67, 1, 10.5, 6, 5, 6], [67, 1, -10.5, 6, 6, 6], [72, 6, 10.5, 8, 5, 8], [72, 6, -10.5, 8, 5, 8]]) {
    const p = bridge(s * along, y, side);
    rock(p.x, y, p.z, w, h, deep, bridgeTurn + (roll() - 0.5) * 0.3);
    put(roll() < 0.6 ? "weir-oak" : "hill-scrub", { x: p.x, y: y + h - 0.8, z: p.z, turn: roll() * 6, scale: 0.6 + roll() * 0.3 });
  }
  // Rock breaks out of the water along the headland.
  for (let x = 65; x < 86; x += 2.6) {
    const z = -610.5 - (90 - x) * 0.13 + roll();
    const y = ground(x, z);
    rock(x, Math.max(-28, y), z, 3.4 + roll() * 2.4, 0.8 + roll() * 2.4, 3.2 + roll() * 2);
  }
  // A buttress of rock closes the far end of the falling water.
  for (const [x, z, h] of [[84, -607.5, 11], [80.5, -611, 9], [77.5, -608, 5]]) rock(x, -28, z, 7, h, 6);
  // Boulders guard the foot of the wall below the quay.
  for (let d = 16; d < 44; d += 2.2) {
    const r = path(d, -4.6 - roll() * 3.4);
    rock(r.x, -28, r.z, 6 + roll() * 4, 1.5 + 4.5 * roll() * smoothstep(44 - d, 0, 14), 6 + roll() * 4);
  }
  // Woods: thick on the hill, thinner on the headland, and open where the rock is steep.
  for (let z = LAND.z[0] + 2; z < LAND.z[1] - 4; z += 4.2) for (let x = 76; x < x1; x += 4.2) {
    const [tx, tz] = [x + roll() * 4, z + roll() * 4];
    const y = ground(tx, tz);
    const { side } = fromPath(tx, tz);
    const [luck, size, turn] = [roll(), roll(), roll() * 6];
    if (y < -20 || side < 7 || !isOurs(tx, tz) || tz > z1 - 2 || tx > x1 - 1) continue;
    const steep = Math.hypot(ground(tx + 1.5, tz) - ground(tx - 1.5, tz), ground(tx, tz + 1.5) - ground(tx, tz - 1.5)) / 3;
    const big = open(tx, tz, 6);
    const thick = noise(tx / 14 + 3, tz / 14) + (tx < 118 ? -0.05 : 0.12);
    if (big && steep < 1.7 && thick > 0.28 + luck * 0.25 && side > 9) put(side < 24 || luck > 0.92 ? "weir-oak" : luck < 0.38 ? "hill-wood-0" : luck < 0.76 ? "hill-wood-1" : "hill-oak-0", { x: tx, y: y - 1.2, z: tz, turn, scale: (tx < 118 ? 0.42 : 0.55) + size * 0.3 });
    else if (open(tx, tz, 2) && luck < 0.75) put(luck < 0.3 || side < 16 ? "weir-shrub" : "hill-scrub", { x: tx, y: y - 0.4, z: tz, turn, scale: luck < 0.3 || side < 16 ? 1 + size : 0.45 + size * 0.4 });
  }
  // One oak leans out over the path, and one stands on the headland.
  for (const [x, z, scale, turn] of [[181.5, -514.5, 0.95, 2.4], [193, -541, 1.1, 0.6], [101, -622, 0.8, 4]]) put("weir-oak", { x, y: ground(x, z) - 0.4, z, scale, turn });
  // Stepped rock climbs from the ledge to the railway.
  for (let i = 0; i < 8; i++) {
    const at = path(134 - i * 0.7, 5.4 + i * 1.35);
    rock(at.x, -10 + i * 1.15, at.z, 3.4, 0.9, 3.4, i);
  }
  // Boulders and flowers cover the steep side of the first cut.
  for (let d = 90; d < 126; d += 3.1) for (const side of [5.6, 8.4, 11.6]) {
    const r = path(d + side * 0.2 + roll(), side + roll());
    if (!open(r.x, r.z, 1)) continue;
    const y = ground(r.x, r.z);
    if (roll() < 0.7) rock(r.x, y - 0.8, r.z, 4 + roll() * 2, 1.6 + roll() * 1.6, 4 + roll() * 2);
    else put("weir-shrub", { x: r.x, y, z: r.z, turn: roll() * 6, scale: 1.2 + roll() * 0.6 });
  }
  // Broken stone steps back against the wing walls. The lowest ledge stays clear of the towpath.
  for (const [x, z, dx, dz, top] of [[188, -519.4, 0.4, 0.6, 1], [188, -525, 0.65, 0.45, 1], [198, -536, 0.3, 0.6, 3], [97, -648, 0.5, 0.6, 1], [109, -656, 0.2, 0.7, 1]]) {
    const low = ground(x, z);
    const rows = Math.ceil((top - low) / 3);
    for (let i = 0; i < rows; i++) {
      const y = low + (top - low) * i / rows;
      const size = 4.6 - i * 0.45;
      rock(x + dx * i, y, z + dz * i, size, (top - low) / rows, size, bridgeTurn + roll() * 0.4);
      if (i) put("weir-shrub", { x: x + dx * (i - 2), y: y - 0.55, z: z + dz * (i - 2), turn: roll() * 6, scale: 0.85 });
    }
  }
}

export const weir: Place = {
  surfaces,
  name: "weir",
  shapes: {
    // The trunk leans to one side, and its foot stands in the ground. Like the other trees, it is too high to climb.
    "weir-oak": [part("wood", 0.12, 0.4, 0, 0.6, 2, 0.6), part("wood", 0.62, 5, 0, 0.5, 8, 0.5)],
    "weir-end": bridgeEnd(1),
    "weir-end-back": bridgeEnd(-1),
  },
  area: [80, 204, -640, -480],
  ground,
  weather: "spray",
  laysRails: ({ x, z }) => Math.hypot(x - 156.5, z + 579.5) < 72,
  // Halfway down the falling water.
  shore: { falls: Array.from({ length: 24 }, (_, i) => crest(i / 23, 110, -19)) },
  plunge: Array.from({ length: 101 }, (_, i) => crest(i / 100, 102)),
  views: {
    crest: { stand: [170, -10, -503], yaw: 0.037, pitch: -0.139, weather: "spray", at: 32.7, fov: 49 },
    "from-the-pier": { stand: [24, -24, -484], yaw: -0.89, pitch: -0.041, weather: "swell", at: 32.7, fov: 43 },
    // In the air over the sea, off the near end of the falls.
    falls: { stand: [48.73, 2.07, -595.18], yaw: -1.739, pitch: -0.215, weather: "ebb", at: 2, painting: "places/weir/reference/falls.webp" },
  },
  layOut(tools) {
    road(tools);
    viaduct(tools);
    land(tools);
  },
};
