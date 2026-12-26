import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { EYE, type Event, type Input, STEP, createPlayer, step } from "../../movement/player";
import { hillsideHomes } from "./hillside-homes";

test("a run through the hillside homes goes down over the roofs, and swings back up without a respawn", () => {
  const p = createPlayer(new Vector3(...hillsideHomes.start));
  const bot = hillsideHomes.createBot();
  const events: Event[] = [];
  let lowest = Infinity;
  for (let i = 0; i < hillsideHomes.length / STEP; i++) {
    step(p, bot(p));
    events.push(...p.events);
    lowest = Math.min(lowest, p.position.y);
  }
  expect(events.some((e) => e.kind === "respawn")).toBe(false);
  expect(events.filter((e) => e.kind === "hook")).toHaveLength(1);
  expect(lowest).toBeLessThan(6);
  expect(p.position.y).toBeGreaterThan(13);
});

test("a swing on the goods cable takes Pim from the railway to the hillside homes", () => {
  const p = createPlayer(new Vector3(61.8, 37, -108.8));
  const input: Input = { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.1, jump: false, hook: false };
  let swung = false;
  for (let t = 0; t < 11 && !(swung && p.grounded); t += STEP) {
    input.yaw = Math.atan2(p.position.x - 160, p.position.z + 54);
    if (!p.rope && p.velocity.y < -6 && p.target && p.position.x < 138) input.hook = true;
    if (p.rope && p.rope.age > 0.6 && p.velocity.y > 0 && (p.rope.point.y - p.position.y - EYE) / p.rope.length < 0.7) input.hook = false;
    step(p, input);
    if (p.events.some((e) => e.kind === "hook")) swung = true;
    expect(p.events.some((e) => e.kind === "respawn")).toBe(false);
  }
  expect(p.position.x).toBeGreaterThan(130);
  expect(p.position.y).toBeGreaterThan(5);
});
