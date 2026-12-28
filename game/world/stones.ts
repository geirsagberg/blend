// The shape of a stone that has been walked on, driven over and knocked: rounded along the top, with a corner gone here and there.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { Box } from "./level";
import { random } from "./place";

/** A stone in place of a box. `worn` picks its shape. */
export type Stone = Box & { worn?: number };

/** The same stone every time for the same number. The foot is left out, since it stands in the ground. */
export function stoneGeometry({ center, half, turn }: Box, worn: number) {
  const roll = random(Math.floor(worn * 1e6));
  const across = half.x < half.z;
  const [long, deep] = across ? [half.z, half.x] : [half.x, half.z];
  // Small stones such as setts have four corners, and lie in the ground up to their rim. Longer ones also give way along their sides.
  const small = long < 0.25, pieces = small ? 1 : 3;
  const broken = !small && roll() < 0.4 ? Math.floor(roll() * (pieces + 1) * 2) : -1;
  const soft = Math.min(0.02, deep * 0.16);
  const rings: Vector3[][] = [[], [], []];
  for (let i = 0; i < (pieces + 1) * 2; i++) {
    const side = i <= pieces ? 1 : -1, k = i % (pieces + 1);
    const end = k === 0 ? -side : k === pieces ? side : 0;
    const l = side * ((k / pieces) * 2 - 1) * long + (end ? 0 : (roll() - 0.5) * long * 0.3);
    const gone = i === broken ? 0.03 + roll() * 0.05 : 0;
    const back = soft * (0.5 + roll()) + gone, down = small ? 0.014 : Math.min(half.y, soft * (0.4 + 0.8 * roll()) + gone * 0.9);
    const at = (inset: number, y: number) => {
      const [u, v] = [l - end * inset, side * (deep - inset)];
      return new Vector3(across ? v : u, y, across ? -u : v).applyQuaternion(turn).add(center);
    };
    rings[0].push(at(0, -half.y));
    rings[1].push(at(gone * 0.3, half.y - down));
    rings[2].push(at(back, half.y));
  }
  const corners: Vector3[] = [];
  const count = rings[0].length;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    for (const [low, high] of small ? [[rings[1], rings[2]]] : [[rings[0], rings[1]], [rings[1], rings[2]]]) corners.push(low[i], low[j], high[j], low[i], high[j], high[i]);
    if (i > 1) corners.push(rings[2][0], rings[2][i - 1], rings[2][i]);
  }
  const geometry = new BufferGeometry().setFromPoints(corners).setIndex(corners.map((_, i) => i));
  geometry.computeVertexNormals();
  return geometry.setAttribute("uv", new Float32BufferAttribute(new Float32Array(corners.length * 2), 2));
}
