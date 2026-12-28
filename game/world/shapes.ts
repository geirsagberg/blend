// The solid parts of the models, as boxes in the model's own space. Small and soft things such as leaves are left out. `drawn.test.ts` finds what is missing.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Box } from "./level";
import { matrixAt } from "./place";

export type Shape = (place: Matrix4) => Box;
const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()];
/** A box given by its middle and its full size, tipped by `tip` radians about the x axis. */
export const part = (surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number, tip = 0): Shape => {
  const own = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tip);
  return (place) => {
    place.decompose(at, turned, size);
    return { center: new Vector3(x, y, z).applyMatrix4(place), half: new Vector3(wide / 2, high / 2, deep / 2).multiply(size), turn: turned.clone().multiply(own), surface };
  };
};

/** A solid part of a model, given by where it begins and ends: x, then up, then forward. */
export const solid = (surface: string, x0: number, x1: number, y0: number, y1: number, n0: number, n1: number): Shape =>
  part(surface, (x0 + x1) / 2, (y0 + y1) / 2, -(n0 + n1) / 2, x1 - x0, y1 - y0, n1 - n0);

/** A slab that leans from one edge up to another, each given by its two ends in x, up and n. It holds Pim on the side that faces up. */
export function leaning(surface: string, [a, b]: number[][], [c, d]: number[][], thick = 1): Shape {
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
/** A railing between two points on the floor, each given by x, up and n. */
export function railing(surface: string, from: number[], to: number[], high: number): Shape {
  const [a, b] = [from, to].map(([x, y, n]) => new Vector3(x, y, -n));
  const back = a.clone().sub(b);
  const flat = Math.hypot(back.x, back.z);
  const middle = a.clone().lerp(b, 0.5).add(new Vector3(0, high / 2, 0));
  const own = matrixAt({ x: 0, y: 0, z: 0, turn: Math.atan2(back.x, back.z) }).multiply(new Matrix4().makeRotationX(-Math.atan2(back.y, flat))).setPosition(middle);
  const wall = part(surface, 0, 0, 0, 0.08, (high * flat) / back.length(), back.length());
  return (place) => wall(place.clone().multiply(own));
}
/** The ribs of an arch, as a row of straight pieces. It has to match `viaduct_arch` in `models/city.py`. */
const arch = Array.from({ length: 8 }, (_, i) => {
  const [a, b] = [i, i + 1].map((k) => -14.4 + 3.6 * k);
  const [ya, yb] = [a, b].map((z) => -2.75 - 7.6 * (z / 14.4) ** 2);
  return part("steel", 0, (ya + yb) / 2, (a + b) / 2, 2.7, 1.1, Math.hypot(3.6, yb - ya), -Math.atan2(yb - ya, 3.6));
});

/** The posts between the ribs and the girders. */
const posts = Array.from({ length: 13 }, (_, i) => -14.4 + 2.4 * i).flatMap((z) => {
  const low = -3.2 - 7.6 * (z / 14.4) ** 2;
  return [-1.25, 1.25].map((x) => part("steel", x, (low - 1.8) / 2, z, 0.17, -1.8 - low, 0.17));
});

/** A ring of a tunnel: floor, walk and walls, and an arch in steps. It has to match `bore` in `models/railway.py`. */
const tunnel = [
  part("concrete", 0, -0.82, 0, 7.4, 1, 3.05),
  part("concrete", 2.8, 0.1, 0, 1.4, 0.94, 3.05),
  ...[-1, 1].flatMap((s) => [[3.5, 2.2, 5.6], [3.1, 5.9, 1.8], [2.5, 7.1, 0.8]].map(([x, y, high]) => part("brick", s * (x + 0.4), y, 0, 0.8, high, 3.05))),
  part("brick", 0, 8.2, 0, 6, 0.7, 3.05),
];

const parapet = [-1, 1].flatMap((s) => [part("slab", s * 8.85, 0.49, 0, 0.42, 0.98, 21), part("slab", 0, 0.49, s * 10.35, 18, 0.98, 0.42)]);
const chimneys = (high: number) => [part("brick", 3.2, high / 2, -6.2, 1.1, high, 1.1), part("brick", 5.4, high / 2, -6.8, 1.1, high, 1.1)];
/** A sloping roof from `rise` high down to nothing over `run` meters. */
const slope = (surface: string, wide: number, z: number, run: number, rise: number, way: number) => part(surface, 0, rise / 2, z, wide, 0.2, Math.hypot(run, rise), way * Math.atan2(rise, run));

/** Too high to climb, even from a jump. */
const trunk = (x: number, z: number) => part("wood", x, 3.5, z, 0.5, 9, 0.5);

export const SHAPES: Record<string, Shape[]> = {
  tree: [part("wood", 0, 1.2, 0, 0.4, 2.4, 0.4)],
  // The trees on the hills. They have to match `oak`, `pine`, `cypress` and `wood` in `models/hills.py`.
  "hill-oak-0": [trunk(0, 0)],
  "hill-oak-1": [trunk(0, 0)],
  "hill-blossom": [trunk(0, 0)],
  "hill-pine": [trunk(0, 0)],
  "hill-cypress": [trunk(0, 0)],
  "hill-wood-0": [trunk(-0.07, -0.23), trunk(3.13, -5.2), trunk(-4.72, -1.62), trunk(-4.64, 3.93), trunk(1.3, 4.61), trunk(6.18, 0.12)],
  "hill-wood-1": [trunk(-0.24, 0), trunk(1.93, -4.24), trunk(-5.15, -3.41), trunk(-3.01, 3.6), trunk(0.56, 4.82), trunk(5.29, 1.83)],
  "solar-fan": [part("steel", 0, 7, -1.5, 1.2, 14, 1.2)],
  "street-lamp": [part("steel", 0, 2.5, 0, 0.2, 5, 0.2)],
  goal: [
    part("steel", 0, 2.1, 0, 4.4, .12, .12),
    part("net", 0, 1.05, .7, 4.4, .08, Math.hypot(2.1, 1.2), Math.atan2(2.1, 1.2)),
    ...[-2.2, 2.2].flatMap((x) => [
      part("steel", x, 1.05, 0, .12, 2.1, .12),
      part("net", x, .53, .45, .05, 1.06, .9),
      part("net", x, 1.32, .15, .05, .52, .3),
    ]),
  ],
  "home-bay": [part("concrete", 0, 1.4, -4.6, 6, 3.2, 4.6), part("concrete", 0, 0.15, -1.2, 6, 1, 2.4)],
  "hall-bay": [part("brick", 0, 4.8, -0.22, 7, 9.6, 0.44), part("concrete", -3.5, 4.3, 0.2, 0.95, 8.6, 0.5)],
  "balcony-bay": [part("steel", 0, 0, 0.55, 2.5, 0.1, 1.1), part("steel", 0, 0.52, 1.07, 2.5, 1, 0.08)],
  "roof-top": [
    part("brick", -4.6, 1.35, -5.4, 3.4, 2.7, 4.4),
    part("wood", 4, 3, 4, 2.9, 6, 2.9),
    part("brick", 3.2, 1.3, -6.2, 1.1, 2.6, 1.1),
    part("brick", 5.4, 1.3, -6.8, 1.1, 2.6, 1.1),
    ...parapet,
  ],
  "roof-saw": [
    ...parapet,
    ...chimneys(4.2),
    ...[0, 1, 2].flatMap((k) => [slope("zinc", 16.6, 6.5 - k * 6.5, 6.4, 3.4, -1), part("steel", 0, 1.7, 9.67 - k * 6.5, 16.4, 3.4, 0.2)]),
  ],
  "roof-gable": [
    ...chimneys(6),
    ...[-5.25, 5.25].flatMap((z) => [-1, 1].flatMap((s) => [slope("zinc", 17.6, z + (s * 5.25) / 2, 5.25, 4.6, s), part("brick", s * 8.8, 2.6, z, 0.4, 5.2, 3), part("brick", s * 8.8, 1.2, z, 0.4, 2.4, 8), part("steel", s * 9.5, 3.7, z, 1.5, 0.24, 0.16)])),
  ],
  // The drum is round, and three boxes turned over each other come close enough.
  "roof-works": [
    ...parapet,
    ...chimneys(3.4),
    part("steel", -1.5, 2.95, 3.2, 9.2, 5.9, 4),
    part("steel", -1.5, 2.95, 3.2, 4, 5.9, 9.2),
    part("steel", -1.5, 2.95, 3.2, 7, 5.9, 7),
    part("brick", -6.4, 1.3, -7.6, 3, 2.6, 3.4),
    part("ceramic", -1.5, 3.6, -6.5, 0.8, 7.2, 0.8),
  ],
  "oriel-bay": [part("steel", 0, 1.6, 0.42, 2.3, 3.2, 0.86)],
  "main-run": [part("ceramic", 0, 6, 0, 1.7, 1.8, 12), ...[-1, 1].flatMap((x) => [-4, 4].map((z) => part("steel", x * 1.15, 3, z, 0.24, 6, 0.24)))],
  "main-end": [part("ceramic", 0, 6, 0.4, 1.7, 1.8, 3.2), part("ceramic", 0, 3, -1.2, 1.7, 6, 1.7)],
  "beam-bay": [part("steel", 0, 1.1, 0, 4, 1.4, 1.2)],
  "truss-main": [part("ceramic", 0, 2.45, 0, 4, 1.15, 1.15)],
  "truss-main-mended": [part("ceramic", 0, 2.45, 0, 4, 1.15, 1.15)],
  "truss-main-end": [part("ceramic", 1, 2.45, 0, 2.2, 1.15, 1.15), part("ceramic", 2.1, 1.2, 0, 1.15, 2.4, 1.15)],
  "girder-bay": [part("steel", 0, -0.5, 0, 4, 1, 0.46)],
  "hung-main": [part("ceramic", 0, 2.4, 0, 4, 1.3, 1.15)],
  "jib-crane": [part("steel", 3.75, 0.25, 0, 7.5, 0.5, 0.3), part("steel", 0.18, 1.4, 0, 0.36, 4.4, 0.4)],
  "pier-walk": [part("steel", 0, -0.08, 0.5, 3.4, 0.16, 1), part("steel", 0, 0.55, 0.97, 3.4, 1.1, 0.06)],
  "service-bay": [part("steel", -0.68, -0.12, 0.62, 4.85, 0.24, 1.24), part("steel", -0.68, 0.55, 1.2, 4.85, 1.1, 0.06), part("steel", 1.75, 0.55, 0.6, 0.06, 1.1, 1.2)],
  "line-pylon": [part("steel", 0, 0.45, 0, 4.4, 0.4, 0.4)],
  "line-wheel": [part("steel", 0, 0.45, 0, 4.4, 0.6, 0.6)],
  "terrace-lunch": [part("wood", 0, .39, 0, 1.54, .78, .87)],
  "roof-chair": [
    part("wood", 0, .23, 0, .58, .46, .54), part("wood", 0, .72, -.27, .58, .54, .08),
    part("clay", .59, .14, 0, .32, .28, .32),
  ],
  "sail-repair": [
    part("wood", 0, .445, -.14, 2.1, .89, .8),
    part("awning", 0, 2.2, 0, 2.79, .04, 1.8, .3),
    ...[-1, 1].flatMap((s) => [part("wood", s * 1.22, .975, .65, .08, 1.95, .08), part("wood", s * 1.22, 1.175, -.65, .08, 2.35, .08)]),
  ],
  touchline: [
    // The flags at the corners.
    ...[-11.4, 11.4].flatMap((x) => [-15.6, 15.6].map((z) => part("ceramic", x, 0.77, z, 0.05, 1.54, 0.05))),
    ...[6.97, 6.23].map((z) => part("cloth", 11.94, .21, z, .38, .38, .62)),
    part("rubber", 11.71, .12, 5.73, .22, .22, .22),
    part("rubber", 12.02, .08, 7.55, .3, .14, .29),
  ],
  "chess-shade": [
    part("wood", 0, .76, 0, .94, .08, .94), part("steel", 0, .36, 0, .21, .72, .21),
    ...[-1, 1].flatMap((s) => [
      part("wood", 0, .25, s * .82, .47, .5, .47),
      ...[-1, 1].map((d) => part("steel", s * 1.81, (3.13 - s * d * .46) / 2, d * 2.46, .09, 3.13 - s * d * .46, .09)),
    ]),
  ],
  "fruit-crates": [part("wood", 0, 0.5, 0, 1.3, 1, 0.9), part("wood", 1.35, 0.25, -0.1, 1.35, 0.5, 1)],
  cycle: [part("steel", 0, 0.5, 0, 1.7, 1, 0.2)],
  bench: [part("wood", 0, 0.24, 0.3, 2, 0.48, 0.5), part("wood", 0, 0.42, 0.05, 2, 0.84, 0.08)],
  "roof-light": [part("steel", 0, 0.34, 0, 2.2, 0.68, 3), part("steel", 0, 0.95, 0, 0.9, 0.75, 3)],
  "main-drop": [part("ceramic", 0, 2, 0, 1.15, 4, 1.15)],
  "rail-bay": [part("steel", 0, -1, 0, 2.5, 1.7, 6)],
  "rail-walk": [part("tunnel_walk", 1.76, -0.23, 0, 0.83, 0.09, 6), part("steel", 2.15, 0.3, 0, 0.07, 1.37, 6)],
  "viaduct-arch": [...arch, ...posts],
  "tunnel-ring": tunnel,
  "tunnel-niche": tunnel,
  "tunnel-shaft": tunnel,
  "tunnel-patched": tunnel,
  "tunnel-mouth": [
    ...[-1, 1].map((s) => part("limestone", s * 4.55, 3.4, 1.35, 2.1, 12.8, 3.8)),
    ...[-1, 1].map((s) => part("limestone", s * 5.05, 10.3, -0.66, 1.3, 1, 1.1)),
    part("limestone", 0, 9, 1.35, 11.2, 2, 3.8),
    ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k): Shape => {
      const top = 8.4 - k * 2.3;
      const wing = new Matrix4().makeRotationY(-s * 0.3).setPosition(s * (5.9 + k * 0.55), 0, -(1.35 + k * 1.7));
      const wall = part("limestone", 0, (top - 18) / 2, 0, 0.8, top + 18, 1.95);
      return (place) => wall(place.clone().multiply(wing));
    })),
    part("ballast", 0, -2.67, -4.9, 7.6, 4.66, 8.8),
  ],
  "tunnel-vent": [part("brick", 0, 1.4, 0, 2.6, 10.8, 2.6)],
};
