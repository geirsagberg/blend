import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { castsGeometry } from "./arches.draw";
import { city } from "./city";
import { near, solids } from "./solids";

const inside = new Vector3(), spot = new Vector3();

test("the concrete of every arch and pier is drawn where Pim touches it", () => {
  const drawn = castsGeometry(city.casts).getAttribute("position"), loose = new Set<string>();
  expect(drawn.count).toBeGreaterThan(10_000);
  for (let i = 0; i < drawn.count; i++) {
    spot.fromBufferAttribute(drawn, i);
    // The raised band along an arch stands out by 8 cm.
    const held = near(spot.x, spot.z, spot.x, spot.z, 0.1).some((index) => {
      const { center, half, turn } = solids[index];
      inside.copy(spot).sub(center).applyQuaternion(turn.clone().invert());
      return Math.max(Math.abs(inside.x) - half.x, Math.abs(inside.y) - half.y, Math.abs(inside.z) - half.z) < 0.1;
    });
    if (!held) loose.add(spot.toArray().map((n) => n.toFixed(1)).join(" "));
  }
  expect([...loose]).toEqual([]);
});
