// How the water moves in the estuary: how the swell gets to every spot, and which way the current runs there.
import * as THREE from "three";
import { CHART } from "../look/sea";
import { PLACES } from "../places";
import { crest } from "../places/weir/weir";
import { city } from "./city";
import { groundAt } from "./hills";
import { QUAY, WATER, bearing, shaft } from "./level";
import { random } from "./place";

const { lerp, smoothstep } = THREE.MathUtils;
const [X0, Z0, WIDE, DEEP] = CHART;
const SEABED_PLACES = PLACES.filter((p) => p.seabed);
const CLIFF_PLACES = PLACES.filter((p) => p.cliff);

/** How high the ground under the water lies. Where places meet, the highest covers the rest. */
export function bedAt(x: number, z: number) {
  let found = false;
  let best = -Infinity;
  for (let i = 0; i < SEABED_PLACES.length; i++) {
    const v = SEABED_PLACES[i].seabed!(x, z);
    if (v !== undefined) {
      if (!found || v > best) best = v;
      found = true;
    }
  }
  return found ? best : groundAt(x, z);
}

/** The depth of every square meter of the chart, and whether something solid stands there. */
export function survey() {
  const depth = new Float32Array(WIDE * DEEP);
  const land = new Uint8Array(WIDE * DEEP);
  const nCliffs = CLIFF_PLACES.length;
  for (let row = 0; row < DEEP; row++) {
    const z = Z0 + row + 0.5;
    const base = row * WIDE;
    for (let col = 0; col < WIDE; col++) {
      const x = X0 + col + 0.5;
      const d = WATER - bedAt(x, z);
      depth[base + col] = d;
      let isLand = d < 0;
      if (!isLand) {
        for (let c = 0; c < nCliffs; c++) {
          if (CLIFF_PLACES[c].cliff!(x, z)) { isLand = true; break; }
        }
      }
      land[base + col] = isLand ? 1 : 0;
    }
  }
  // Mark the footprints of walls and piers where they cross still water.
  for (let s = 0; s < city.solid.length; s++) {
    const { center, half, turn, surface } = city.solid[s];
    if (surface === "sand" || center.y - half.y > WATER || center.y + half.y < WATER) continue;
    const radius = Math.ceil(Math.hypot(half.x, half.z));
    const b0 = Math.max(0, Math.floor(center.z - Z0) - radius);
    const b1 = Math.min(DEEP - 1, Math.floor(center.z - Z0 + radius));
    const a0 = Math.max(0, Math.floor(center.x - X0) - radius);
    const a1 = Math.min(WIDE - 1, Math.floor(center.x - X0 + radius));
    if (b0 > b1 || a0 > a1) continue;
    const cx = center.x, cy = center.y, cz = center.z;
    const hx = half.x, hy = half.y, hz = half.z;
    const qx = -turn.x, qy = -turn.y, qz = -turn.z, qw = turn.w;
    const rot = qx !== 0 || qy !== 0 || qz !== 0;
    const py = WATER - cy;
    if (!rot) {
      if (Math.abs(py) > hy) continue;
      for (let b = b0; b <= b1; b++) {
        if (Math.abs(Z0 + b + 0.5 - cz) > hz) continue;
        const rowOff = b * WIDE;
        for (let a = a0; a <= a1; a++) {
          if (Math.abs(X0 + a + 0.5 - cx) <= hx) land[rowOff + a] = 1;
        }
      }
    } else {
      const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
      const xx = qx * x2, xy = qx * y2, xz = qx * z2;
      const yy = qy * y2, yz = qy * z2, zz = qz * z2;
      const wx = qw * x2, wy = qw * y2, wz = qw * z2;
      const m00 = 1 - (yy + zz), m01 = xy - wz, m02 = xz + wy;
      const m10 = xy + wz, m11 = 1 - (xx + zz), m12 = yz - wx;
      const m20 = xz - wy, m21 = yz + wx, m22 = 1 - (xx + yy);
      for (let b = b0; b <= b1; b++) {
        const pz = Z0 + b + 0.5 - cz;
        const rowOff = b * WIDE;
        const bx = m01 * py + m02 * pz, by = m11 * py + m12 * pz, bz = m21 * py + m22 * pz;
        for (let a = a0; a <= a1; a++) {
          const px = X0 + a + 0.5 - cx;
          if (Math.abs(m00 * px + bx) <= hx && Math.abs(m20 * px + bz) <= hz && Math.abs(m10 * px + by) <= hy) land[rowOff + a] = 1;
        }
      }
    }
  }
  return { depth, land };
}
export type Survey = ReturnType<typeof survey>;

/** A grid over the chart with a cell every so many meters. */
const grid = (cell: number) => {
  const [wide, deep] = [WIDE / cell, DEEP / cell];
  return {
    wide, deep,
    each: <T>(make: (x: number, z: number, i: number) => T) => Array.from({ length: wide * deep }, (_, i) => make(X0 + ((i % wide) + 0.5) * cell, Z0 + (Math.floor(i / wide) + 0.5) * cell, i)),
    at: (x: number, z: number) => Math.floor((z - Z0) / cell) * wide + Math.floor((x - X0) / cell),
    isRim: (i: number) => i < wide || i >= wide * (deep - 1) || i % wide === 0 || i % wide === wide - 1,
  };
};
const meters = grid(1);
export const WAVES = grid(2);
export const DRIFT = grid(4);

const COS_B = Math.cos(bearing);
const SIN_B = Math.sin(bearing);
const SHAFT_X = shaft.x, SHAFT_Z = shaft.z;
/** The duct of the fan works is open water, whatever stands in it. */
const inDuct = (x: number, z: number) => {
  const dx = x - SHAFT_X, dz = z - SHAFT_Z;
  const side = dx * COS_B - dz * SIN_B;
  const out = dx * SIN_B + dz * COS_B;
  return Math.abs(side) < 32 && out > -100 && out < 34;
};

const NEVER = 1e6;
/** Lets a front spread from the cells that have a time already, by visiting them all from each corner in turn. It takes `slow` for a meter, and never enters a cell where that is 0. */
function spread(time: Float32Array, slow: Float64Array) {
  const { wide, deep } = WAVES;
  for (let n = 0; n < 12; n++) {
    const revB = (n & 1) !== 0, revA = (n & 2) !== 0;
    for (let b = 1; b < deep - 1; b++) {
      const row = (revB ? deep - 1 - b : b) * wide;
      for (let a = 1; a < wide - 1; a++) {
        const i = row + (revA ? wide - 1 - a : a);
        const cost = slow[i] * 2;
        if (!cost) continue;
        const tL = time[i - 1], tR = time[i + 1];
        const p = tL < tR ? tL : tR;
        const tU = time[i - wide], tD = time[i + wide];
        const q = tU < tD ? tU : tD;
        const diff = p - q;
        const meet = (diff < 0 ? -diff : diff) < cost ? (p + q + Math.sqrt(2 * cost * cost - diff * diff)) * 0.5 : (p < q ? p : q) + cost;
        if (meet < time[i]) time[i] = meet;
      }
    }
  }
  return time;
}

/** Softens a field where two fronts meet. */
function soften(field: Float32Array<ArrayBuffer>) {
  const { wide, deep } = WAVES;
  const len = wide * deep;
  let src = field;
  let dst = new Float32Array(len);
  for (let n = 0; n < 6; n++) {
    dst.set(src.subarray(0, wide), 0);
    dst.set(src.subarray(len - wide), len - wide);
    for (let b = 1; b < deep - 1; b++) {
      const row = b * wide;
      dst[row] = src[row];
      dst[row + wide - 1] = src[row + wide - 1];
      for (let a = 1; a < wide - 1; a++) {
        const i = row + a;
        dst[i] = src[i] * 0.5 + (src[i - 1] + src[i + 1] + src[i - wide] + src[i + wide]) * 0.125;
      }
    }
    const tmp = src; src = dst; dst = tmp;
  }
  return src;
}

/** The swell comes in from the open sea as two trains of waves, this far to each side of straight in. */
const SPLAY = 0.35;

/**
 * Where every cell lies in the swell, in meters of open sea: `across` runs along the crests, and `along` the way they travel.
 * Waves slow down where it is shallow and close to land. That turns them towards every shore, and they reach around whatever stands in their way.
 * `open` is how much of them gets there.
 */
export function swell(chart: Survey) {
  const { wide, deep } = WAVES;
  const len = wide * deep;
  const solid = new Uint8Array(len);
  const free = new Float64Array(len);
  const shore = new Float32Array(len);
  const sea = new Uint8Array(len);
  const deepArr = new Float64Array(len);
  for (let b = 0; b < deep; b++) {
    const z = Z0 + (b + 0.5) * 2;
    const mRow = Math.floor(z - Z0) * WIDE;
    const rimB = b === 0 || b === deep - 1;
    for (let a = 0; a < wide; a++) {
      const x = X0 + (a + 0.5) * 2;
      const i = b * wide + a;
      const mi = mRow + Math.floor(x - X0);
      const isSolid = chart.land[mi] === 1 && !inDuct(x, z);
      solid[i] = isSolid ? 1 : 0;
      free[i] = isSolid ? 0 : 1;
      shore[i] = isSolid ? 0 : NEVER;
      sea[i] = (rimB || a === 0 || a === wide - 1) && z < QUAY ? 1 : 0;
      deepArr[i] = chart.depth[mi];
    }
  }
  spread(shore, free);
  // The sea bed falls off too steeply to turn the waves, so close to land they feel a gentler one.
  const slow = new Float64Array(len);
  for (let i = 0; i < len; i++) {
    const d = deepArr[i], cap = 1 + 0.08 * shore[i];
    const h = Math.max(1, d < cap ? d : cap);
    slow[i] = free[i] / Math.sqrt(Math.tanh(0.23 * h));
  }
  const landSlow = new Float64Array(len);
  const arrive = (turn: number) => {
    const sinT = Math.sin(turn), cosT = Math.cos(turn);
    const time = new Float32Array(len);
    for (let b = 0; b < deep; b++) {
      const z = Z0 + (b + 0.5) * 2;
      const zPart = z * cosT;
      const row = b * wide;
      for (let a = 0; a < wide; a++) {
        const i = row + a;
        time[i] = sea[i] ? (X0 + (a + 0.5) * 2) * sinT + zPart : NEVER;
      }
    }
    spread(time, slow);
    // The land takes its times from the water beside it, so that they can be read right up to the shore.
    for (let i = 0; i < len; i++) landSlow[i] = time[i] < NEVER ? 0 : 2;
    return spread(time, landSlow);
  };
  const left = arrive(SPLAY), right = arrive(-SPLAY);
  const div2Sin = 2 * Math.sin(SPLAY), div2Cos = 2 * Math.cos(SPLAY);
  const acrossRaw = new Float32Array(len), alongRaw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    acrossRaw[i] = (left[i] - right[i]) / div2Sin;
    alongRaw[i] = (left[i] + right[i]) / div2Cos;
  }
  const across = soften(acrossRaw);
  const along = soften(alongRaw);
  // Inside the estuary the crests come at uneven distances.
  // The draft of the fan works straightens the waves on their way in.
  const mouth = WAVES.at(SHAFT_X + 25 * SIN_B, SHAFT_Z + 25 * COS_B);
  const side0 = across[mouth], out0 = along[mouth] + 9 * smoothstep(Z0 + (Math.floor(mouth / wide) + 0.5) * 2, -890, -810) * Math.sin(along[mouth] * 0.03) + 25;
  for (let b = 0; b < deep; b++) {
    const z = Z0 + (b + 0.5) * 2;
    const est = 9 * smoothstep(z, -890, -810);
    const row = b * wide;
    for (let a = 0; a < wide; a++) {
      const i = row + a;
      if (est !== 0) along[i] += est * Math.sin(along[i] * 0.03);
      const x = X0 + (a + 0.5) * 2;
      const dx = x - SHAFT_X, dz = z - SHAFT_Z;
      const side = dx * COS_B - dz * SIN_B;
      const out = dx * SIN_B + dz * COS_B;
      const drawn = smoothstep(-out, -42, -8) * smoothstep(-Math.abs(side), -44, -32);
      if (drawn > 0) {
        across[i] = lerp(across[i], side0 - side, drawn);
        along[i] = lerp(along[i], out0 - out, drawn);
      }
    }
  }
  // A wave loses height on its way around something, and where it breaks over shallow sand. Pools it cannot reach lie still.
  const worn = new Float32Array(len);
  const wornSlow = new Float64Array(len);
  for (let b = 0; b < deep; b++) {
    const z = Z0 + (b + 0.5) * 2;
    const row = b * wide;
    for (let a = 0; a < wide; a++) {
      const i = row + a;
      worn[i] = sea[i] ? z : NEVER;
      wornSlow[i] = free[i] * (1 + 1.5 * (1 - smoothstep(deepArr[i], 1, 4)));
    }
  }
  spread(worn, wornSlow);
  // The land takes it from the water beside it, but not from the far side of a pier.
  for (let i = 0; i < len; i++) landSlow[i] = solid[i] ? 4 : 0;
  spread(worn, landSlow);
  const open = new Float32Array(len);
  const beachRaw = new Float32Array(len);
  const wallRaw = new Float32Array(len);
  for (let b = 0; b < deep; b++) {
    const z = Z0 + (b + 0.5) * 2;
    const row = b * wide;
    for (let a = 0; a < wide; a++) {
      const i = row + a;
      const o = worn[i] < NEVER ? 1 / Math.sqrt(1 + 0.15 * Math.max(0, worn[i] - z)) : 0;
      open[i] = o;
      beachRaw[i] = smoothstep(o, 0.2, 0.5) * (1 - smoothstep(deepArr[i], 1, 5));
      const x = X0 + (a + 0.5) * 2;
      wallRaw[i] = inDuct(x, z) ? 0 : smoothstep(-shore[i], -26, -3) * smoothstep(deepArr[i], 1, 4) * o;
    }
  }
  const beach = soften(beachRaw);
  for (let i = 0; i < len; i++) if (!open[i]) beach[i] = 0;
  const wall = soften(wallRaw);
  return { across, along, open, beach, wall };
}

/** Spots along steep rock and walls where the swell breaks into spray, a few uneven meters apart. */
export function breaks(chart: Survey, wall: Float32Array) {
  const next = random(41);
  const spots: { x: number; z: number; steep: number }[] = [];
  const near = new Map<number, { x: number; z: number }[]>();
  const box = (x: number, z: number) => Math.floor(x / 8) + 4096 * Math.floor(z / 8);
  const { land, depth } = chart;
  const wWide = WAVES.wide;
  for (let b = 1; b < DEEP - 1; b++) {
    const z = Z0 + b + 0.5;
    if (z > QUAY) break;
    const row = b * WIDE;
    const wRow = (b >> 1) * wWide;
    for (let a = 1; a < WIDE - 1; a++) {
      const i = row + a;
      if (depth[i] < 1) continue;
      const x = X0 + a + 0.5;
      if (land[i] === 1 && !inDuct(x, z)) continue;
      const steep = wall[wRow + (a >> 1)];
      if (steep < 0.4 || !(land[i - 1] || land[i + 1] || land[i - WIDE] || land[i + WIDE])) continue;
      const apart = 2 + 3.5 * next();
      const apart2 = apart * apart;
      const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
      let tooClose = false;
      for (let dz = -1; dz <= 1 && !tooClose; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const list = near.get(gx + dx + 4096 * (gz + dz));
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const sx = list[k].x - x, sz = list[k].z - z;
            if (sx * sx + sz * sz < apart2) { tooClose = true; break; }
          }
          if (tooClose) break;
        }
      }
      if (tooClose) continue;
      const spot = { x, z, steep };
      spots.push(spot);
      const bk = box(x, z);
      const list = near.get(bk);
      if (list) list.push(spot);
      else near.set(bk, [spot]);
    }
  }
  return spots;
}

/** The current in every cell in meters a second, eastwards and southwards, when so much wells up in each. It follows the shores, and the open sea takes up what is left over. */
function current(solid: Uint8Array, well: Float32Array) {
  const { wide, deep } = DRIFT;
  const len = wide * deep;
  const push = new Float32Array(len);
  // Pack wet cells and their 0..4 wet neighbors into flat typed arrays for tight SOR iteration.
  const wet = new Int32Array(len);
  const nIdx = new Int32Array(len * 4);
  const nCnt = new Uint8Array(len);
  let wetLen = 0;
  for (let b = 1; b < deep - 1; b++) {
    const row = b * wide;
    for (let a = 1; a < wide - 1; a++) {
      const i = row + a;
      if (solid[i]) continue;
      const k = wetLen++;
      wet[k] = i;
      let c = 0;
      const off = k * 4;
      if (!solid[i - 1]) nIdx[off + c++] = i - 1;
      if (!solid[i + 1]) nIdx[off + c++] = i + 1;
      if (!solid[i - wide]) nIdx[off + c++] = i - wide;
      if (!solid[i + wide]) nIdx[off + c++] = i + wide;
      nCnt[k] = c;
    }
  }
  for (let n = 0; n < 300; n++) {
    for (let k = 0; k < wetLen; k++) {
      const i = wet[k];
      let sum = well[i];
      const off = k * 4, c = nCnt[k];
      if (c === 4) sum += push[nIdx[off]] + push[nIdx[off + 1]] + push[nIdx[off + 2]] + push[nIdx[off + 3]];
      else for (let j = 0; j < c; j++) sum += push[nIdx[off + j]];
      push[i] += 1.96 * (sum / (c || 1) - push[i]);
    }
  }
  const flow = new Float32Array(len * 2);
  for (let k = 0; k < wetLen; k++) {
    const i = wet[k];
    const pi = push[i];
    flow[i * 2] = ((solid[i - 1] ? 0 : push[i - 1] - pi) + (solid[i + 1] ? 0 : pi - push[i + 1])) * 0.5;
    flow[i * 2 + 1] = ((solid[i - wide] ? 0 : push[i - wide] - pi) + (solid[i + wide] ? 0 : pi - push[i + wide])) * 0.5;
  }
  return flow;
}

/** The fan works drink the sea and the weir fills it at any time. The flood tide fills the whole estuary, and the ebb drains it again. */
export function currents(chart: Survey) {
  const { wide, deep } = DRIFT;
  const len = wide * deep;
  const solid = new Uint8Array(len);
  const steady = new Float32Array(len);
  const floodWell = new Float32Array(len);
  floodWell.fill(-0.03);
  for (let b = 0; b < deep; b++) {
    const z = Z0 + (b + 0.5) * 4;
    const mRow = Math.floor(z - Z0) * WIDE;
    const row = b * wide;
    for (let a = 0; a < wide; a++) {
      const x = X0 + (a + 0.5) * 4;
      const i = row + a;
      const duct = inDuct(x, z);
      solid[i] = chart.land[mRow + Math.floor(x - X0)] === 1 && !duct ? 1 : 0;
      if (duct) {
        const out = (x - SHAFT_X) * SIN_B + (z - SHAFT_Z) * COS_B;
        if (out < -60) steady[i] = -0.25;
      }
    }
  }
  for (let t = 0; t <= 1; t += 0.01) {
    const c = crest(t, 102);
    steady[DRIFT.at(c.x, c.z)] = 0.8;
  }
  return { steady: current(solid, steady), flood: current(solid, floodWell) };
}
