// The model build makes the index lists with the same rules as the distance bands.
import * as THREE from "three";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { baseIndices, listsOf } from "./model-detail";

await MeshoptSimplifier.ready;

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
function simplify(geometry: THREE.BufferGeometry, wanted: number) {
  const { array, itemSize } = geometry.getAttribute("position");
  if (!listed.has(geometry)) {
    const base = Uint32Array.from(baseIndices(geometry));
    listed.set(geometry, new Map([[0, base]]));
    areas.set(geometry, area(array, base));
    loose.set(geometry, isLoose(array, base));
  }
  const lists = listed.get(geometry)!;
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
function thin(geometry: THREE.BufferGeometry, off: number) {
  const { array, itemSize } = geometry.getAttribute("position");
  const [list] = MeshoptSimplifier.simplify(Uint32Array.from(baseIndices(geometry)), array as Float32Array, itemSize, 0, off, ["ErrorAbsolute", "Prune"]);
  return list;
}

/** Negative keys use the separate rule for shapes that are only seen from afar. */
export function bakeIndices(geometry: THREE.BufferGeometry, off: number): Uint32Array {
  return off < 0 ? thin(geometry, -off) : simplify(geometry, off);
}

const compactLists = new WeakMap<Uint32Array, Uint16Array>();

export function bakeList(geometry: THREE.BufferGeometry, off: number) {
  const lists = listsOf(geometry);
  const known = lists.get(off);
  if (known !== undefined) return known ?? baseIndices(geometry);
  const list = bakeIndices(geometry, off);
  const compact = list === listed.get(geometry)?.get(0) ? null
    : geometry.getAttribute("position").count <= 65536 ? compactLists.get(list) ?? compactLists.set(list, Uint16Array.from(list)).get(list)! : list;
  lists.set(off, compact);
  return compact ?? baseIndices(geometry);
}
