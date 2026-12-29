// The shape of a stone that has been walked on, driven over and knocked: rounded along the top, with a corner gone here and there.
import { BufferAttribute, BufferGeometry } from "three";
import type { Box } from "./level";
import { random } from "./place";

/** A stone in place of a box. `worn` picks its shape. */
export type Stone = Box & { worn?: number };

/** Number of corners/indices `writeStone` produces for `box`. */
export function stoneVertexCount({ half }: Box) {
  const small = Math.max(half.x, half.z) < 0.25;
  return small ? 30 : 114;
}

const r0 = new Float32Array(24), r1 = new Float32Array(24), r2 = new Float32Array(24);
/** Writes one worn stone directly into pre-allocated position, normal and index arrays (uv stays zero). */
export function writeStone(
  { center, half, turn }: Box,
  worn: number,
  posOut: Float32Array,
  normOut: Float32Array,
  idxOut: Uint32Array,
  vertOff: number,
  idxOff: number,
) {
  const roll = random(Math.floor(worn * 1e6));
  const across = half.x < half.z;
  const long = across ? half.z : half.x;
  const deep = across ? half.x : half.z;
  const small = long < 0.25, pieces = small ? 1 : 3;
  const count = (pieces + 1) * 2;
  const broken = !small && roll() < 0.4 ? Math.floor(roll() * count) : -1;
  const soft = Math.min(0.02, deep * 0.16);

  const cx = center.x, cy = center.y, cz = center.z, hy = half.y;
  const qx = turn.x, qy = turn.y, qz = turn.z, qw = turn.w;
  const rot = qx !== 0 || qy !== 0 || qz !== 0;
  let m00 = 1, m01 = 0, m02 = 0, m10 = 0, m11 = 1, m12 = 0, m20 = 0, m21 = 0, m22 = 1;
  if (rot) {
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    m00 = 1 - (yy + zz); m01 = xy - wz; m02 = xz + wy;
    m10 = xy + wz; m11 = 1 - (xx + zz); m12 = yz - wx;
    m20 = xz - wy; m21 = yz + wx; m22 = 1 - (xx + yy);
  }
  const writeRing = (ring: Float32Array, k3: number, l: number, side: number, end: number, inset: number, y: number) => {
    const u = l - end * inset, v = side * (deep - inset);
    const vx = across ? v : u, vz = across ? -u : v;
    if (rot) {
      ring[k3] = m00 * vx + m01 * y + m02 * vz + cx;
      ring[k3 + 1] = m10 * vx + m11 * y + m12 * vz + cy;
      ring[k3 + 2] = m20 * vx + m21 * y + m22 * vz + cz;
    } else {
      ring[k3] = vx + cx; ring[k3 + 1] = y + cy; ring[k3 + 2] = vz + cz;
    }
  };
  for (let i = 0; i < count; i++) {
    const side = i <= pieces ? 1 : -1, k = i % (pieces + 1);
    const end = k === 0 ? -side : k === pieces ? side : 0;
    const l = side * ((k / pieces) * 2 - 1) * long + (end ? 0 : (roll() - 0.5) * long * 0.3);
    const gone = i === broken ? 0.03 + roll() * 0.05 : 0;
    const back = soft * (0.5 + roll()) + gone, down = small ? 0.014 : Math.min(hy, soft * (0.4 + 0.8 * roll()) + gone * 0.9);
    const k3 = i * 3;
    writeRing(r0, k3, l, side, end, 0, -hy);
    writeRing(r1, k3, l, side, end, gone * 0.3, hy - down);
    writeRing(r2, k3, l, side, end, back, hy);
  }

  let v = vertOff, idx = idxOff;
  const tri = (a: Float32Array, ai: number, b: Float32Array, bi: number, c: Float32Array, ci: number) => {
    const ax = a[ai], ay = a[ai + 1], az = a[ai + 2];
    const bx = b[bi], by = b[bi + 1], bz = b[bi + 2];
    const cx_ = c[ci], cy_ = c[ci + 1], cz_ = c[ci + 2];
    const p = v * 3;
    posOut[p] = ax; posOut[p + 1] = ay; posOut[p + 2] = az;
    posOut[p + 3] = bx; posOut[p + 4] = by; posOut[p + 5] = bz;
    posOut[p + 6] = cx_; posOut[p + 7] = cy_; posOut[p + 8] = cz_;
    const cbX = cx_ - bx, cbY = cy_ - by, cbZ = cz_ - bz;
    const abX = ax - bx, abY = ay - by, abZ = az - bz;
    let nx = cbY * abZ - cbZ * abY, ny = cbZ * abX - cbX * abZ, nz = cbX * abY - cbY * abX;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) { nx /= len; ny /= len; nz /= len; }
    normOut[p] = nx; normOut[p + 1] = ny; normOut[p + 2] = nz;
    normOut[p + 3] = nx; normOut[p + 4] = ny; normOut[p + 5] = nz;
    normOut[p + 6] = nx; normOut[p + 7] = ny; normOut[p + 8] = nz;
    idxOut[idx++] = v; idxOut[idx++] = v + 1; idxOut[idx++] = v + 2;
    v += 3;
  };
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const i3 = i * 3, j3 = j * 3;
    if (!small) {
      tri(r0, i3, r0, j3, r1, j3);
      tri(r0, i3, r1, j3, r1, i3);
    }
    tri(r1, i3, r1, j3, r2, j3);
    tri(r1, i3, r2, j3, r2, i3);
    if (i > 1) tri(r2, 0, r2, (i - 1) * 3, r2, i3);
  }
}

/** The same stone every time for the same number. The foot is left out, since it stands in the ground. */
export function stoneGeometry(box: Box, worn: number) {
  const n = stoneVertexCount(box);
  const pos = new Float32Array(n * 3);
  const norm = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const idx = new Uint32Array(n);
  writeStone(box, worn, pos, norm, idx, 0, 0);
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(pos, 3))
    .setAttribute("normal", new BufferAttribute(norm, 3))
    .setAttribute("uv", new BufferAttribute(uv, 2))
    .setIndex(new BufferAttribute(idx, 1));
}
