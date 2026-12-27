// Draws the ground of the hills, and the far shores of the estuary.
import * as THREE from "three";
import { paint } from "../look/paint";
import { HEAD, LAND, groundAt, woodsAt } from "./hills";
import { GROUND, MOUTHS, WATER } from "./level";
import { PLACES } from "../places";

/** Lines of a grid from `from` to `to` that also run along the edges of every place, so that its land fits in exactly. */
function lines(stops: [number, number][], from: number, edges: number[]) {
  const out = [from];
  for (const [to, step] of stops) {
    const start = out[out.length - 1];
    const count = Math.round(Math.abs(to - start) / step);
    for (let i = 1; i <= count; i++) out.push(start + ((to - start) * i) / count);
  }
  const [low, high] = [Math.min(...out), Math.max(...out)];
  return [...new Set([...out.filter((v) => edges.every((edge) => Math.abs(edge - v) > 0.8)), ...edges.filter((v) => v > low && v < high)])].sort((a, b) => a - b);
}

/** Gives the land its paint. Only what lies close to the mouth of a tunnel pays for making way there. */
export function dig(land: THREE.BufferGeometry) {
  const [at, index] = [land.getAttribute("position"), land.index!];
  const [far, near]: number[][] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k));
    const close = MOUTHS.some((mouth) => corners.some((corner) => Math.hypot(at.getX(corner) - mouth.at.x, at.getZ(corner) - mouth.at.z) < 16));
    (close ? near : far).push(...corners);
  }
  if (!near.length) return paint("slope");
  land.setIndex([...far, ...near]);
  land.addGroup(0, far.length, 0);
  land.addGroup(far.length, near.length, 1);
  return [paint("slope"), paint("slope", { dug: true })];
}

/** The ground, in stretches along the valley so that those out of view cost nothing. */
export function drawHills() {
  const group = new THREE.Group();
  const outward = lines([[134, 2.4], [262, 3.2], [LAND.out, 11]], 104, PLACES.flatMap(({ area: [x0, x1] }) => [Math.abs(x0), Math.abs(x1)]));
  const middle = Array.from({ length: 25 }, (_, i) => (i / 12 - 1) * 104).slice(1, -1);
  const xs = [...outward.map((x) => -x).reverse(), ...middle, ...outward];
  const zs = lines([[-480, 3.2], [LAND.down, 4.5]], HEAD, PLACES.flatMap(({ area: [, , z0, z1] }) => [z0, z1])).concat(lines([[LAND.up, 9]], HEAD, []).slice(1));
  const height = zs.map((z) => xs.map((x) => groundAt(x, z)));
  /** How closed-in a spot is by the land around it: 0 in a gully, 1 on a spur. */
  const open = (i: number, k: number) => {
    let sum = 0;
    let count = 0;
    for (const reach of [2, 5]) for (const [di, dk] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) {
      const there = height[k + dk * reach]?.[i + di * reach];
      if (there === undefined) continue;
      sum += (there - height[k][i]) / (reach * 3.2);
      count++;
    }
    return THREE.MathUtils.clamp(0.62 - (sum / count) * 1.5, 0, 1);
  };
  /** Whether a place draws the land of a spot itself. */
  const ofPlace = (x: number, z: number) => PLACES.some(({ hilly, area: [x0, x1, z0, z1] }) => !hilly && x > x0 && x < x1 && z > z0 && z < z1);
  const CHUNK = 40;
  for (let from = 0; from < zs.length - 1; from += CHUNK) for (const half of [0, 1]) {
    const [i0, i1] = half ? [xs.length >> 1, xs.length - 1] : [0, xs.length >> 1];
    const to = Math.min(zs.length - 1, from + CHUNK);
    const wide = i1 - i0 + 1;
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const banks: { top: number[]; foot: number[]; out: number[] }[] = [];
    const across = new THREE.Vector3();
    for (let k = from; k <= to; k++) for (let i = i0; i <= i1; i++) {
      const [x, z] = [xs[i], zs[k]];
      position.push(x, height[k][i], z);
      const [l, r, n, f] = [Math.max(0, i - 1), Math.min(xs.length - 1, i + 1), Math.max(0, k - 1), Math.min(zs.length - 1, k + 1)];
      across.set((height[k][l] - height[k][r]) / (xs[r] - xs[l]), 1, (height[n][i] - height[f][i]) / (zs[f] - zs[n])).normalize();
      normal.push(across.x, across.y, across.z);
      uv.push(open(i, k), woodsAt(x, z) / 2);
      if (k === to || i === i1) continue;
      const [cx, cz] = [(x + xs[i + 1]) / 2, (z + zs[k + 1]) / 2];
      if (ofPlace(cx, cz)) continue;
      const floor = (cz < -470 ? WATER : GROUND) - 5;
      if (Math.max(height[k][i], height[k][i + 1], height[k + 1][i], height[k + 1][i + 1]) < floor) continue;
      const at = (k - from) * wide + i - i0;
      // The shorter diagonal follows ledges better.
      if (Math.abs(height[k][i] - height[k + 1][i + 1]) < Math.abs(height[k][i + 1] - height[k + 1][i])) index.push(at, at + wide, at + wide + 1, at, at + wide + 1, at + 1);
      else index.push(at, at + wide, at + 1, at + 1, at + wide, at + wide + 1);
      // Where a place takes over, the land ends in a bank, so that nobody sees in under it.
      const corners = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]];
      corners.forEach(([a, b], side) => {
        const [c, d] = corners[(side + 1) % 4];
        const [out, away] = [Math.sign(b - d), Math.sign(c - a)];
        if (!ofPlace(cx + out * (xs[i + 1] - x), cz + away * (zs[k + 1] - z))) return;
        const [top, next] = [height[b][a], height[d][c]];
        banks.push({ top: [xs[a], top, zs[b], xs[c], next, zs[d]], foot: [xs[a], Math.min(top, floor), zs[b], xs[c], Math.min(next, floor), zs[d]], out: [out, 0, away] });
      });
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
