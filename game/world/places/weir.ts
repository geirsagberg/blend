import { CatmullRomCurve3, MathUtils, Quaternion, Vector3 } from "three";
import type { Tools } from "../city";
import { GRATE, matrixAt, random } from "../place";
import { part } from "../shapes";
import type { Place } from ".";

const { lerp } = MathUtils;
// The convex side faces the basin so the falling sheet is visible looking along the rail.
// Follow the end wall as the water pours outward past the two-metre nose.
export function crest(t: number, r = 110, y = -11) {
  const a = lerp(0.113, 1.34, t);
  const drop = Math.min(7, 110 - r);
  const end = (2.12 * drop - 0.07 * drop * drop) * (1 - MathUtils.smoothstep(t, 0, 0.15));
  return new Vector3(65 + r * Math.cos(a), y, -503 - r * Math.sin(a) + end);
}

// Distances along the inspection path, starting at the quay. It rises to the crest, then turns under the last arch.
const line = new CatmullRomCurve3([
  [101, -470], [102, -480], [117, -490], [144, -492], [158, -495], [170.7, -503],
  [180, -523], [181, -546], [174, -574], [158, -601], [141, -618],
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

function road({ solid, put, mark }: Tools) {
  for (let i = 0; i <= length; i += 2) {
    const a = path(i), b = path(Math.min(i + 2, length));
    const turn = Math.atan2(a.x - b.x, a.z - b.z);
    const post = path(i, -2.72, 0.22);
    put("weir-post", { ...post, turn });
    if (i === length) break;
    if (i >= 66 && i % 6 === 0) {
      const grate = path(i + 0.4, -2.09);
      mark(GRATE, grate.x, grate.y, grate.z, 0.54, 0.76, turn, true);
    }
    // The top of each collision box follows the grade. Overlap on the inside of bends keeps the floor continuous.
    for (const [side, up, wide, high, surface] of [
      [1.1, 0, 8.2, 19, i < 60 ? "stair" : "concrete"], [-2.72, 1.1, 0.13, 1.1, "steel"], [2.725, 0.55, 0.45, 0.55, "rock"],
    ] as const) {
      const start = path(i, side, up), end = path(i + 2, side, up);
      const mid = start.clone().lerp(end, 0.5);
      const floor = matrixAt({ ...mid, turn });
      const span = start.distanceTo(end);
      const box = part(surface, 0, 0, 0, wide, high, span + 0.08, Math.asin((end.y - start.y) / span))(floor);
      box.center.add(new Vector3(0, -high / 2, 0).applyQuaternion(box.turn));
      solid.push(box);
    }
  }
}

function viaduct({ put, solid, hold, build }: Tools) {
  for (const center of [-42, 0, 42]) {
    const place = { ...bridge(center, 0), turn: bridgeTurn };
    put("weir-arch", place);
    for (const s of [-1, 1]) solid.push(part("steel", 0, 5.54, s * 3.36, 42, 1.1, 0.1)(matrixAt(place)));
    solid.push(part("slab", 0, 4.6, 0, 42, 0.8, 7)(matrixAt(place)));
    for (let x = -17.5; x < 18; x++) {
      const foot = -8 + 10 * Math.sqrt(1 - (x / 18) ** 2);
      solid.push(part("concrete", x, (foot + 4.4) / 2, 0, 1, 4.4 - foot, 6.4)(matrixAt(place)));
    }
    for (const s of [-1, 1]) hold(...Array.from({ length: 20 }, (_, i) => {
      const a = (5 + i * 2) * Math.PI / 48;
      return bridge(center + 18 * Math.cos(a), -8.19 + 10 * Math.sin(a), s * 3);
    }));
  }
  // A short covered cut carries each end into the hillside.
  for (const s of [-1, 1]) {
    const end = matrixAt({ ...bridge(s * 63, 0), turn: bridgeTurn });
    build("boards", part("boards", s * 2, 1.5, 0, 6, 7, 7)(end), part("boards", s * 2, 10.2, 0, 6, 1.2, 7)(end));
    for (const side of [-1, 1]) build("weir_lime", part("weir_lime", s * 2, 7.3, side * 2.9, 6, 4.6, 1.2)(end));
    build("ink", part("ink", s * 2.7, 7.3, 0, 0.2, 4.6, 4.8)(end));
  }
  for (const x of [-63, -21, 21, 63]) {
    const base = matrixAt({ ...bridge(x, 0), turn: bridgeTurn });
    if (Math.abs(x) === 21) put("weir-socket", { ...bridge(x, 3.06, 3.36), turn: bridgeTurn });
    build("weir_lime", part("weir_lime", 0, -18, 0, 6, 20.1, 6.4)(base));
    build("concrete_dark", part("concrete_dark", 0, -11, 0, 6.15, 1.2, 6.55)(base));
    solid.push(part("boards", 0, -1.5, 0, 6, 13, 6.4)(base));
  }
}

// The plain valley slope continues along all three sides of the cut. Closer to the path it gives way to a rock shelf.
const shore = [
  [-480, 111], [-487, 156], [-495, 169], [-508, 180], [-525, 186], [-550, 186],
  [-577, 179], [-601, 165], [-617, 152], [-630, 134], [-640, 116],
];
export function ground(x: number, z: number) {
  const i = Math.max(1, shore.findIndex(([at]) => z >= at));
  const a = shore[i - 1], b = shore[i];
  const edge = lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0]));
  const slope = -25.5 + (x - 116) * 0.8;
  const back = x - edge;
  const hill = -10 + back * (back < 0 ? 3.2 : 0.98) + 1.6 * Math.sin(x / 4 + z / 8);
  const cape = Math.min((x - 102) * 1.32, (-z - 624) * 1.8, (x - 153) * -2.6) + 0.9 * Math.sin(x * 1.2 + z);
  const join = MathUtils.smoothstep(Math.min(-480 - z, z + 640, 220 - x), 0, 9);
  return lerp(slope, Math.max(-34, hill, cape), join);
}

function land({ place, put, solid }: Tools) {
  const roll = random(784);
  const up = new Vector3(0, 1, 0);
  for (let z = -481; z > -640; z -= 2) for (let x = 81; x < 220; x += 2) {
    const w = ground(x - 1, z), e = ground(x + 1, z), n = ground(x, z - 1), s = ground(x, z + 1);
    const y = ground(x, z);
    if (Math.max(w, e, n, s) < -26 || (y < -12 && z < -504 && z > -610)) continue;
    const normal = new Vector3(w - e, 2, n - s).normalize();
    const turn = new Quaternion().setFromUnitVectors(up, normal);
    const half = new Vector3(1.15 / Math.hypot(normal.y, normal.z), 1.2, 1.15 / Math.hypot(normal.y, normal.x));
    solid.push({ center: new Vector3(x, y, z).addScaledVector(normal, -half.y), half, turn, surface: "rock" });
    if (y > -4 && roll() < 0.29) put("weir-oak", { x, y: y - 0.4, z, turn: roll() * 6, scale: 0.7 + roll() * 1.1 });
  }
  const rock = (x: number, y: number, z: number, w: number, h: number, d: number, turn = roll() - 0.5) => {
    const base = matrixAt({ x, y, z, turn }).scale(new Vector3(w, h, d));
    place("weir-rock", base);
    solid.push(part("rock", 0, -0.5, 0, 0.83, 1, 0.83)(base));
  };
  for (let x = 82; x < 124; x += 2.4) for (let z = -610; z > -631; z -= 4) {
    const y = Math.min(11, (x - 108) * 1.08, (-z - 615) * 1.5) + roll() * 5;
    if (y < -27) continue;
    rock(x, y, z, 4 + roll() * 3, y + 35, 6);
    if (y > -8) put("weir-oak", { x, y: y - 0.5, z, scale: 0.75 + roll() * 0.8 });
  }
  for (let d = 64; d < length - 4; d += 2) {
    const r = path(d, 6.7 + roll() * 1.8);
    const h = 1 + roll() * 5;
    rock(r.x, r.y + h, r.z, 4, h + 14, 4 + roll() * 3);
    if (roll() < 0.63) put("bush", { x: r.x, y: r.y + h, z: r.z, scale: 2 });
    if (roll() < 0.3) put("weir-oak", { x: r.x, y: r.y + h - 0.3, z: r.z, scale: 1.2 });
  }
  for (const side of [-1, 1]) {
    const p = bridge(66, 0, side * 5);
    rock(p.x, 11, p.z, 8, 26, 4, bridgeTurn);
    put("weir-oak", { x: p.x, y: 10.7, z: p.z });
  }
  for (let i = 0; i < 7; i++) rock(186 + i * 1.8, -8.4 + i * 1.5, -543, 3.8, 25, 5, 0);
}

export const weir: Place = {
  name: "weir",
  shapes: {
    "weir-oak": [part("wood", 0.1, 1.6, 0, 0.44, 3.2, 0.44)],
  },
  area: [80, 220, -640, -480],
  weather: "spray",
  views: {
    crest: { stand: [170, -10, -503], yaw: 0.037, pitch: -0.139, weather: "spray", fov: 49 },
    "from-the-pier": { stand: [24, -24, -484], yaw: -0.89, pitch: -0.041, weather: "spray", fov: 43 },
  },
  layOut(tools) {
    road(tools);
    viaduct(tools);
    land(tools);
  },
};
