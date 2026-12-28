// The sea in front of the city, as one mesh that follows the eye.
import * as THREE from "three";
import type { Loading } from "../loading";
import { paint, shared } from "../look/paint";
import { CHART, clouds } from "../look/sea";
import { drawSpray } from "../look/spray";
import { DRIFT, WAVES, type Survey, breaks, currents, survey, swell } from "./estuary";
import { PLACES } from "../places";
import { QUAY, bearing, shaft } from "./level";

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Rings around the eye, close together near it and wider apart further out. The last ones reach the horizon. */
export function seaShape() {
  const around = 192;
  const radii = [0];
  while (radii.at(-1)! < 700) radii.push(radii.at(-1)! + Math.max(0.5, radii.at(-1)! * 0.028));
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
/** How much of the swell gets to a spot. It wears down on its way in to the harbor, and runs highest where the fan works drink it. */
function open(x: number, z: number, reach: number) {
  return lerp(reach * lerp(0.4, 0.85, smoothstep(-z, 500, 650)), 1, smoothstep(-Math.hypot(x - mouth.x, z - mouth.z), -170, -70));
}

/** The chart that `look/sea.ts` reads: how open a spot lies, how close to land, whether the sea gets there and how deep it is. */
function chart({ depth, land }: Survey, reach: Float32Array) {
  const [x0, z0, columns, rows] = CHART;
  const data = new Uint8Array(columns * rows * 4);
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const i = row * columns + column;
    const [x, z] = [x0 + (column + 0.5), z0 + (row + 0.5)];
    let close = 0;
    let seen = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (column + a < 0 || column + a >= columns || row + b < 0 || row + b >= rows) continue;
      close += land[i + b * columns + a];
      seen++;
    }
    const wet = z < QUAY || PLACES.some(({ tide }) => tide && x > tide[0] && x < tide[1] && z > tide[2] && z < tide[3]);
    data.set([open(x, z, reach[WAVES.at(x, z)]) * (0.065 + 0.935 * smoothstep(depth[i], 0, 1.2)) * 255, Math.min(1, (close / seen) * 2) * 255, wet ? 255 : 0, clamp(32 + depth[i] * 64, 0, 255)], i * 4);
    // Past its far edge the chart goes on as deep, open sea.
    if (row === 0) data.set([open(x, z, 1) * 255, 0, 255, 255], i * 4);
  }
  const made = new THREE.DataTexture(data, columns, rows);
  made.minFilter = made.magFilter = THREE.LinearFilter;
  made.needsUpdate = true;
  return made;
}

/** A field over the chart for the shaders, which read smoothly between its cells. */
function field({ wide, deep }: { wide: number; deep: number }, data: Float32Array) {
  const made = new THREE.DataTexture(data, wide, deep, THREE.RGBAFormat, THREE.FloatType);
  made.minFilter = made.magFilter = THREE.LinearFilter;
  made.needsUpdate = true;
  return made;
}

export async function drawSea(load: Loading) {
  await load.step("sea");
  const found = survey();
  await load.step("sea", 0.25);
  const { across, along, open, beach, wall } = swell(found);
  await load.step("sea", 0.65);
  const { steady, flood } = currents(found);
  await load.step("sea", 0.85);
  shared.uClouds.value = clouds();
  shared.uChart.value = chart(found, open);
  // Only how far the waves are off a straight course, so that they go on past the edge of the chart.
  shared.uWaves.value = field(WAVES, Float32Array.from(WAVES.each((x, z, i) => [across[i] - x, along[i] - z, beach[i], wall[i]]).flat()));
  shared.uDrift.value = field(DRIFT, Float32Array.from(DRIFT.each((x, z, i) => [steady[i * 2], steady[i * 2 + 1], flood[i * 2], flood[i * 2 + 1]]).flat()));
  const mesh = new THREE.Mesh(seaShape(), paint("sea"));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, spray: drawSpray(breaks(found, wall)), update: (eye: THREE.Vector3) => mesh.position.set(eye.x, 0, eye.z) };
}
