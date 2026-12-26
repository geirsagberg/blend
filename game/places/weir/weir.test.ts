import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { branch } from "../../world/level";
import { bridge } from "./weir";

test("a train that takes the branch runs straight over the weir's bridge", () => {
  const spot = new Vector3();
  for (let along = -60; along <= 60; along += 5) {
    const middle = bridge(along, 5.05);
    let near = Infinity;
    for (let d = 700; d < 1000; d += 0.25) near = Math.min(near, branch.at(d, spot).distanceTo(middle));
    expect(near).toBeLessThan(0.4);
  }
});
