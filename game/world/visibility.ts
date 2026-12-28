// Skips scenery that stands behind other scenery. `bun run visibility` works out what can be seen from every spot Pim can stand on.
import { Mesh, type Material, type Object3D, Box3, InstancedMesh, type Vector3 } from "three";

/** The lists hold for cubes this many meters wide. */
export const CELL = 4;
export const cellAt = ({ x, y, z }: Vector3) => Math.round(x / CELL) + 1024 * (Math.round(z / CELL) + 1024 * Math.round(y / CELL));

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

/** A number that changes when the scenery does, since the lists only hold for the scenery they were made from. */
export function layoutOf(scenery: Mesh[]) {
  const room = new Box3();
  let hash = scenery.length;
  for (const mesh of scenery) {
    const { min, max } = room.setFromObject(mesh);
    const numbers = [mesh.geometry.getAttribute("position").count, mesh instanceof InstancedMesh ? mesh.count : 0];
    // Sizes are often round numbers. The shift keeps them away from where rounding tips over.
    for (const side of [...min.toArray(), ...max.toArray()]) numbers.push(Math.round(side * 10 + 0.137));
    for (const value of numbers) hash = Math.imul(hash ^ value, 16777619);
  }
  return hash;
}

/** The file holds the layout, how many numbers a list takes, and then every cell with its list: one bit for each mesh to leave out. Outside the cells, or when the scenery has changed since, everything is drawn. */
export async function visibility(scenery: Mesh[]) {
  const file = await fetch("./models/visibility.bin");
  const data = new Int32Array(await new Response(file.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const [layout, words] = data;
  const known = layout === layoutOf(scenery);
  if (!known) console.warn("The scenery has changed, so nothing hidden is skipped. Run `bun run visibility`.");
  const starts = new Map<number, number>();
  if (known) for (let at = 2; at < data.length; at += words + 1) starts.set(data[at], at + 1);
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
