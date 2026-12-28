// Fewer triangles where nobody can tell. A model keeps its corners, and from further away it is drawn with a shorter list of triangles between them.
import * as THREE from "three";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

await MeshoptSimplifier.ready;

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
/** A shadow is blurred by more than this. */
const SHADOW_OFF = 1 / 8;
/** Rounds to half-power-of-two steps so copies of similar sizes share lists without halving `off` unnecessarily. */
const round = (off: number) => 2 ** (Math.floor(Math.log2(off) * 2 + 0.1) / 2);

const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function area(array: ArrayLike<number>, list: Uint32Array) {
  let sum = 0;
  for (let i = 0; i < list.length; i += 3) sum += b.fromArray(array, list[i + 1] * 3).sub(a.fromArray(array, list[i] * 3)).cross(c.fromArray(array, list[i + 2] * 3).sub(a)).length();
  return sum;
}
/** Whether a shape is loose leaves. They share no corners, while the triangles of a trunk or a box hang together. */
function isLoose(array: ArrayLike<number>, list: Uint32Array) {
  const corners = new Set(Array.from(list, (i) => `${array[i * 3]},${array[i * 3 + 1]},${array[i * 3 + 2]}`));
  return corners.size > (list.length / 3) * 1.2;
}
const loose = new WeakMap<THREE.BufferGeometry, boolean>();
const areas = new WeakMap<THREE.BufferGeometry, number>();
const listed = new WeakMap<THREE.BufferGeometry, Map<number, Uint32Array>>();
/** The triangles it takes to stay within `off` meters of a shape. */
function triangles(geometry: THREE.BufferGeometry, off: number) {
  const { array, itemSize } = geometry.getAttribute("position");
  if (!listed.has(geometry)) {
    const base = Uint32Array.from(geometry.index?.array ?? array.keys());
    listed.set(geometry, new Map([[0, base]]));
    areas.set(geometry, area(array, base));
    loose.set(geometry, isLoose(array, base));
  }
  const lists = listed.get(geometry)!;
  const wanted = round(off);
  if (lists.get(0)!.length <= 36) return lists.get(0)!; // a box
  if (!lists.has(wanted)) {
    // The next longer list has less to go through than the whole.
    const from = lists.get(Math.max(...[...lists.keys()].filter((known) => known < wanted)))!;
    const normal = geometry.getAttribute("normal");
    const [short] = normal && wanted < 0.25
      ? // Up close, turns of the surface count alongside position so what shines keeps its shine.
        MeshoptSimplifier.simplifyWithAttributes(from, array as Float32Array, itemSize, normal.array as Float32Array, 3, [wanted * 1.5, wanted * 1.5, wanted * 1.5], null, 0, wanted, ["ErrorAbsolute", "Prune"])
      : MeshoptSimplifier.simplify(from, array as Float32Array, itemSize, 0, wanted, ["ErrorAbsolute", "Prune"]);
    // Leaves and trunks are thinner than what a shape may be off by, and would vanish from the tree.
    const whole = area(array, short) > areas.get(geometry)! * (normal ? 0.55 : 0.4);
    // From far enough away every other leaf will do. A leaf is two triangles. Anything else would be left with holes.
    lists.set(wanted, whole ? short : wanted >= 0.25 && loose.get(geometry) ? from.filter((_, i) => Math.floor(i / 6) % 2 === 0) : from);
  }
  return lists.get(wanted)!;
}

/** A shape that is only seen from afar, where it may be off by `off` meters. What is smaller than that is gone. */
export function thinned(geometry: THREE.BufferGeometry, off: number) {
  const { array, itemSize } = geometry.getAttribute("position");
  const [list] = MeshoptSimplifier.simplify(Uint32Array.from(geometry.index?.array ?? array.keys()), array as Float32Array, itemSize, 0, off, ["ErrorAbsolute", "Prune"]);
  return Object.assign(new THREE.BufferGeometry(), { attributes: geometry.attributes }).setIndex(new THREE.BufferAttribute(list, 1));
}

/** A copy of a shape, moved into place by a matrix. */
export type Piece = { source: THREE.BufferGeometry; scale: number; moved: THREE.BufferGeometry };
const merged = new WeakMap<THREE.BufferGeometry, Piece[]>();
/** One geometry of many pieces. Its levels of detail are put together from those of the pieces, which many of them share. */
export function merge(pieces: Piece[]) {
  const geometry = mergeGeometries(pieces.map(({ moved }) => moved));
  merged.set(geometry, pieces);
  return geometry;
}

const levels = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
/** The same corners with fewer triangles. */
function simpler(geometry: THREE.BufferGeometry, off: number) {
  const known = levels.get(geometry) ?? levels.set(geometry, new Map()).get(geometry)!;
  const made = known.get(off);
  if (made) return made;
  let first = 0;
  const lists = (merged.get(geometry) ?? [{ source: geometry, scale: 1, moved: geometry }]).map(({ source, scale, moved }) => {
    const list = triangles(source, off / scale);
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

const box = new THREE.Box3();
const matrix = new THREE.Matrix4();
/** How far off to stand to see each version of everything. */
export const REACHES = [0, ...LEVELS.map(({ from }) => from)];
/** Gives still meshes their levels of detail. Call the result with the place of the eye, or with how far away to pretend that everything is. */
export function detailed(meshes: THREE.Mesh[]) {
  const all = meshes.map((mesh) => {
    const { geometry } = mesh;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const room = geometry.boundingBox!.clone();
    let scale = 1;
    if (mesh instanceof THREE.InstancedMesh) {
      room.makeEmpty();
      scale = 0;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        room.union(box.copy(geometry.boundingBox!).applyMatrix4(matrix));
        scale += matrix.getMaxScaleOnAxis();
      }
      scale /= Math.max(1, mesh.count);
    }
    const level = (from: number, off: number) => ({ from, geometry: simpler(geometry, round(off / scale)) });
    const near = mesh.castShadow ? level(0, SHADOW_OFF) : { from: 0, geometry };
    const further = mesh.castShadow
      ? LEVELS.filter(({ off }) => off > SHADOW_OFF).map(({ from, off }) => level(from, off))
      : LEVELS.map(({ from, off }) => level(from, off));
    return { mesh, room, levels: [near, ...further].reverse() };
  });
  return (from: THREE.Vector3 | number) => {
    for (const { mesh, room, levels } of all) {
      const away = typeof from === "number" ? from : room.distanceToPoint(from);
      mesh.geometry = levels.find((level) => away >= level.from)!.geometry;
    }
  };
}
