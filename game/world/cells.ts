// Sorts solid boxes into squares on the map, so a question about one spot only looks at what is near it.
import { Vector3 } from "three";
import type { Box } from "./level";

export const CELL = 12;
export const cellKey = (x: number, z: number) => (x + 500) * 1000 + z + 500;

/** The index of every box, by the squares that it reaches into. */
export function cellsOf(boxes: Box[]) {
  const cells = new Map<number, number[]>();
  const side = new Vector3();
  boxes.forEach(({ center, half, turn }, index) => {
    let [wide, deep] = [0, 0];
    for (const axis of ["x", "y", "z"] as const) {
      side.set(0, 0, 0)[axis] = half[axis];
      side.applyQuaternion(turn);
      wide += Math.abs(side.x);
      deep += Math.abs(side.z);
    }
    for (let x = Math.floor((center.x - wide) / CELL); x <= Math.floor((center.x + wide) / CELL); x++)
      for (let z = Math.floor((center.z - deep) / CELL); z <= Math.floor((center.z + deep) / CELL); z++) {
        const cell = cells.get(cellKey(x, z));
        if (cell) cell.push(index);
        else cells.set(cellKey(x, z), [index]);
      }
  });
  return cells;
}
