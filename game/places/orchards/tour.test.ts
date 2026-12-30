import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createPlayer, STEP, step } from "../../movement/player";
import { ladders } from "../../world/ladders";
import { orchards, orchardsPier } from "./tour";

test("Pim swings from the terrace, crosses the orchard and catches the line without falling", () => {
  const pim = createPlayer(new Vector3(...orchards.start));
  const play = orchards.createBot();
  const events = new Set<string>();
  let crossed = false;
  for (let i = 0; i < orchards.length / STEP; i++) {
    step(pim, play(pim));
    for (const event of pim.events) events.add(event.kind);
    if (pim.grounded && pim.position.x < -85 && pim.position.y > 39.9) crossed = true;
  }
  expect(events.has("respawn")).toBe(false);
  expect(events.has("release")).toBe(true);
  expect(crossed).toBe(true);
  expect(events.has("pylon")).toBe(true);
  expect(pim.rope?.run?.way).toBe(1);
});

test("Pim runs up the steps from the beds to the top of the cistern", () => {
  const pim = createPlayer(new Vector3(-72, 40, 23));
  for (let i = 0; i < 4 / STEP && pim.position.x < -52; i++) {
    step(pim, { yaw: -Math.PI / 2, pitch: 0, move: { x: 0, y: 1 }, jump: false, hook: false });
  }
  expect(pim.position.y).toBeCloseTo(43.6, 1);
});

test("Pim climbs the one pier that has a ladder, from the street to the landing and on to the beds", () => {
  const under = ladders.filter(({ foot }) => foot.x > -110 && foot.x < -67 && foot.z > -22 && foot.z < 24);
  expect(under).toHaveLength(2);
  const pim = createPlayer(new Vector3(...orchardsPier.start));
  const play = orchardsPier.createBot();
  /** How high the floor is at the end of every climb. */
  const tops: number[] = [];
  for (let i = 0, climbing = false; i < orchardsPier.length / STEP; i++) {
    step(pim, play(pim));
    expect(pim.events.some(({ kind }) => kind === "respawn")).toBe(false);
    if (climbing && !pim.climb) tops.push(pim.position.y);
    climbing = !!pim.climb;
  }
  expect(tops.map((y) => Math.round(y * 10) / 10)).toEqual([24.4, 40]);
  expect(pim.grounded).toBe(true);
  expect(pim.position.y).toBeCloseTo(40, 1);
  expect(pim.position.x).toBeLessThan(-69);
});
