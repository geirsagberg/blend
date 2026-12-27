import { expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { ROUND, course, ship } from "./ship";
import { MAST, blades, openness } from "./sail";

const [at, turn] = [new Vector3(), new Quaternion()];
test("the sail folds before the ship comes near, and never touches it", () => {
  let [open, shut] = [0, 0];
  for (let time = 0; time < ROUND; time += 0.25) {
    const spread = openness(time);
    if (spread === 1) open++;
    if (spread === 0) shut++;
    course(time, at, turn);
    const boxes = ship.shapes.map((shape) => shape(new Matrix4().compose(at, turn, new Vector3(1, 1, 1))));
    for (const { course } of blades) {
      const [hub, way] = [new Vector3(), new Quaternion()];
      course(time, hub, way);
      for (let out = 1; out < 11; out++) for (const { center, half, turn } of boxes) {
        const spot = new Vector3(0, out, 0).applyQuaternion(way).add(hub).sub(center).applyQuaternion(turn.clone().invert());
        const away = Math.hypot(Math.max(0, Math.abs(spot.x) - half.x), Math.max(0, Math.abs(spot.y) - half.y), Math.max(0, Math.abs(spot.z) - half.z));
        expect(away).toBeGreaterThan(1.5);
      }
    }
  }
  expect(open).toBeGreaterThan(40);
  expect(shut).toBeGreaterThan(8);
});

test("nobody on the deck can walk into a blade", () => {
  for (let time = 0; time < ROUND; time += 0.5) for (const { course } of blades) {
    course(time, at, turn);
    expect(at.y + Math.min(0, new Vector3(0, 11, 0).applyQuaternion(turn).y)).toBeGreaterThan(MAST.y + 3);
  }
});
