// Whether a sphere touches a box. It knows nothing of the level, so the level can use it while it is laid out.
import { Quaternion, Vector3 } from "three";
import type { Box } from "../world/level";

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
