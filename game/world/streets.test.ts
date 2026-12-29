import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../movement/player";
import { raycast } from "../movement/solid";
import { GROUND, STREET } from "./level";
import { solids } from "./solids";
import { lanes } from "./streets";

test("Pim can run up the steps from the mills to market street", () => {
  const pim = createPlayer(new Vector3(-2.5, GROUND, -73));
  for (let i = 0; i < 2 / STEP; i++) step(pim, { yaw: 0, pitch: 0, move: { x: 0, y: 1 }, jump: false, hook: false });
  expect(pim.position.y).toBeCloseTo(STREET);
  expect(pim.position.z).toBeLessThan(-80);
});

test("every road runs on until it meets a curb, a wall or another road", () => {
  const hit = { box: -1 };
  const eye = new Vector3(), down = new Vector3(0, -1, 0);
  const loose = lanes.flatMap(([x, z, w, d]) => [-1, 1].filter((end) => {
    const [length, width] = [Math.max(w, d), Math.min(w, d)];
    const open = [-0.45, -0.3, -0.1, 0.1, 0.3, 0.45].filter((k) => {
      const [along, across] = [end * (length / 2 + 0.4), k * width];
      const height = raycast(w > d ? eye.set(x + along, GROUND + 3.5, z + across) : eye.set(x + across, GROUND + 3.5, z + along), down, 5, hit);
      return height < 5 && solids[hit.box].surface === "ground";
    });
    return open.length === 6;
  }).map((end) => `${x}, ${z} at ${end}`));
  expect(loose).toEqual([]);
});
