import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { city } from "../world/city";
import { EYE, FEEL, STEP, createPlayer, step } from "./player";

test("The line never gets longer while Pim reels in, wherever they throw it", () => {
  const holds = city.holds.filter((hold) => !hold.grip && hold.along === undefined), grown: string[] = [];
  let bent = 0;
  for (let i = 0; i < holds.length; i += 19) {
    const yaw = i, side = (i % 3) - 1, away = 12 + (i % 14);
    const p = createPlayer(holds[i].point.clone().add(new Vector3(Math.sin(yaw) * away, -6 - (i % 9) - EYE, Math.cos(yaw) * away)));
    p.grounded = false;
    p.velocity.set(-Math.sin(yaw) * 14, -4, -Math.cos(yaw) * 14);
    while (p.time < 4) {
      const { rope } = p, reels = p.time > 0.8, length = rope?.length ?? 0;
      step(p, { move: { x: side, y: 1 }, yaw, pitch: 0.4, jump: reels, hook: p.time > 0.02 });
      // Until the hook bites, the line runs out as it flies.
      if (!reels || !rope || p.rope !== rope || rope.age < rope.arrives + 2 * STEP) continue;
      if (rope.bends.length) bent++;
      // Past a bend at least two meters stay free.
      if (rope.length > Math.max(length, FEEL.ropeMin, rope.laid && rope.laid + 2) + 1e-9) grown.push(`${holds[i].point.toArray().map((n) => n.toFixed(1))} after ${p.time.toFixed(2)} s: ${length.toFixed(2)} to ${rope.length.toFixed(2)} m`);
    }
  }
  expect(grown).toEqual([]);
  expect(bent * STEP).toBeGreaterThan(60);
});
