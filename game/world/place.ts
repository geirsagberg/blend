// Small helpers for placing things in the city. No rendering here.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Box } from "./level";

/** A stream of numbers from 0 to 1 that is the same every time. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise over the map, from 0 to 1. */
function hash2(a: number, b: number) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number) {
  const i = Math.floor(x), k = Math.floor(z);
  const dx = x - i, dz = z - k;
  const f = dx * dx * (3 - 2 * dx), g = dz * dz * (3 - 2 * dz);
  const a = hash2(i, k), b = hash2(i + 1, k);
  const c = hash2(i, k + 1), d = hash2(i + 1, k + 1);
  const ab = a + (b - a) * f;
  return ab + (c + (d - c) * f - ab) * g;
}

/** The lower of two heights, rounded where they meet. */
export const lower = (a: number, b: number, round: number) => {
  const t = Math.max(0, round - Math.abs(a - b)) / round;
  return Math.min(a, b) - (t * t * round) / 4;
};

export const AMBER = [1, 0.55, 0.22];
export const PALE = [1, 0.74, 0.46];
/** The pictures on the sheet of marks, row by row. `paint.ts` draws rust and soot itself. */
export const [ESTUARY, CITRUS, TRAIN, SOOT, THREE, TWELVE, SEVEN, DANGER, RUNOFF, RUST, SALTS, MOSS, GRATE, COVER, PATCH] = Array.from({ length: 16 }, (_, i) => i);

export type Spot = { x: number; y: number; z: number; turn?: number; scale?: number };
const UP = new Vector3(0, 1, 0);
/** How far out the roots of a tree meet level ground, in a model at its own size. The trees on the hills have a wide flare, as `roots` in `models/hills.py` draws it. */
const rootsOf = (name: string) => (name.startsWith("hill-") ? 1.3 : 0.17);
/** How deep a tree stands in the ground, so that its roots also reach it on the downhill side. `normal` is the way the ground faces. */
export const sunk = (name: string, scale: number, { x, y, z }: Vector3) => rootsOf(name) * scale * Math.min(1.35, Math.hypot(x, z) / y);
export const matrixAt = ({ x, y, z, turn = 0, scale = 1 }: Spot) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(scale, scale, scale));

/** A box given by its top surface: center x, top y, center z, then width, height and depth. */
export const boxAt = (x: number, top: number, z: number, width: number, height: number, depth: number, surface = "wall"): Box => ({
  center: new Vector3(x, top - height / 2, z), half: new Vector3(width / 2, height / 2, depth / 2), turn: new Quaternion(), surface,
});
