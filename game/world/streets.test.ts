import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { reach } from "../capture/reach";
import { FEEL, STEP, createPlayer, step } from "../movement/player";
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

test("Pim can get back to market street from every reachable road and yard", () => {
  const ground = reach().filter(({ at }) => at.y >= GROUND - 0.01 && at.y <= STREET + 0.2);
  const key = (x: number, z: number) => x * 10000 + z;
  const left = new Map(ground.map((spot) => [key(spot.at.x, spot.at.z), spot]));
  const queue = ground.filter(({ at }) => at.x === -2 && at.z === -82 && at.y === STREET);
  const origin = new Vector3(), way = new Vector3();
  while (queue.length) {
    const { at } = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const distance of [2, 6]) {
      const id = key(at.x + dx * distance, at.z + dz * distance);
      const next = left.get(id);
      if (!next || at.y - next.at.y > (distance === 2 ? FEEL.climbHeight : 0.6)) continue;
      origin.copy(at).setY(Math.max(at.y, next.at.y) + 1.1);
      if (raycast(origin, way.set(dx, 0, dz), distance) <= distance) continue;
      left.delete(id);
      queue.push(next);
    }
  }
  expect([...left.values()].filter(({ surface }) => ["ground", "street", "pavement", "setts_dark"].includes(surface))).toEqual([]);
}, 30000);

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
