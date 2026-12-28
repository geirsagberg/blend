import * as THREE from "three";
import { BASIN, sandAt } from "./harbor";

export function sandShape() {
  const [x0, x1, z0, z1] = BASIN;
  const [wide, deep] = [x1 - x0, z1 - z0];
  const sand = new THREE.PlaneGeometry(wide, deep, Math.round(wide * 1.5), Math.round(deep * 1.5)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const at = sand.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setY(i, sandAt(at.getX(i), at.getZ(i)));
  sand.computeVertexNormals();
  return sand;
}
