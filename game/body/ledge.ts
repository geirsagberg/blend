// The edge of a ledge, and how a hand wraps it.
import * as THREE from "three";
import type { Player } from "../movement/player";

/** Where the top and the face of a ledge meet. Every ledge counts as a square edge. */
export type Edge = {
  /** A spot on the edge. */
  at: THREE.Vector3;
  /** Out of the top, and out of the face. */
  up: THREE.Vector3;
  out: THREE.Vector3;
};

/** How far a spot is from the stone, in meters. Inside it is negative. */
export function clearance({ at, up, out }: Edge, spot: THREE.Vector3) {
  const [x, y, z] = [spot.x - at.x, spot.y - at.y, spot.z - at.z];
  const over = x * up.x + y * up.y + z * up.z;
  const off = x * out.x + y * out.y + z * out.z;
  return over <= 0 && off <= 0 ? Math.max(over, off) : Math.hypot(Math.max(over, 0), Math.max(off, 0));
}

export type Ledge = Edge & { across: THREE.Vector3 };

/** The edge that Pim climbs, in the world, and which way it runs to the right of Pim. `late` is how many seconds the picture is behind the last step. Null unless they climb. */
export function ledgeOf(p: Player, late: number): Ledge | null {
  const v = p.vault;
  if (!v?.grip) return null;
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3(-v.direction.z, 0, v.direction.x);
  const across = v.along.clone().multiplyScalar(v.along.dot(right) < 0 ? -1 : 1);
  const at = v.from.clone().addScaledVector(v.direction, v.edge);
  // Pim hangs 30 cm short of where their way meets the edge. Coming at a slant, the hands take it in front of the chest.
  at.addScaledVector(across, -0.27 * v.direction.dot(across));
  at.y += v.rise - 0.03;
  // A train under the ledge has not come as far in the picture.
  at.addScaledVector(p.ground, -late);
  return { at, up, out: across.clone().cross(up), across };
}
