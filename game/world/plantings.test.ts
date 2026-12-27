import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { overlap } from "../movement/overlap";
import { hardscape, plantings } from "./plantings";
import { FIRST_CAR, near, solids } from "./solids";

test("Plant stems and lower branches clear the walls, steps, rails and paving", () => {
  const at = new Vector3(), normal = new Vector3();
  const hits: string[] = [];
  for (const [name, places] of plantings) for (const place of places) {
    const { x, y, z } = at.setFromMatrixPosition(place);
    const scale = place.getMaxScaleOnAxis();
    const tree = /oak|wood|pine|cypress|tree|blossom|citrus|olive/.test(name);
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
