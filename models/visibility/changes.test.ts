import { expect, test } from "bun:test";
import * as T from "three";
import { REACHES } from "../../game/world/detail";
import { boxesGeometry } from "../../game/world/models";
import { random } from "../../game/world/place";
import { CELL, type Near, cellAt, isNear, layoutOf, stampOf } from "../../game/world/visibility";
import { type Cell, NEAR, compare, looksFrom, printsOf, renew } from "./changes";
import { pack, shapesOf } from "./pack";

type Block = { at: [number, number, number]; size: [number, number, number] };
/** A mesh of upright boxes. Copies are instances, and are only drawn from nearby. */
type Part = { blocks: Block[]; copies?: boolean };

const matrixOf = ({ at, size }: Block) => new T.Matrix4().makeScale(...size).setPosition(...at);
const roomOf = ({ at: [x, y, z], size: [w, h, d] }: Block) => [x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2];
const boxOf = (room: number[]) => new T.Box3(new T.Vector3(...room), new T.Vector3(...room.slice(3)));
function meshOf({ blocks, copies }: Part) {
  const box = new T.BoxGeometry(1, 1, 1);
  if (!copies) return new T.Mesh(boxesGeometry(blocks.map(({ at, size: [w, h, d] }) => ({ surface: "", center: new T.Vector3(...at), half: new T.Vector3(w / 2, h / 2, d / 2), turn: new T.Quaternion() }))));
  const mesh = new T.InstancedMesh(box, undefined, blocks.length);
  blocks.forEach((block, i) => mesh.setMatrixAt(i, matrixOf(block)));
  mesh.computeBoundingSphere();
  mesh.userData.near = { within: 15, around: blocks.map((block) => boxOf(roomOf(block))) } satisfies Near;
  return mesh;
}
function record(parts: Part[]) {
  const scenery = parts.map(meshOf);
  return { scenery, shapes: shapesOf(pack(scenery, scenery.map(() => true), REACHES.map(() => undefined))) };
}

/** Streets between tall houses, with a tower that is seen over the roofs, sheds, lamps, a lone lamp and two stoves that nobody sees from the street. */
function town(): Part[] {
  const roll = random(4);
  const houses: Block[] = [], sheds: Block[] = [], lamps: Block[] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) {
    houses.push({ at: [x * 24, 8, z * 24], size: [18, 16 + roll() * 2, 18] });
    if ((x + z) % 3 === 0) lamps.push({ at: [x * 24 + 10, 2, z * 24 + 6], size: [0.3, 4, 0.3] });
    if (roll() < 0.5) sheds.push({ at: [x * 24 + 12, 1, z * 24 - 4], size: [2, 2, 2] });
  }
  const tower: Block = { at: [60, 20, 60], size: [4, 40, 4] };
  const stoves: Block[] = [24, 48].map((x) => ({ at: [x, 1, 24], size: [1, 2, 1] }));
  return [{ blocks: houses }, { blocks: stoves }, { blocks: [{ at: [84, 3, 80], size: [5, 5, 0.3] }], copies: true }, ...sheds.map((shed) => ({ blocks: [shed] })), { blocks: [tower] }, { blocks: lamps, copies: true }];
}

const roll = random(9);
const RAYS = Array.from({ length: 300 }, () => new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * roll()), roll() * 2 * Math.PI).toArray());
/** How far off a ray enters a box. */
function enters(room: number[], from: number[], way: number[]) {
  let near = 0, far = Number.POSITIVE_INFINITY;
  for (let k = 0; k < 3; k++) {
    const a = (room[k] - from[k]) / way[k], b = (room[k + 3] - from[k]) / way[k];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Number.POSITIVE_INFINITY;
}
const isDrawn = (mesh: T.Mesh, from: T.Vector3) => !mesh.userData.near || isNear(mesh.userData.near, from);

/** Looks along rays instead of taking pictures. With the last bake it looks again only where that is needed. */
async function bake(parts: Part[], last?: { parts: Part[]; lists: Int32Array }) {
  const { scenery, shapes } = record(parts);
  const cells: Cell[] = [];
  for (let x = 12; x < 106; x += 4) for (let z = 12; z < 106; z += 4) {
    if (x % 24 !== 12 && z % 24 !== 12) continue;
    const middle = new T.Vector3(x, 4, z).divideScalar(CELL).round().multiplyScalar(CELL);
    const drawn = new Uint32Array(1);
    shapes.forEach(({ sphere: [sx, sy, sz, radius] }, i) => { if (new T.Sphere(new T.Vector3(sx, sy, sz), radius).distanceToPoint(middle) < NEAR) drawn[0] |= 1 << i; });
    cells.push({ key: cellAt(middle), middle, drawn });
  }
  let todo = cells;
  if (last) {
    const was = record(last.parts);
    const change = compare(was.shapes, shapes);
    const rooms = [...change.gone, ...change.come].map(({ room }) => room);
    const old = new Set(last.parts.flatMap(({ blocks }) => blocks.map((block) => JSON.stringify(block))));
    const same = parts.flatMap(({ blocks }, i) => blocks.flatMap((block) => (old.has(JSON.stringify(block)) ? [{ i, room: roomOf(block) }] : [])));
    todo = await renew(cells, last.lists, was.shapes, shapes, change, [async (from, pieces) => {
      const walls = same.filter(({ i }) => isDrawn(scenery[i], from));
      const eye = from.toArray();
      return RAYS.some((way) => {
        let wall = Number.POSITIVE_INFINITY;
        for (const { room } of walls) wall = Math.min(wall, enters(room, eye, way));
        return pieces.some((piece) => { const at = enters(rooms[piece], eye, way); return at < Number.POSITIVE_INFINITY && at <= wall; });
      });
    }]);
  }
  const all = parts.flatMap(({ blocks }, i) => blocks.map((block) => ({ i, room: roomOf(block) })));
  for (const { from, cells } of looksFrom(todo)) {
    const here = all.filter(({ i }) => isDrawn(scenery[i], from));
    const eye = from.toArray();
    for (const way of RAYS) {
      let [first, seen] = [Number.POSITIVE_INFINITY, -1];
      for (const { i, room } of here) { const at = enters(room, eye, way); if (at < first) [first, seen] = [at, i]; }
      if (seen >= 0) for (const { drawn } of cells) drawn[0] |= 1 << seen;
    }
  }
  return { parts, looked: todo.length, of: cells.length, lists: Int32Array.from([stampOf(printsOf(shapes)), 1, ...cells.flatMap(({ key, drawn }) => [key, ~drawn[0] & (2 ** parts.length - 1)])]) };
}

const change = (edit: (parts: Part[]) => void) => { const parts = town(); edit(parts); return parts; };
const TOWN = await bake(town());
const CHANGES: [what: string, parts: Part[]][] = [
  ["a house is moved", change(([{ blocks }]) => { blocks[0].at[0] += 2; })],
  ["a shed is taken away, so that the meshes after it get other numbers", change((parts) => { parts.splice(5, 1); })],
  ["a shed is built, and comes first", change((parts) => { parts.unshift({ blocks: [{ at: [36, 1, 40], size: [3, 2, 3] }] }); })],
  ["a lamp is moved", change((parts) => { parts.at(-1)!.blocks[4].at[2] += 5; })],
  ["a copy of the sign is put where nobody sees it, but the first is drawn from there too", change((parts) => { parts[2].blocks.push({ at: [78, 2, 63.6], size: [0.3, 4, 0.3] }); })],
  ["a stove is taken away, so that the street is no longer close to the middle of the two", change((parts) => { parts[1].blocks.pop(); })],
  ["nothing is changed", town()],
];
for (const [what, parts] of CHANGES) test(`looking again only where a change shows gives the lists of a whole bake when ${what}`, async () => {
  const [whole, part] = [await bake(parts), await bake(parts, TOWN)];
  expect(part.lists).toEqual(whole.lists);
  expect(part.looked).toBeLessThan(part.of);
});

test("the tower is seen over the roofs, so moving it is looked at from far away", async () => {
  const parts = change((parts) => { parts.at(-2)!.blocks[0].at[0] += 1; });
  const [whole, part] = [await bake(parts), await bake(parts, TOWN)];
  expect(part.lists).toEqual(whole.lists);
  expect(part.looked).toBeGreaterThan(20);
});

test("every piece that the bake remembers has a fingerprint, so none can change unseen", () => {
  expect(record(town()).shapes.flatMap(({ pieces }) => pieces).filter(({ print }) => !print)).toEqual([]);
});

test("the lists stop holding when a house moves inside the mesh of all houses, which keeps its size and its corners", () => {
  const [before, after] = [0, 0.01].map((step) => record(change(([{ blocks }]) => { blocks[12].at[0] += step; })));
  const [was, is] = [before, after].map(({ scenery: [houses] }) => ({ room: new T.Box3().setFromObject(houses), corners: houses.geometry.getAttribute("position").count }));
  expect(is).toEqual(was);
  expect(layoutOf(before.scenery)).toBe(stampOf(printsOf(before.shapes)));
  expect(layoutOf(after.scenery)).not.toBe(layoutOf(before.scenery));
});

test("the lists stop holding when the code that shapes a box changes, though the box has the same numbers", () => {
  const { scenery, shapes } = record(town());
  const corners = scenery[0].geometry.getAttribute("position");
  for (let i = 0; i < corners.count; i++) corners.setY(i, corners.getY(i) * 1.01);
  expect(layoutOf(scenery)).not.toBe(stampOf(printsOf(shapes)));
});

test("the lists stop holding when a copy moves, turns, grows or gets another shape", () => {
  const right = stampOf(printsOf(record(town()).shapes));
  for (const move of [new T.Matrix4().makeTranslation(0.01, 0, 0), new T.Matrix4().makeRotationY(0.01), new T.Matrix4().makeScale(1, 1.01, 1)]) {
    const [{ scenery }, at] = [record(town()), new T.Matrix4()];
    const copies = scenery.at(-1) as T.InstancedMesh;
    copies.getMatrixAt(4, at);
    copies.setMatrixAt(4, at.multiply(move));
    expect(layoutOf(scenery)).not.toBe(right);
  }
  const { scenery } = record(town());
  scenery.at(-1)!.geometry = new T.BoxGeometry(1, 1, 1.01);
  expect(layoutOf(scenery)).not.toBe(right);
});
