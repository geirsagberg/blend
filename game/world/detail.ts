// Fewer triangles where nobody can tell. A model keeps its corners, and from further away it is drawn with a shorter list of triangles between them.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { glows } from "../look/surfaces";
import { bakedIndices } from "./model-detail";
import type { Near } from "./visibility";

/** From how many meters away the shape may be off by how much. On a screen 900 pixels high that is half a pixel up close and about two pixels far away. */
const LEVELS = [
  { from: 35, off: 1 / 32 },
  { from: 55, off: 1 / 16 },
  { from: 85, off: 1 / 8 },
  { from: 130, off: 1 / 4 },
  { from: 210, off: 1 / 2 },
  { from: 340, off: 1 },
  { from: 600, off: 2 },
];
/** This many times its own length away, a thing is less than three pixels long. */
const GONE = 200;
/** A shadow is blurred by more than this. */
const SHADOW_OFF = 1 / 8;
/** Rounds to half-power-of-two steps so copies of similar sizes share lists without halving `off` unnecessarily. */
function round(off: number) {
  const halfSteps = Math.floor(Math.log2(off) * 2 + 0.1);
  return 2 ** Math.floor(halfSteps / 2) * (halfSteps % 2 ? Math.SQRT2 : 1);
}

/** A shape that is only seen from afar, where it may be off by `off` meters. What is smaller than that is gone. */
export function thinned(geometry: THREE.BufferGeometry, off: number) {
  return Object.assign(new THREE.BufferGeometry(), { attributes: geometry.attributes }).setIndex(new THREE.BufferAttribute(bakedIndices(geometry, -off), 1));
}

/** A copy of a shape, moved into place by a matrix. */
export type Piece = { source: THREE.BufferGeometry; matrix: THREE.Matrix4; moved?: THREE.BufferGeometry };
const merged = new WeakMap<THREE.BufferGeometry, Piece[]>();
/** One geometry of many pieces. Its levels of detail are put together from those of the pieces, which many of them share. */
export function merge(pieces: Piece[]) {
  const geometry = mergeGeometries(pieces.map(({ moved }) => moved!));
  merged.set(geometry, pieces);
  return geometry;
}

/** Where pieces are written when merged: corners and indices, and normals and texture coordinates if wanted. */
export type Merged = { pos: Float32Array; idx: Uint32Array; norm?: Float32Array; uv?: Float32Array };
const normalMat = new THREE.Matrix3();
/** Writes one piece, moved into place by `matrix`, from corner `vOff` and index `iOff` on. */
export function writePiece(source: THREE.BufferGeometry, matrix: THREE.Matrix4, { pos, idx, norm, uv }: Merged, vOff: number, iOff: number) {
  const srcPos = source.getAttribute("position");
  const count = srcPos.count;
  const e = matrix.elements;
  const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
  const pArr = srcPos instanceof THREE.BufferAttribute && !srcPos.normalized ? srcPos.array : null;
  for (let k = 0; k < count; k++) {
    const vx = pArr ? pArr[k * 3] : srcPos.getX(k);
    const vy = pArr ? pArr[k * 3 + 1] : srcPos.getY(k);
    const vz = pArr ? pArr[k * 3 + 2] : srcPos.getZ(k);
    const dst = (vOff + k) * 3;
    pos[dst] = e0 * vx + e4 * vy + e8 * vz + e12;
    pos[dst + 1] = e1 * vx + e5 * vy + e9 * vz + e13;
    pos[dst + 2] = e2 * vx + e6 * vy + e10 * vz + e14;
  }
  const srcNorm = norm && source.getAttribute("normal");
  if (srcNorm) {
    normalMat.getNormalMatrix(matrix);
    const ne = normalMat.elements;
    const n0 = ne[0], n1 = ne[1], n2 = ne[2], n3 = ne[3], n4 = ne[4], n5 = ne[5], n6 = ne[6], n7 = ne[7], n8 = ne[8];
    const nArr = srcNorm instanceof THREE.BufferAttribute && !srcNorm.normalized ? srcNorm.array : null;
    for (let k = 0; k < count; k++) {
      const nx = nArr ? nArr[k * 3] : srcNorm.getX(k);
      const ny = nArr ? nArr[k * 3 + 1] : srcNorm.getY(k);
      const nz = nArr ? nArr[k * 3 + 2] : srcNorm.getZ(k);
      let rx = n0 * nx + n3 * ny + n6 * nz;
      let ry = n1 * nx + n4 * ny + n7 * nz;
      let rz = n2 * nx + n5 * ny + n8 * nz;
      const len = Math.hypot(rx, ry, rz);
      if (len > 0) { rx /= len; ry /= len; rz /= len; }
      const dst = (vOff + k) * 3;
      norm[dst] = rx; norm[dst + 1] = ry; norm[dst + 2] = rz;
    }
  }
  const srcUv = uv && source.getAttribute("uv");
  if (srcUv) {
    if (srcUv instanceof THREE.BufferAttribute && !srcUv.normalized && srcUv.array instanceof Float32Array && srcUv.array.length === count * 2) {
      uv.set(srcUv.array, vOff * 2);
    } else {
      for (let k = 0; k < count; k++) {
        uv[(vOff + k) * 2] = srcUv.getX(k);
        uv[(vOff + k) * 2 + 1] = srcUv.getY(k);
      }
    }
  }
  if (source.index) {
    const si = source.index.array;
    for (let k = 0; k < si.length; k++) idx[iOff + k] = si[k] + vOff;
  } else {
    for (let k = 0; k < count; k++) idx[iOff + k] = vOff + k;
  }
}

/** Transforms and merges pieces directly into pre-allocated typed arrays, avoiding per-piece BufferGeometry clones. */
export function mergePieces(pieces: Piece[], warm: boolean, positionOnly: boolean) {
  let totalVerts = 0, totalIndices = 0;
  for (let i = 0; i < pieces.length; i++) {
    const src = pieces[i].source;
    const count = src.getAttribute("position").count;
    totalVerts += count;
    totalIndices += src.index ? src.index.count : count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIndices);
  const norm = positionOnly ? undefined : new Float32Array(totalVerts * 3);
  const uv = positionOnly ? undefined : new Float32Array(totalVerts * 2);
  const oneArr = positionOnly ? null : new Float32Array(totalVerts);
  const warmArr = !positionOnly && warm ? new Float32Array(totalVerts) : null;

  let vOff = 0, iOff = 0;
  for (let i = 0; i < pieces.length; i++) {
    const { source, matrix } = pieces[i];
    const count = source.getAttribute("position").count;
    writePiece(source, matrix, { pos, idx, norm, uv }, vOff, iOff);
    iOff += source.index ? source.index.count : count;
    if (!positionOnly) {
      const e = matrix.elements;
      const one = e[12] * 0.317 + e[13] * 0.731 + e[14] * 0.173;
      oneArr!.fill(one - Math.floor(one), vOff, vOff + count);
      if (warmArr) {
        const srcWarm = source.getAttribute("aWarm");
        if (srcWarm) {
          if (srcWarm instanceof THREE.BufferAttribute && srcWarm.array instanceof Float32Array && srcWarm.array.length === count) {
            warmArr.set(srcWarm.array, vOff);
          } else {
            for (let k = 0; k < count; k++) warmArr[vOff + k] = srcWarm.getX(k);
          }
        }
      }
    }
    vOff += count;
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pos, 3))
    .setIndex(new THREE.BufferAttribute(idx, 1));
  if (!positionOnly) {
    geometry.setAttribute("normal", new THREE.BufferAttribute(norm!, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv!, 2));
    geometry.setAttribute("aOne", new THREE.BufferAttribute(oneArr!, 1));
    if (warmArr) geometry.setAttribute("aWarm", new THREE.BufferAttribute(warmArr, 1));
  }
  merged.set(geometry, pieces);
  return geometry;
}

const levels = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
/** The same corners with fewer triangles. */
function simpler(geometry: THREE.BufferGeometry, off: number, indices: typeof bakedIndices) {
  const known = levels.get(geometry) ?? levels.set(geometry, new Map()).get(geometry)!;
  const made = known.get(off);
  if (made) return made;
  let first = 0;
  let total = 0;
  const pieces = merged.get(geometry);
  const items = pieces ?? [{ source: geometry, matrix: new THREE.Matrix4() }];
  const lists: { list: Uint16Array | Uint32Array | ArrayLike<number>; start: number }[] = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const { source, matrix, moved } = items[i];
    const list = indices(source, round(off / matrix.getMaxScaleOnAxis()));
    lists[i] = { list, start: first };
    first += (moved ?? source).getAttribute("position").count;
    total += list.length;
  }
  const index = new Uint32Array(total);
  let at = 0;
  for (let i = 0; i < lists.length; i++) {
    const { list, start } = lists[i];
    for (let k = 0, n = list.length; k < n; k++) index[at++] = list[k] + start;
  }
  const out = Object.assign(new THREE.BufferGeometry(), { attributes: geometry.attributes, boundingSphere: geometry.boundingSphere }).setIndex(new THREE.BufferAttribute(index, 1));
  known.set(off, out);
  return out;
}

const extent = new THREE.Vector3();
/** How long the largest piece of a shape is, from corner to corner. */
function longest(geometry: THREE.BufferGeometry) {
  let most = 0;
  for (const { source, matrix } of merged.get(geometry) ?? [{ source: geometry, matrix: new THREE.Matrix4() }]) {
    if (!source.boundingBox) source.computeBoundingBox();
    most = Math.max(most, source.boundingBox!.getSize(extent).length() * matrix.getMaxScaleOnAxis());
  }
  return most;
}

const box = new THREE.Box3();
const matrix = new THREE.Matrix4();
/** How far off to stand to see each version of everything. */
export const REACHES = [0, ...LEVELS.map(({ from }) => from)];
/** Gives a still mesh its levels of detail, and leaves it out from where all its pieces are too small to see. */
export function detailOf(mesh: THREE.Mesh, indices = bakedIndices) {
  const { geometry } = mesh;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const room = geometry.boundingBox!.clone();
  let scale = 1, largest = 1;
  if (mesh instanceof THREE.InstancedMesh) {
    room.makeEmpty();
    scale = largest = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      room.union(box.copy(geometry.boundingBox!).applyMatrix4(matrix));
      const own = matrix.getMaxScaleOnAxis();
      scale += own;
      largest = Math.max(largest, own);
    }
    scale /= Math.max(1, mesh.count);
  }
  // Eagerly evaluate when baking lists; lazily assemble merged index buffers at runtime on first use.
  const lazy = indices === bakedIndices;
  const level = (from: number, off: number) => {
    const step = round(off / scale);
    if (!lazy) return { from, geometry: simpler(geometry, step, indices) };
    let built: THREE.BufferGeometry | undefined;
    return {
      from,
      get geometry() {
        return (built ??= simpler(geometry, step, indices));
      },
    };
  };
  const near = mesh.castShadow ? level(0, SHADOW_OFF) : { from: 0, geometry };
  const further = mesh.castShadow
    ? LEVELS.filter(({ off }) => off > SHADOW_OFF).map(({ from, off }) => level(from, off))
    : LEVELS.map(({ from, off }) => level(from, off));
  // Lights show from further away than their size does.
  if (!mesh.castShadow && !glows((mesh.material as THREE.Material).name)) mesh.userData.near = { within: longest(geometry) * largest * GONE, around: [room] } satisfies Near;
  return { mesh, room, levels: [near, ...further].reverse() };
}

export function detailsAt(all: ReturnType<typeof detailOf>[]) {
  return (from: THREE.Vector3 | number) => {
    for (const { mesh, room, levels } of all) {
      const away = typeof from === "number" ? from : room.distanceToPoint(from);
      mesh.geometry = levels.find((level) => away >= level.from)!.geometry;
      const near: Near | undefined = mesh.userData.near;
      if (near) mesh.visible = away < near.within;
    }
  };
}
