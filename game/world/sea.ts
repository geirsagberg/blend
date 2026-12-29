// The sea in front of the city, as one mesh that follows the eye.
import * as THREE from "three";
import type { Loading } from "../loading";
import { PACKED, fetchAsset } from "../preload";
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

const TIDES = PLACES.flatMap(({ tide }) => (tide ? [tide] : []));
function shuffle4(arr: Float32Array) {
  const src = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  const n = arr.length;
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    out[i] = src[i * 4];
    out[n + i] = src[i * 4 + 1];
    out[2 * n + i] = src[i * 4 + 2];
    out[3 * n + i] = src[i * 4 + 3];
  }
  return out;
}

function unshuffle4(src: Uint8Array, byteOffset: number, count: number) {
  const out = new Uint8Array(count * 4);
  const o0 = byteOffset, o1 = byteOffset + count, o2 = byteOffset + count * 2, o3 = byteOffset + count * 3;
  for (let i = 0; i < count; i++) {
    out[i * 4] = src[o0 + i];
    out[i * 4 + 1] = src[o1 + i];
    out[i * 4 + 2] = src[o2 + i];
    out[i * 4 + 3] = src[o3 + i];
  }
  return new Float32Array(out.buffer);
}

/** Computes the static estuary chart, swell, drift fields and spray spots into a lossless binary buffer for `bake-detail.ts`. */
export function buildSeaBuffer() {
  const found = survey();
  const { across, along, open: reach, beach, wall } = swell(found);
  const { steady, flood } = currents(found);
  const [x0, z0, columns, rows] = CHART;
  const chartData = chartPixels(found, reach);
  const wavesData = new Float32Array(WAVES.wide * WAVES.deep * 4);
  for (let b = 0; b < WAVES.deep; b++) {
    const z = z0 + (b + 0.5) * 2;
    const row = b * WAVES.wide;
    for (let a = 0; a < WAVES.wide; a++) {
      const i = row + a;
      const k = i * 4;
      wavesData[k] = across[i] - (x0 + (a + 0.5) * 2);
      wavesData[k + 1] = along[i] - z;
      wavesData[k + 2] = beach[i];
      wavesData[k + 3] = wall[i];
    }
  }
  const driftLen = DRIFT.wide * DRIFT.deep;
  const driftData = new Float32Array(driftLen * 4);
  for (let i = 0; i < driftLen; i++) {
    const k = i * 4, s = i * 2;
    driftData[k] = steady[s];
    driftData[k + 1] = steady[s + 1];
    driftData[k + 2] = flood[s];
    driftData[k + 3] = flood[s + 1];
  }
  const spots = breaks(found, wall);
  const spotsF32 = new Float32Array(spots.length * 3);
  for (let i = 0; i < spots.length; i++) {
    spotsF32[i * 3] = spots[i].x;
    spotsF32[i * 3 + 1] = spots[i].z;
    spotsF32[i * 3 + 2] = spots[i].steep;
  }
  const wavesShuf = shuffle4(wavesData);
  const driftShuf = shuffle4(driftData);
  const spotsBytes = new Uint8Array(spotsF32.buffer);
  const total = 4 + chartData.length + wavesShuf.length + driftShuf.length + spotsBytes.length;
  const out = new Uint8Array(total);
  new DataView(out.buffer).setUint32(0, spots.length, true);
  let off = 4;
  out.set(chartData, off); off += chartData.length;
  out.set(wavesShuf, off); off += wavesShuf.length;
  out.set(driftShuf, off); off += driftShuf.length;
  out.set(spotsBytes, off);
  return out;
}

function chartPixels({ depth, land }: Survey, reach: Float32Array) {
  const [x0, z0, columns, rows] = CHART;
  const data = new Uint8Array(columns * rows * 4);
  const wWide = WAVES.wide;
  const nTides = TIDES.length;
  for (let row = 0; row < rows; row++) {
    const z = z0 + row + 0.5;
    const rowOff = row * columns;
    const wRow = (row >> 1) * wWide;
    const b0 = row < 2 ? -row : -2, b1 = row + 2 >= rows ? rows - 1 - row : 2;
    for (let column = 0; column < columns; column++) {
      const i = rowOff + column;
      const x = x0 + column + 0.5;
      const k = i * 4;
      if (row === 0) {
        data[k] = (open(x, z, 1) * 255) | 0;
        data[k + 1] = 0;
        data[k + 2] = 255;
        data[k + 3] = 255;
        continue;
      }
      let close = 0, seen = 0;
      const a0 = column < 2 ? -column : -2, a1 = column + 2 >= columns ? columns - 1 - column : 2;
      for (let b = b0; b <= b1; b++) {
        const rBase = i + b * columns;
        for (let a = a0; a <= a1; a++) {
          close += land[rBase + a];
          seen++;
        }
      }
      let wet = z < QUAY;
      if (!wet) {
        for (let t = 0; t < nTides; t++) {
          const td = TIDES[t];
          if (x > td[0] && x < td[1] && z > td[2] && z < td[3]) { wet = true; break; }
        }
      }
      data[k] = (open(x, z, reach[wRow + (column >> 1)]) * (0.065 + 0.935 * smoothstep(depth[i], 0, 1.2)) * 255) | 0;
      data[k + 1] = (Math.min(1, (close / seen) * 2) * 255) | 0;
      data[k + 2] = wet ? 255 : 0;
      data[k + 3] = clamp(32 + depth[i] * 64, 0, 255) | 0;
    }
  }
  return data;
}

/** The chart that `look/sea.ts` reads: how open a spot lies, how close to land, whether the sea gets there and how deep it is. */
function chartTexture(data: Uint8Array) {
  const [, , columns, rows] = CHART;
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

async function loadBakedSea() {
  if (!PACKED || typeof fetch !== "function" || typeof location === "undefined") return null;
  try {
    const res = await fetchAsset("./models/sea.bin");
    if (!res.ok || !res.body) return null;
    const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    const spotCount = new DataView(raw.buffer).getUint32(0, true);
    const [, , columns, rows] = CHART;
    const chartLen = columns * rows * 4;
    const wavesCount = WAVES.wide * WAVES.deep * 4;
    const driftCount = DRIFT.wide * DRIFT.deep * 4;
    let off = 4;
    const chartData = raw.slice(off, off + chartLen); off += chartLen;
    const wavesData = unshuffle4(raw, off, wavesCount); off += wavesCount * 4;
    const driftData = unshuffle4(raw, off, driftCount); off += driftCount * 4;
    const spotsF32 = new Float32Array(raw.buffer.slice(off, off + spotCount * 12));
    const spots: { x: number; z: number; steep: number }[] = new Array(spotCount);
    for (let i = 0; i < spotCount; i++) {
      spots[i] = { x: spotsF32[i * 3], z: spotsF32[i * 3 + 1], steep: spotsF32[i * 3 + 2] };
    }
    return { chartData, wavesData, driftData, spots };
  } catch {
    return null;
  }
}

export async function drawSea(load: Loading) {
  await load.step("sea");
  const baked = await loadBakedSea();
  shared.uClouds.value = clouds();
  let spots: { x: number; z: number; steep: number }[];
  if (baked) {
    shared.uChart.value = chartTexture(baked.chartData);
    shared.uWaves.value = field(WAVES, baked.wavesData);
    shared.uDrift.value = field(DRIFT, baked.driftData);
    spots = baked.spots;
  } else {
    const found = survey();
    await load.step("sea", 0.25);
    const { across, along, open: reach, beach, wall } = swell(found);
    await load.step("sea", 0.65);
    const { steady, flood } = currents(found);
    await load.step("sea", 0.85);
    shared.uChart.value = chartTexture(chartPixels(found, reach));
    // Only how far the waves are off a straight course, so that they go on past the edge of the chart.
    const [x0, z0] = CHART;
    const wavesData = new Float32Array(WAVES.wide * WAVES.deep * 4);
    for (let b = 0; b < WAVES.deep; b++) {
      const z = z0 + (b + 0.5) * 2;
      const row = b * WAVES.wide;
      for (let a = 0; a < WAVES.wide; a++) {
        const i = row + a;
        const k = i * 4;
        wavesData[k] = across[i] - (x0 + (a + 0.5) * 2);
        wavesData[k + 1] = along[i] - z;
        wavesData[k + 2] = beach[i];
        wavesData[k + 3] = wall[i];
      }
    }
    shared.uWaves.value = field(WAVES, wavesData);
    const driftLen = DRIFT.wide * DRIFT.deep;
    const driftData = new Float32Array(driftLen * 4);
    for (let i = 0; i < driftLen; i++) {
      const k = i * 4, s = i * 2;
      driftData[k] = steady[s];
      driftData[k + 1] = steady[s + 1];
      driftData[k + 2] = flood[s];
      driftData[k + 3] = flood[s + 1];
    }
    shared.uDrift.value = field(DRIFT, driftData);
    spots = breaks(found, wall);
  }
  const mesh = new THREE.Mesh(seaShape(), paint("sea"));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, spray: drawSpray(spots), update: (eye: THREE.Vector3) => mesh.position.set(eye.x, 0, eye.z) };
}
