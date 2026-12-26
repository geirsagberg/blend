// The sea in front of the city, as one mesh that follows the eye.
import * as THREE from "three";
import { paint, shared } from "../look/paint";
import { CHART, clouds } from "../look/sea";
import { groundAt } from "./hills";
import { PLACES } from "../places";
import { QUAY, WATER, bearing, shaft } from "./level";

const { lerp, smoothstep } = THREE.MathUtils;

/** Rings around the eye, close together near it and wider apart further out. The last ones reach the horizon. */
export function seaShape() {
  const around = 384;
  const radii = [0];
  while (radii.at(-1)! < 700) radii.push(radii.at(-1)! + Math.max(0.35, radii.at(-1)! * 0.017));
  radii.push(1100, 1800, 3200);
  const position = new Float32Array(radii.length * around * 3);
  const index: number[] = [];
  radii.forEach((r, ring) => {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      position.set([Math.cos(a) * r, 0, -Math.sin(a) * r], (ring * around + i) * 3);
      if (!ring) continue;
      const [here, next] = [ring * around + i, ring * around + ((i + 1) % around)];
      index.push(here - around, here, next, here - around, next, next - around);
    }
  });
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position, 3)).setIndex(index);
  shape.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return shape;
}

const mouth = new THREE.Vector3(0, 0, 60).applyAxisAngle(new THREE.Vector3(0, 1, 0), bearing).add(shaft);
/** How much of the swell gets to a spot. The harbor and the water under the weir lie sheltered, and it runs highest where the fan works drink it. */
function open(x: number, z: number) {
  const out = lerp(lerp(0.2, 0.5, smoothstep(x, 10, 50)), 0.85, smoothstep(-z, 500, 650));
  return lerp(out, 1, smoothstep(-Math.hypot(x - mouth.x, z - mouth.z), -170, -70));
}

/** The chart that `look/sea.ts` reads: how open a spot lies, how close to land, and whether the sea gets there. */
function chart() {
  const step = 3;
  const [x0, z0, wide, deep] = CHART;
  const [columns, rows] = [wide / step, deep / step];
  const depth = Float32Array.from({ length: columns * rows }, (_, i) => {
    const [x, z] = [x0 + ((i % columns) + 0.5) * step, z0 + (Math.floor(i / columns) + 0.5) * step];
    for (const place of PLACES) {
      const bed = place.seabed?.(x, z);
      if (bed !== undefined) return WATER - bed;
    }
    return WATER - groundAt(x, z);
  });
  const land = depth.map((deep, i) => Number(deep < 0.4 || PLACES.some((place) => place.cliff?.(x0 + ((i % columns) + 0.5) * step, z0 + (Math.floor(i / columns) + 0.5) * step))));
  const data = new Uint8Array(columns * rows * 4);
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const i = row * columns + column;
    const [x, z] = [x0 + (column + 0.5) * step, z0 + (row + 0.5) * step];
    let close = 0;
    let seen = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (column + a < 0 || column + a >= columns || row + b < 0 || row + b >= rows) continue;
      close += land[i + b * columns + a];
      seen++;
    }
    const wet = z < QUAY || PLACES.some(({ tide }) => tide && x > tide[0] && x < tide[1] && z > tide[2] && z < tide[3]);
    data.set([open(x, z) * smoothstep(depth[i], 0.3, 2) * 255, Math.min(1, (close / seen) * 2) * 255, wet ? 255 : 0, 255], i * 4);
  }
  const made = new THREE.DataTexture(data, columns, rows);
  made.minFilter = made.magFilter = THREE.LinearFilter;
  made.needsUpdate = true;
  return made;
}

export function drawSea() {
  shared.uClouds.value = clouds();
  shared.uChart.value = chart();
  const mesh = new THREE.Mesh(seaShape(), paint("sea"));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, update: (eye: THREE.Vector3) => mesh.position.set(eye.x, 0, eye.z) };
}
