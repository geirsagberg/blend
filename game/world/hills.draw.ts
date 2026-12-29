// Draws the ground of the hills, and the far shores of the estuary.
import * as THREE from "three";
import { paint } from "../look/paint";
import { woodsAt } from "./hills";
import { cutsAcross, floorAt, height, ofPlace, xs, zs } from "./land";
import { TUNNEL_ENDS, WATER, tunnelUnder } from "./level";

/** Gives the land its paint. Only what lies close to the mouth of a tunnel pays for making way there. */
export function dig(land: THREE.BufferGeometry) {
  const at = land.getAttribute("position").array as Float32Array;
  const idx = land.index!.array;
  const nMouths = TUNNEL_ENDS.length;
  const mx = new Float64Array(nMouths), mz = new Float64Array(nMouths);
  for (let m = 0; m < nMouths; m++) { mx[m] = TUNNEL_ENDS[m].at.x; mz[m] = TUNNEL_ENDS[m].at.z; }
  const far: number[] = [], near: number[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    const c0 = idx[i], c1 = idx[i + 1], c2 = idx[i + 2];
    let close = false;
    for (let m = 0; m < nMouths; m++) {
      const tx = mx[m], tz = mz[m];
      const dx0 = at[c0 * 3] - tx, dz0 = at[c0 * 3 + 2] - tz;
      if (dx0 * dx0 + dz0 * dz0 < 256) { close = true; break; }
      const dx1 = at[c1 * 3] - tx, dz1 = at[c1 * 3 + 2] - tz;
      if (dx1 * dx1 + dz1 * dz1 < 256) { close = true; break; }
      const dx2 = at[c2 * 3] - tx, dz2 = at[c2 * 3 + 2] - tz;
      if (dx2 * dx2 + dz2 * dz2 < 256) { close = true; break; }
    }
    if (close) near.push(c0, c1, c2);
    else far.push(c0, c1, c2);
  }
  if (!near.length) return paint("slope");
  const out = new Uint32Array(far.length + near.length);
  out.set(far, 0);
  out.set(near, far.length);
  land.setIndex(new THREE.BufferAttribute(out, 1));
  land.addGroup(0, far.length, 0);
  land.addGroup(far.length, near.length, 1);
  return [paint("slope"), paint("slope", { dug: true })];
}

const OPEN_DIRS = [-1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, 1];
/** The ground, in stretches along the valley so that those out of view cost nothing. */
export function drawHills() {
  const group = new THREE.Group();
  const zLen = zs.length, xLen = xs.length;
  /** How closed-in a spot is by the land around it: 0 in a gully, 1 on a spur. */
  const open = (i: number, k: number) => {
    let sum = 0, count = 0;
    const h0 = height[k][i];
    for (let r = 0; r < 2; r++) {
      const reach = r === 0 ? 2 : 5;
      const inv = 1 / (reach * 3.2);
      for (let d = 0; d < 12; d += 2) {
        const nk = k + OPEN_DIRS[d + 1] * reach;
        if (nk < 0 || nk >= zLen) continue;
        const ni = i + OPEN_DIRS[d] * reach;
        if (ni < 0 || ni >= xLen) continue;
        sum += (height[nk][ni] - h0) * inv;
        count++;
      }
    }
    return THREE.MathUtils.clamp(0.62 - (sum / count) * 1.5, 0, 1);
  };
  const CHUNK = 40;
  for (let from = 0; from < zLen - 1; from += CHUNK) for (const half of [0, 1]) {
    const [i0, i1] = half ? [xLen >> 1, xLen - 1] : [0, xLen >> 1];
    const to = Math.min(zLen - 1, from + CHUNK);
    const wide = i1 - i0 + 1;
    const gridVerts = (to - from + 1) * wide;
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const banks: { top: number[]; foot: number[]; out: number[] }[] = [];
    for (let k = from; k <= to; k++) {
      const z = zs[k], hRow = height[k];
      const nRow = height[Math.max(0, k - 1)], fRow = height[Math.min(zLen - 1, k + 1)];
      const invZ = 1 / (zs[Math.min(zLen - 1, k + 1)] - zs[Math.max(0, k - 1)]);
      for (let i = i0; i <= i1; i++) {
        const x = xs[i], y = hRow[i];
        position.push(x, y, z);
        const l = Math.max(0, i - 1), r = Math.min(xLen - 1, i + 1);
        let nx = (hRow[l] - hRow[r]) / (xs[r] - xs[l]), ny = 1, nz = (nRow[i] - fRow[i]) * invZ;
        const nLen = Math.hypot(nx, ny, nz);
        normal.push(nx / nLen, ny / nLen, nz / nLen);
        uv.push(open(i, k), woodsAt(x, z, y) / 2);
        if (k === to || i === i1) continue;
        const cx = (x + xs[i + 1]) * 0.5, cz = (z + zs[k + 1]) * 0.5;
        if (ofPlace(cx, cz)) continue;
        const floor = floorAt(cz);
        const h10 = hRow[i + 1], h01 = height[k + 1][i], h11 = height[k + 1][i + 1];
        if (y < floor && h10 < floor && h01 < floor && h11 < floor) continue;
        const at = (k - from) * wide + i - i0;
        if (cutsAcross(i, k)) index.push(at, at + wide, at + wide + 1, at, at + wide + 1, at + 1);
        else index.push(at, at + wide, at + 1, at + 1, at + wide, at + wide + 1);
        // Where a place takes over, the land ends in a bank, so that nobody sees in under it.
        const corners = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]];
        const dx = xs[i + 1] - x, dz = zs[k + 1] - z;
        for (let side = 0; side < 4; side++) {
          const [a, b] = corners[side], [c, d] = corners[(side + 1) & 3];
          const out = Math.sign(b - d), away = Math.sign(c - a);
          if (!ofPlace(cx + out * dx, cz + away * dz)) continue;
          const top = height[b][a], next = height[d][c];
          // A bank can cross the track well beyond the portal. Stop it above the arch.
          const base = Math.max(floor, tunnelUnder((xs[a] + xs[c]) * 0.5, (zs[b] + zs[d]) * 0.5, Math.hypot(xs[c] - xs[a], zs[d] - zs[b]) * 0.5));
          banks.push({ top: [xs[a], top, zs[b], xs[c], next, zs[d]], foot: [xs[a], Math.min(top, base), zs[b], xs[c], Math.min(next, base), zs[d]], out: [out, 0, away] });
        }
      }
    }
    for (const { top, foot, out } of banks) {
      const at = position.length / 3;
      position.push(...top, ...foot);
      normal.push(...out, ...out, ...out, ...out);
      uv.push(0.3, 0, 0.3, 0, 0.3, 0, 0.3, 0);
      index.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
    }
    if (!index.length) continue;
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
      .setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
      .setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
      .setIndex(index);
    const mesh = new THREE.Mesh(geometry, dig(geometry));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** The shores further out, one behind the other: how far away, how high, where along the horizon from and to in degrees, and a seed.
 * 0 is straight down the valley and 90 to the right. */
const SHORES = [
  { away: 1150, high: 200, from: -100, to: -9, seed: 3 },
  { away: 1500, high: 105, from: 17, to: 110, seed: 8 },
  { away: 1900, high: 190, from: -120, to: -2, seed: 5 },
  { away: 2300, high: 95, from: -30, to: 45, seed: 11 },
  { away: 2500, high: 170, from: 28, to: 330, seed: 14 },
];
export function drawFarShores() {
  const group = new THREE.Group();
  for (const { away, high, from, to, seed } of SHORES) {
    const steps = Math.round((to - from) * 2.6);
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const rows = [[0, 0], [0.02, 0.16], [0.07, 0.42], [0.11, 0.66], [0.18, 0.86], [0.26, 1], [0.4, 0.8]];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = THREE.MathUtils.degToRad(from + (to - from) * t);
      const wave = (rate: number, shift: number) => Math.sin(a * rate + seed * shift);
      const rise = 0.6 + 0.2 * wave(9, 1.7) + 0.13 * wave(21, 2.3) + 0.07 * wave(47, 3.1) + 0.04 * wave(103, 1.1);
      const ends = Math.min(1, t * 3.2, (1 - t) * 3.2) ** 0.9;
      rows.forEach(([out, up], row) => {
        const spur = 1 + out + 0.05 * wave(33, 1.3 + row * 0.23) * up + 0.025 * wave(88, 0.7 + row * 0.31);
        position.push(Math.sin(a) * away * spur, WATER - 3 + high * rise * ends * up * (1 + 0.12 * wave(61 + row * 7, row)), -200 - Math.cos(a) * away * spur);
        uv.push(0.65 + 0.35 * wave(33, 1.3 + row * 0.23), 1);
        if (i === steps || row === rows.length - 1) return;
        const [at, wide] = [i * rows.length + row, rows.length];
        index.push(at, at + wide, at + 1, at + wide, at + wide + 1, at + 1);
      });
    }
    const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, paint("slope")));
  }
  return group;
}
