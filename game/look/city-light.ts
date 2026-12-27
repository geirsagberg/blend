// Pre-bakes a 2D map of warm window, shopfront and lamp light pools across the lower city once at startup.
// One texture read per fragment below the steam lights ground, steps, curbs and walls in front of every lit opening.
import * as THREE from "three";
import { BAYS, CORNER, FRONTS, baysIn } from "./houses";
import { GROUND, STEAM, STREET } from "../world/level";
import type { Lamp, Pool } from "../world/city";
import type { Front } from "../world/houses";

/** Bounds of the lower city covered by the lightmap (in world metres). */
export const CITY_LIGHT = { x0: -136, x1: 136, z0: -472, z1: 176, w: 256, h: 512 } as const;

const fract = (x: number) => x - Math.floor(x);
/** Matches `hash` in `look/air.ts` so window pools sit in front of the exact ground-floor bays that are lit. */
function hash3(x: number, y: number, z: number) {
  const a = fract(x * 0.1031);
  const b = fract(y * 0.103);
  const c = fract(z * 0.0973);
  const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33);
  return fract((a + b + 2 * d) * (c + d));
}

/** Collects ground-floor lit windows from ordinary city houses so their warm light reaches the pavement and street. */
function houseWindowPools(fronts: Front[], out: Pool[]) {
  const warmHome: [number, number, number] = [1, 0.54, 0.18];
  const warmWorks: [number, number, number] = [1, 0.46, 0.12];
  for (const wall of fronts) {
    const { corners: [a, b], size: [wide, high], front, seed, awake, closed = 0 } = wall;
    if (a.y > STREET + 1 || front === FRONTS.blind || front > FRONTS.store) continue;
    const base = BAYS[front].ground;
    if (base > high + 0.1) continue;
    const count = baysIn(front, wide);
    const each = (wide - 2 * CORNER) / count;
    const along = b.clone().sub(a);
    const len = along.length();
    if (len < 0.5) continue;
    along.divideScalar(len);
    // Outward normal of the front (matches `right = cross(UP, flatN)` in `look/houses.ts`).
    const nx = along.z;
    const nz = -along.x;
    const side = Math.floor(along.x + 0.5) + 3 * Math.floor(along.z + 0.5);
    for (let col = 0; col < count; col++) {
      if ((closed & (1 << col)) !== 0) continue;
      let lit = false;
      let power = 0.55;
      let radius = Math.max(3.2, each * 0.95);
      let color = warmHome;
      const h = hash3(col + 7 * side, 0, seed * 77);
      if (front === FRONTS.homes) {
        if (h < 0.3) continue; // planked shutters
        lit = h >= 1 - awake * 1.4;
      } else if (front === FRONTS.warehouse) {
        lit = h >= 1 - awake * 0.6;
        power = 0.45;
      } else if (front === FRONTS.workshop) {
        lit = fract(seed * 13 + side * 0.29) <= 0.2 + awake * 3;
        power = 0.85;
        radius = Math.max(4.4, each * 1.05);
        color = warmWorks;
      } else {
        continue; // store ground floors are blind
      }
      if (!lit) continue;
      const s = CORNER + (col + 0.5) * each;
      const wx = a.x + along.x * s;
      const wz = a.z + along.z * s;
      // Offset outward onto the pavement so the warm pool washes the sill foot, pavement and street without bleeding through the building.
      out.push({
        at: new THREE.Vector3(wx + nx * 1.55, a.y + (front === FRONTS.workshop ? 2.4 : 1.7), wz + nz * 1.55),
        radius,
        color: new THREE.Vector3(...color).multiplyScalar(power),
      });
    }
  }
}

/** Rasterizes all lower-city window pools and soft lamp pools into one RGBA8 texture. */
export function buildCityLight(lamps: Lamp[], pools: Pool[], fronts: Front[]) {
  const { x0, x1, z0, z1, w, h } = CITY_LIGHT;
  const dx = (x1 - x0) / w;
  const dz = (z1 - z0) / h;
  const rgb = new Float32Array(w * h * 3);
  const ySum = new Float32Array(w * h);
  const wSum = new Float32Array(w * h);

  const splat = (x: number, y: number, z: number, radius: number, r: number, g: number, b: number) => {
    if (y > STEAM + 2 || radius <= 0.1) return;
    const ix0 = Math.max(0, Math.floor((x - radius - x0) / dx));
    const ix1 = Math.min(w - 1, Math.ceil((x + radius - x0) / dx));
    const iz0 = Math.max(0, Math.floor((z - radius - z0) / dz));
    const iz1 = Math.min(h - 1, Math.ceil((z + radius - z0) / dz));
    const r2 = radius * radius;
    const weight = Math.max(r, g, b);
    for (let iz = iz0; iz <= iz1; iz++) {
      const pz = z0 + (iz + 0.5) * dz - z;
      const pz2 = pz * pz;
      for (let ix = ix0; ix <= ix1; ix++) {
        const px = x0 + (ix + 0.5) * dx - x;
        const d2 = px * px + pz2;
        if (d2 >= r2) continue;
        const t = 1 - d2 / r2;
        const f = t * t;
        const idx = iz * w + ix;
        rgb[idx * 3] += r * f;
        rgb[idx * 3 + 1] += g * f;
        rgb[idx * 3 + 2] += b * f;
        ySum[idx] += y * f * weight;
        wSum[idx] += f * weight;
      }
    }
  };

  const allPools: Pool[] = [...pools];
  houseWindowPools(fronts, allPools);
  for (const { at, radius, color } of allPools) {
    splat(at.x, at.y, at.z, radius, color.x, color.y, color.z);
  }
  // Distant lamps beyond the nearest `LAMPS` still leave a soft warm pool on the ground and adjacent walls.
  for (const { at, reach, color } of lamps) {
    if (at.y > STEAM - 2 || reach > 26 || reach < 2) continue;
    const r = Math.min(reach * 0.72, 9.5);
    splat(at.x, at.y, at.z, r, color.x * 0.28, color.y * 0.28, color.z * 0.28);
  }

  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const wt = wSum[i];
    if (wt <= 1e-4) continue;
    // Soft rolloff keeps overlapping pools rich without clipping to white.
    const tone = (v: number) => Math.min(255, Math.round((v / (1 + v * 0.35)) * 0.5 * 255));
    data[i * 4] = tone(rgb[i * 3]);
    data[i * 4 + 1] = tone(rgb[i * 3 + 1]);
    data[i * 4 + 2] = tone(rgb[i * 3 + 2]);
    const y = Math.max(GROUND, Math.min(GROUND + 24, ySum[i] / wt));
    data[i * 4 + 3] = Math.max(2, Math.min(255, Math.round(((y - GROUND) / 24) * 253) + 2));
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
