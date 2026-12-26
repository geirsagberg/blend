// Geometry queries against the level's boxes.
import { Quaternion, Vector3 } from "three";
import type { Box } from "../world/level";
import { near, solids } from "../world/solids";

/** Slopes to run up, never to climb over. */
export const STAIRS = new Set(["stair", "steel_stair"]);

const local = new Vector3();
const nearest = new Vector3();
const inverse = new Quaternion();

/** Pushes a sphere out of a box. Returns the depth and writes the direction, or returns 0 when clear. */
export function overlap(box: Box, center: Vector3, radius: number, normal: Vector3) {
  local.copy(center).sub(box.center);
  const reach = box.half.x + box.half.y + box.half.z + radius;
  if (local.lengthSq() > reach * reach) return 0;
  local.applyQuaternion(inverse.copy(box.turn).invert());
  nearest.copy(local);
  nearest.x = Math.max(-box.half.x, Math.min(box.half.x, nearest.x));
  nearest.y = Math.max(-box.half.y, Math.min(box.half.y, nearest.y));
  nearest.z = Math.max(-box.half.z, Math.min(box.half.z, nearest.z));
  normal.copy(local).sub(nearest);
  const distance = normal.length();
  if (distance > radius) return 0;
  if (distance > 1e-6) {
    normal.divideScalar(distance).applyQuaternion(box.turn);
    return radius - distance;
  }
  // The centre is inside: leave through the closest face.
  const [dx, dy, dz] = [box.half.x - Math.abs(local.x), box.half.y - Math.abs(local.y), box.half.z - Math.abs(local.z)];
  const depth = Math.min(dx, dy, dz);
  if (depth === dy) normal.set(0, Math.sign(local.y) || 1, 0);
  else if (depth === dx) normal.set(Math.sign(local.x) || 1, 0, 0);
  else normal.set(0, 0, Math.sign(local.z) || 1);
  normal.applyQuaternion(box.turn);
  return depth + radius;
}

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
  return best;
}
