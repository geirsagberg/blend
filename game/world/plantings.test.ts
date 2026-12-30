import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { overlap } from "../movement/overlap";
import { LAND, ground, isOurs } from "../places/weir/weir";
import { city } from "./city";
import { landAt } from "./land";
import { hardscape } from "./plantings";
import { FIRST_CAR, HILL, near, solids } from "./solids";

const isTree = (name: string) => /oak|wood|pine|cypress|tree|blossom|citrus|olive/.test(name);

test("Plant stems and lower branches clear the walls, steps, rails and paving", () => {
  const at = new Vector3(), normal = new Vector3();
  const hits: string[] = [];
  for (const [name, places] of city.plantings) for (const place of places) {
    const { x, y, z } = at.setFromMatrixPosition(place);
    const scale = place.getMaxScaleOnAxis();
    const tree = isTree(name);
    for (const i of near(x, z, x, z, 1.5 * scale)) {
      const box = solids[i];
      if (i >= FIRST_CAR || !hardscape.has(box.surface)) continue;
      for (let h = 0.4; h <= (tree ? 3 : 1); h += 0.2) {
        at.y = y + h * scale;
        if (overlap(box, at, scale * (h > 2.4 ? 1 : 0.12), normal) > 0) {
          hits.push(`${name} at ${x}, ${z} crosses ${box.surface}`);
          break;
        }
      }
    }
  }
  expect(hits).toEqual([]);
});

test("No solid trunk is left where a tree was taken away", () => {
  const standing = new Set(solids);
  const left = [...city.trunks].filter(([, trunk]) => trunk.some((box) => standing.has(box)));
  expect(left.map(([place]) => new Vector3().setFromMatrixPosition(place).toArray().map(Math.round))).toEqual([]);
  expect(city.trunks.size).toBeGreaterThan(0);
});

type Layer = { top: number; bottom: number; boulder?: boolean };
/** Everything solid that a line straight down through a spot passes. */
function layersAt(x: number, z: number) {
  const layers: Layer[] = [];
  const back = new Quaternion(), from = new Vector3(), down = new Vector3();
  for (const i of near(x, z, x, z, 0)) {
    const { center, half, turn, surface } = solids[i];
    if (i >= HILL || surface === "wood") continue;
    back.copy(turn).invert();
    from.set(x, 1000, z).sub(center).applyQuaternion(back);
    down.set(0, -1, 0).applyQuaternion(back);
    let [enter, leave] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
    for (const axis of ["x", "y", "z"] as const) {
      const [a, b] = [-half[axis], half[axis]].map((side) => (side - from[axis]) / (down[axis] || 1e-9)).sort((a, b) => a - b);
      [enter, leave] = [Math.max(enter, a), Math.min(leave, b)];
    }
    if (enter < leave) layers.push({ top: 1000 - enter, bottom: 1000 - leave, boulder: surface === "rock" });
  }
  const land = landAt(x, z);
  if (!Number.isNaN(land)) layers.push({ top: land, bottom: Number.NEGATIVE_INFINITY });
  if (x > LAND.x[0] && x < LAND.x[1] && z > LAND.z[0] && z < LAND.z[1] && isOurs(x, z)) layers.push({ top: ground(x, z), bottom: Number.NEGATIVE_INFINITY });
  return layers;
}
/** The ground that something stands on or in: up through all that lies on top of each other, or else the first thing below. */
function groundUnder(y: number, layers: Layer[]) {
  let found: Layer | undefined;
  for (let on: Layer | undefined; (on = layers.find(({ top, bottom }) => top > (found?.top ?? y) && bottom <= (found?.top ?? y) + 0.02)); ) found = on;
  return found ?? layers.filter(({ top }) => top <= y).sort((a, b) => b.top - a.top)[0];
}

test("No tree's trunk base is more than 5 cm above the ground under it", () => {
  const floating: string[] = [];
  let checked = 0;
  for (const [name, places] of city.plantings) if (isTree(name)) for (const place of places) {
    const { x, y, z } = new Vector3().setFromMatrixPosition(place);
    const layers = layersAt(x, z);
    // A tree may come up between boulders, or stand on one.
    const [gap = Number.NaN] = [layers.filter(({ boulder }) => !boulder), layers].flatMap((all) => groundUnder(y, all) ?? []).map(({ top }) => y - top).sort((a, b) => Math.abs(a) - Math.abs(b));
    checked++;
    if (!(gap <= 0.05)) floating.push(`${name} at ${[x, y, z].map((n) => n.toFixed(1))}: ${gap.toFixed(2)} m`);
  }
  expect(floating).toEqual([]);
  expect(checked).toBeGreaterThan(4000);
});
