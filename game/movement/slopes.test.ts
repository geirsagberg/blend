import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { landAt } from "../world/land";
import { random } from "../world/place";
import { HILL, near, solids } from "../world/solids";
import { STEP, createPlayer, step } from "./player";

test("Pim runs on the hillside as it is drawn, without a hidden edge", () => {
  const roll = random(12);
  let [runs, stops, off] = [0, 0, 0];
  for (let tries = 0; runs < 60 && tries < 6000; tries++) {
    const [x, z] = [(roll() < 0.5 ? -1 : 1) * (122 + roll() * 70), 140 - roll() * 700];
    const y = landAt(x, z);
    const yaw = roll() * Math.PI * 2;
    const ahead = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // Nothing stands in the way, such as a tree.
    const clear = [...near(x, z, x + ahead.x * 13, z + ahead.z * 13, 1)].every((i) => {
      if (i >= HILL) return true;
      const { center, half } = solids[i];
      const along = Math.max(0, Math.min(13, (center.x - x) * ahead.x + (center.z - z) * ahead.z));
      return Math.hypot(center.x - x - ahead.x * along, center.z - z - ahead.z * along) > Math.hypot(half.x, half.z) + 0.6;
    });
    if (!(y > -20) || !clear) continue;
    runs++;
    const p = createPlayer(new Vector3(x, y, z));
    let fastest = 0;
    for (let i = 0; i < 1.2 / STEP; i++) {
      step(p, { move: { x: 0, y: 1 }, yaw, pitch: 0, jump: false, hook: false });
      if (p.grounded && p.surface === "hillside") off = Math.max(off, Math.abs(p.position.y - landAt(p.position.x, p.position.z)));
      const speed = Math.hypot(p.velocity.x, p.velocity.z);
      if (fastest > 6 && speed < 1.5 && landAt(p.position.x - Math.sin(yaw) * 1.5, p.position.z - Math.cos(yaw) * 1.5) < p.position.y + 1.5) stops++;
      fastest = Math.max(fastest, speed);
    }
  }
  expect(runs).toBeGreaterThan(20);
  expect(stops).toBe(0);
  expect(off).toBeLessThan(0.01);
});

test("The hill is solid where a place cuts into it", () => {
  // Beside the way into the tunnel by the station the land stands 13 m high.
  const p = createPlayer(new Vector3(151.6, -1.3, -446.5));
  for (let i = 0; i < 3 / STEP; i++) step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0, jump: false, hook: false });
  expect(p.position.z).toBeGreaterThan(-451);
});
