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
export type Piece = { source: THREE.BufferGeometry; matrix: THREE.Matrix4; moved: THREE.BufferGeometry };
const merged = new WeakMap<THREE.BufferGeometry, Piece[]>();
/** One geometry of many pieces. Its levels of detail are put together from those of the pieces, which many of them share. */
export function merge(pieces: Piece[]) {
  const geometry = mergeGeometries(pieces.map(({ moved }) => moved));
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
  const lists = (merged.get(geometry) ?? [{ source: geometry, matrix: new THREE.Matrix4(), moved: geometry }]).map(({ source, matrix, moved }) => {
    const list = indices(source, round(off / matrix.getMaxScaleOnAxis()));
    const start = first;
    first += moved.getAttribute("position").count;
    return { list, start };
  });
  const index = new Uint32Array(lists.reduce((sum, { list }) => sum + list.length, 0));
  let at = 0;
  for (const { list, start } of lists) for (const corner of list) index[at++] = corner + start;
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
  const level = (from: number, off: number) => ({ from, geometry: simpler(geometry, round(off / scale), indices) });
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
