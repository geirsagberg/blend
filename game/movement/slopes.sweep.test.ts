import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { HILL, solids } from "../world/solids";
import { STEP, createPlayer, step } from "./player";

/** When the climb or fall changes by more than this from one step to the next, in m/s, it is felt as a rattle. */
const RATTLE = 1.5;

test("Pim runs down roofs and stairs without rattling", () => {
  const up = new Vector3();
  let [steps, rattles] = [0, 0];
  for (const { center, half, turn } of solids.slice(0, HILL)) {
    up.set(0, 1, 0).applyQuaternion(turn);
    if (up.y > 0.995 || up.y < 0.72 || Math.max(half.x, half.z) < 2.5 || Math.min(half.x, half.z) < 0.5) continue;
    const steep = Math.hypot(up.x, up.z);
    const p = createPlayer(new Vector3(center.x - (up.x / steep) * 1.2, center.y + (half.y + 1.2 * steep) / up.y, center.z - (up.z / steep) * 1.2));
    let last = 0;
    for (let i = 0; i < 40; i++) {
      const { y } = p.position;
      step(p, { move: { x: 0, y: 1 }, yaw: Math.atan2(-up.x, -up.z), pitch: 0, jump: false, hook: false });
      const climb = (p.position.y - y) / STEP;
      if (i > 8) steps++;
      if (i > 8 && Math.abs(climb - last) > RATTLE) rattles++;
      last = climb;
    }
  }
  expect(steps).toBeGreaterThan(10000);
  expect(rattles / steps).toBeLessThan(0.05);
});
