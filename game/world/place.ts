// Small helpers for placing things in the city. No rendering here.
import { Matrix4, Quaternion, Vector3 } from "three";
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

export type Spot = { x: number; y: number; z: number; turn?: number; scale?: number };
const UP = new Vector3(0, 1, 0);
export const matrixAt = ({ x, y, z, turn = 0, scale = 1 }: Spot) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(scale, scale, scale));

/** A box given by its top surface: center x, top y, center z, then width, height and depth. */
export const boxAt = (x: number, top: number, z: number, width: number, height: number, depth: number, surface = "wall"): Box => ({
  center: new Vector3(x, top - height / 2, z), half: new Vector3(width / 2, height / 2, depth / 2), turn: new Quaternion(), surface,
});
