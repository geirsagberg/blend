// Skips scenery that stands behind other scenery. `bun run visibility` works out what can be seen from every spot Pim can stand on.
import { type Box3, BufferAttribute, type BufferGeometry, InstancedMesh, type Material, Mesh, type Object3D, type Sphere, type Vector3 } from "three";
import { fetchAsset } from "../preload";
import type { Stone } from "./stones";

/** The lists hold for cubes this many meters wide. */
export const CELL = 4;
export const cellAt = ({ x, y, z }: Vector3) => Math.round(x / CELL) + 1024 * (Math.round(z / CELL) + 1024 * Math.round(y / CELL));

/** Scenery with this as `userData.near` is only drawn while the eye is `within` so many meters of one of these. */
export type Near = { within: number; around: (Box3 | Sphere)[] };
export const isNear = ({ within, around }: Near, eye: Vector3) => around.some((room) => room.distanceToPoint(eye) < within);

/** The meshes that never move and that a list may leave out. */
export function fixed(roots: Object3D[]) {
  const out: Mesh[] = [];
  for (const root of roots) root.traverse((node) => {
    if (!(node instanceof Mesh) || node.layers.mask !== 1 || !node.frustumCulled || Array.isArray(node.material)) return;
    const { transparent, defines = {} } = node.material as Material & { defines?: object };
    if (!transparent && !("OWN_SPACE" in defines) && !("COVER" in defines)) out.push(node);
  });
  return out;
}

const stir = (mix: number, value: number) => {
  const next = Math.imul(mix ^ value, 16777619);
  return next ^ (next >>> 15);
};
/** Steps of a tenth of a millimeter, since browsers differ in the last digits. Sizes are often round numbers, and the shift keeps them away from where rounding tips over. */
const fine = (size: number) => (size * 10_000 + 0.137) | 0;

/** Adds a place or a size to a fingerprint. */
const stirAll = (print: number, x: number, y: number, z: number) => stir(print, fine(x) ^ Math.imul(fine(y), 0x5bd1e995) ^ Math.imul(fine(z), 0x1b873593));
/** Adds the place, turn and size in a matrix to a fingerprint. */
export function placePrint(print: number, matrix: ArrayLike<number>, from = 0) {
  for (let k = from; k < from + 16; k += 4) print = stirAll(print, matrix[k], matrix[k + 1], matrix[k + 2]);
  return print;
}
export const boxPrint = ({ center, half, turn, worn = 0 }: Stone) => stir(stirAll(stirAll(stirAll(17, center.x, center.y, center.z), half.x, half.y, half.z), turn.x, turn.y, turn.z), fine(turn.w) ^ Math.imul(fine(worn), 0x5bd1e995));

/** Hands over the parts of a shape in order: how many corners each has, and the fingerprint of what it was made from. */
type Parts = (add: (corners: number, print: number) => void) => void;
const made = new WeakMap<BufferGeometry, Parts>();
/** Remembers what a shape was made from, so that the check doesn't have to look at every triangle. */
export function madeFrom(geometry: BufferGeometry, parts: Parts) {
  made.set(geometry, parts);
  return geometry;
}

/** The corner where each part begins, if somebody said what a shape was made from. */
export function startsOf(geometry: BufferGeometry) {
  const starts: number[] = [];
  let corner = 0;
  made.get(geometry)?.((corners) => { starts.push(corner); corner += corners; });
  return starts;
}

/** Goes through the parts of a shape, or its triangles when nobody said what it was made from, with a fingerprint of each and the corner it begins with. */
function partsOf({ index, attributes: { position } }: BufferGeometry, parts: Parts | undefined, each: (corner: number, print: number) => void) {
  // Plain numbers are a lot quicker to read than an attribute.
  const at = position instanceof BufferAttribute && !position.normalized ? position.array : Float32Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3));
  const point = (print: number, corner: number) => stirAll(print, at[corner * 3], at[corner * 3 + 1], at[corner * 3 + 2]);
  if (parts) {
    let corner = 0;
    parts((corners, print) => {
      // Three of its corners also show when the code that shapes it has changed.
      each(corner, stir(point(point(point(print, corner), corner + (corners >> 1)), corner + corners - 1), corners));
      corner += corners;
    });
    return;
  }
  const points = Int32Array.from({ length: position.count }, (_, corner) => point(17, corner));
  const list = index?.array ?? Uint32Array.from(points.keys());
  for (let i = 0; i < list.length; i += 3) each(list[i], stir(stir(points[list[i]], points[list[i + 1]]), points[list[i + 2]]));
}
const known = new WeakMap<BufferGeometry, number>();
/** The fingerprint of a whole shape. */
export function printOf(geometry: BufferGeometry) {
  if (!known.has(geometry)) {
    let all = 0;
    partsOf(geometry, made.get(geometry), (_, print) => { all = stir(all, print); });
    known.set(geometry, all);
  }
  return known.get(geometry)!;
}
/** Goes through the copies or parts of a mesh, with a fingerprint of the shape, position, turn and size of each, and the corner where it begins. */
export function fingerprint(mesh: Mesh, each: (corner: number, print: number) => void) {
  const { geometry } = mesh;
  mesh.updateWorldMatrix(true, false);
  const world = placePrint(17, mesh.matrixWorld.elements);
  if (mesh instanceof InstancedMesh) {
    const { count } = geometry.getAttribute("position"), shape = world ^ printOf(geometry);
    for (let copy = 0; copy < mesh.count; copy++) each(copy * count, placePrint(shape, mesh.instanceMatrix.array, copy * 16));
  } else partsOf(geometry, made.get(geometry), (corner, print) => each(corner, stir(world, print)));
}
/** One number from the fingerprint of each mesh, which is what those of its parts add up to. The lists begin with it. */
export const stampOf = (prints: number[]) => prints.reduce(stir, prints.length);
/** A number that changes when the scenery does, since the lists only hold for the scenery they were made from. */
export const layoutOf = (scenery: Mesh[]) => stampOf(scenery.map((mesh) => {
  let all = 0;
  fingerprint(mesh, (_, print) => { all = (all + print) | 0; });
  return all;
}));

/** The file holds the layout, how many numbers a list takes, and then every cell with its list: one bit for each mesh to leave out. Outside the cells, or when the scenery has changed since, everything is drawn. */
export async function visibility(scenery: Mesh[]) {
  const file = await fetchAsset("./models/visibility.bin");
  const data = new Int32Array(await new Response(file.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const [layout, words] = data;
  const holds = layout === layoutOf(scenery);
  if (!holds) console.warn("The scenery has changed, so nothing hidden is skipped until the next bake.");
  const starts = new Map<number, number>();
  if (holds) for (let at = 2; at < data.length; at += words + 1) starts.set(data[at], at + 1);
  let cell = Number.NaN;
  let hidden: Mesh[] = [];
  return {
    show() {
      for (const mesh of hidden) mesh.visible = true;
    },
    hide(eye: Vector3) {
      const now = cellAt(eye);
      if (now !== cell) {
        cell = now;
        const start = starts.get(cell);
        hidden = start === undefined ? [] : scenery.filter((_, i) => data[start + (i >>> 5)] & (1 << (i & 31)));
      }
      // What throws a shadow into the view has to be drawn even when it is out of sight.
      for (const mesh of hidden) if (!mesh.castShadow) mesh.visible = false;
    },
  };
}
