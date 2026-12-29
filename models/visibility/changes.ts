// Compares the scenery with what it was at the last bake, piece by piece, to find out which lists still hold.
//
// A list stays the same when every changed piece is hidden from its cell, both where it was and where it is now: what is hidden hides nothing itself.
import { Box3, Sphere, Vector3 } from "three";
import { CELL, isNear } from "../../game/world/visibility";

/** What a bake remembers of one mesh. `how` changes with the way the mesh is drawn, and `near` is `Near` as plain numbers. A piece has its fingerprint, and the least and the greatest x, y and z. */
export type Shape = { how: number; sphere: number[]; near?: { within: number; around: number[][] }; pieces: { print: number; room: number[] }[] };
/** The fingerprint of each mesh. */
export const printsOf = (shapes: Shape[]) => shapes.map(({ pieces }) => pieces.reduce((all, { print }) => (all + print) | 0, 0));
/** A cube that Pim's eyes can be in, and a bit for each mesh to draw from there. */
export type Cell = { key: number; middle: Vector3; drawn: Uint32Array };

/** Meshes this close to the middle of a cell are always drawn. */
export const NEAR = 8;
const sphereOf = ({ sphere: [x, y, z, radius] }: Shape) => new Sphere(new Vector3(x, y, z), radius);

/** Every spot to look from, with the cells that share it: the middle and the corners of each. */
export function looksFrom(cells: Cell[]) {
  const looks = new Map<string, { from: Vector3; cells: Cell[] }>();
  for (const cell of cells) for (let j = 0; j < 9; j++) {
    const from = cell.middle.clone();
    if (j < 8) from.add(new Vector3(j & 1 ? 1 : -1, j & 2 ? 1 : -1, j & 4 ? 1 : -1).multiplyScalar(CELL / 2));
    const id = from.toArray().join();
    if (!looks.has(id)) looks.set(id, { from, cells: [] });
    looks.get(id)!.cells.push(cell);
  }
  return [...looks.values()];
}

/** Whether the game draws this mesh at all from somewhere. */
export function showing({ near }: Shape) {
  if (!near) return () => true;
  const around = near.around.map((at) => (at.length === 4 ? new Sphere(new Vector3(...at), at[3]) : new Box3(new Vector3(...at), new Vector3(...at.slice(3)))));
  return (eye: Vector3) => isNear({ within: near.within, around }, eye);
}

/** Pieces are the same when they are drawn the same way too. */
const idsOf = ({ how, pieces }: Shape) => pieces.map(({ print }) => `${how} ${print}`);

/** What is different between two versions of the scenery. */
export function compare(was: Shape[], is: Shape[]) {
  // Meshes have no names, and their order shifts. The same mesh is the one that shares the most pieces.
  const owners = new Map<string, number[]>();
  was.forEach((shape, old) => { for (const id of idsOf(shape)) owners.set(id, [...(owners.get(id) ?? []), old]); });
  const pairs = is.flatMap((shape, mesh) => {
    const shared = new Map<number, number>();
    for (const id of idsOf(shape)) for (const old of owners.get(id) ?? []) shared.set(old, (shared.get(old) ?? 0) + 1);
    return [...shared].map(([old, count]) => ({ mesh, old, count }));
  }).sort((a, b) => b.count - a.count);
  /** The number each mesh had, or -1. */
  const before = is.map(() => -1);
  const after = was.map(() => -1);
  for (const { mesh, old } of pairs) if (before[mesh] < 0 && after[old] < 0) { before[mesh] = old; after[old] = mesh; }

  /** The pieces that the other version of the same mesh doesn't have. */
  const only = (these: Shape[], others: Shape[], other: number[]) => these.flatMap((shape, mesh) => {
    const known = new Set(others[other[mesh]] && idsOf(others[other[mesh]]));
    const ids = idsOf(shape);
    const shown = showing(shape);
    return shape.pieces.flatMap(({ room }, piece) => (known.has(ids[piece]) ? [] : [{ mesh, piece, room, shown }]));
  });
  return { before, gone: only(was, is, after), come: only(is, was, before) };
}

/** Fills in the cells whose old list still holds, and returns the others.
 * Each of `sees` tells whether any of some changed pieces shows from a spot behind everything that has not changed. They work side by side.
 * The pieces are numbered with those that are gone first. */
export async function renew(cells: Cell[], lists: Int32Array, was: Shape[], is: Shape[], { before, gone, come }: ReturnType<typeof compare>, sees: ((from: Vector3, pieces: number[]) => Promise<boolean>)[]) {
  const starts = new Map<number, number>();
  for (let at = 2; at < lists.length; at += lists[1] + 1) starts.set(lists[at], at + 1);
  // The game may now draw all of a mesh from somewhere it left it out before, and the other way around.
  const fickle = is.flatMap((shape, mesh) => {
    const old = was[before[mesh]];
    return old && JSON.stringify(shape.near) !== JSON.stringify(old.near) ? [[showing(old), showing(shape)]] : [];
  });
  // Nobody looked for what was close.
  const spheres = is.flatMap((shape, mesh) => (before[mesh] < 0 ? [] : [[sphereOf(was[before[mesh]]), sphereOf(shape)]])).filter(([old, now]) => !old.equals(now));
  const stale = new Set(cells.filter(({ key, middle }) => !starts.has(key) || spheres.some(([old, now]) => old.distanceToPoint(middle) < NEAR && now.distanceToPoint(middle) >= NEAR)));

  const pieces = [...gone, ...come];
  const queue = pieces.length || fickle.length ? looksFrom(cells.filter((cell) => !stale.has(cell))) : [];
  let next = 0;
  await Promise.all(sees.map(async (see) => {
    while (next < queue.length) {
      const { from, cells } = queue[next++];
      if (cells.every((cell) => stale.has(cell))) continue;
      const shown = pieces.flatMap((piece, i) => (piece.shown(from) ? [i] : []));
      if (fickle.some(([old, now]) => old(from) !== now(from)) || (shown.length && (await see(from, shown)))) for (const cell of cells) stale.add(cell);
    }
  }));

  for (const cell of cells) if (!stale.has(cell)) {
    const at = starts.get(cell.key)!;
    before.forEach((old, mesh) => { if (old >= 0 && !(lists[at + (old >>> 5)] & (1 << (old & 31)))) cell.drawn[mesh >>> 5] |= 1 << (mesh & 31); });
  }
  return cells.filter((cell) => stale.has(cell));
}
