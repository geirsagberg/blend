// Geometry queries against the level's boxes.
import { Quaternion, Vector3 } from "three";
import type { Box } from "../world/level";
import { landAlong } from "../world/land";
import { HILL, near, solids } from "../world/solids";

/** Slopes to run up, never to climb over. */
export const STAIRS = new Set(["stair", "steel_stair"]);

const inverse = new Quaternion();

const from = new Vector3();
const along = new Vector3();
/** Height above the feet of a low obstacle within `reach` metres ahead, or 0. */
export function obstacleAhead(feet: Vector3, heading: Vector3, reach: number) {
  const hit = { box: -1 };
  const chest = feet.clone();
  chest.y += 0.6;
  if (raycast(chest, heading, reach, hit) === Number.POSITIVE_INFINITY) return 0;
  const { surface, center, half } = solids[hit.box];
  return STAIRS.has(surface) ? 0 : center.y + half.y - feet.y;
}

/** Distance to the first box along a ray, or Infinity. */
export function raycast(origin: Vector3, direction: Vector3, length: number, hit?: { box: number }) {
  let best = Number.POSITIVE_INFINITY;
  for (const index of near(origin.x, origin.z, origin.x + direction.x * length, origin.z + direction.z * length, 0.1)) {
    const box = solids[index];
    // Most boxes are nowhere near the ray, and this is the quickest way to tell.
    from.copy(origin).sub(box.center);
    const ahead = Math.max(0, Math.min(length, -from.dot(direction)));
    if (from.addScaledVector(direction, ahead).lengthSq() > box.half.lengthSq()) continue;
    inverse.copy(box.turn).invert();
    from.copy(origin).sub(box.center).applyQuaternion(inverse);
    along.copy(direction).applyQuaternion(inverse);
    let enter = 0;
    let leave = Math.min(length, best);
    for (const axis of ["x", "y", "z"] as const) {
      const speed = along[axis];
      if (Math.abs(speed) < 1e-9) {
        if (Math.abs(from[axis]) > box.half[axis]) leave = -1;
        continue;
      }
      const a = (-box.half[axis] - from[axis]) / speed;
      const b = (box.half[axis] - from[axis]) / speed;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
      if (enter > leave) break;
    }
    if (enter > leave) continue;
    best = enter;
    if (hit) hit.box = index;
  }
  const land = landAlong(origin, direction, Math.min(length, best));
  if (land === Number.POSITIVE_INFINITY) return best;
  if (hit) hit.box = HILL;
  return land;
}
