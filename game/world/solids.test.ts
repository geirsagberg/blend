import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Input, STEP, createPlayer, step } from "../movement/player";
import { raycast } from "../movement/solid";

const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
/** How far Pim comes when they run from a spot toward another, where 1 is all the way. */
function run(from: Vector3, to: Vector3) {
  const p = createPlayer(from.clone());
  const input = { ...still, move: { x: 0, y: 1 }, yaw: Math.atan2(from.x - to.x, from.z - to.z) };
  for (let t = 0; t < 0.7; t += STEP) step(p, input);
  const way = to.clone().sub(from);
  return p.position.clone().sub(from).dot(way) / way.lengthSq();
}

test("each leg of the gantry on the fruit house stops Pim", () => {
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const leg = new Vector3(-13 + x * 1.35, 1.2, -425 + z * 1.25);
    expect(run(leg.clone().add(new Vector3(0, 0, z * 2.5)), leg)).toBeLessThan(0.9);
  }
});

test("a handcart in the lane of the First Deck and the brick under the platform stair stop Pim", () => {
  expect(run(new Vector3(2.4, 40, 18.2), new Vector3(5.35, 40, 18.2))).toBeLessThan(0.9);
  expect(run(new Vector3(8.6, -21.64, -305), new Vector3(11.05, -21.64, -305))).toBeLessThan(0.95);
});

test("the steam branch on the pier walk and its valve stop Pim, and carry whoever lands on them", () => {
  const [walk, face] = [17.6, -99.5];
  expect(run(new Vector3(9.57, walk, face + 0.62), new Vector3(7.77, walk, face + 0.62))).toBeLessThan(0.9);
  // From the railing, a reach at the red wheel meets it before the pipe behind it.
  expect(raycast(new Vector3(7.35, walk + 1.15, face + 1.15), new Vector3(0, 0, -1), 1)).toBeLessThan(0.4);
  const p = createPlayer(new Vector3(7.35, walk + 2, face + 0.4));
  for (let t = 0; t < 1; t += STEP) step(p, still);
  expect(p.position.y).toBeGreaterThan(walk + 1.2);
});
