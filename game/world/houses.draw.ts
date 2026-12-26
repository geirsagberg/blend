// Draws the fronts and hipped roofs of the ordinary houses, as two meshes for the whole city.
import * as THREE from "three";
import { paint } from "../look/paint";
import { type Front, fronts, slopes } from "./houses";

/** Splits a flat outline into triangles that share its first corner. */
const fan = (count: number) => Array.from({ length: count - 2 }, (_, i) => [0, i + 1, i + 2]).flat();

function mesh(outlines: THREE.Vector3[][], surface: string, extra?: (geometry: THREE.BufferGeometry) => void) {
  const [position, normal, index]: number[][] = [[], [], []];
  for (const corners of outlines) {
    const first = position.length / 3;
    const out = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
    for (const corner of corners) {
      position.push(...corner);
      normal.push(...out);
    }
    index.push(...fan(corners.length).map((i) => first + i));
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)).setIndex(index);
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  extra?.(geometry);
  const made = new THREE.Mesh(geometry, paint(surface));
  made.castShadow = made.receiveShadow = true;
  return made;
}

export function drawHouses() {
  const each = (values: (front: Front, corner: number) => number[]) => new THREE.Float32BufferAttribute(fronts.flatMap((front) => front.corners.flatMap((_, i) => values(front, i))), 4);
  return [
    mesh(fronts.map(({ corners }) => corners), "house", (geometry) => {
      geometry.setAttribute("aFace", each(({ at, size }, i) => [...at[i], ...size]));
      geometry.setAttribute("aHouse", each(({ front, seed, brick, awake }) => [front, seed, brick, awake]));
    }),
    mesh(slopes, "slates"),
  ];
}
