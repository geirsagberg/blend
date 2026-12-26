import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createPlayer, STEP, step } from "../../movement/player";
import { orchards } from "./orchards";

test("Pim swings from the terrace, crosses the orchard and catches the line without falling", () => {
  const pim = createPlayer(new Vector3(...orchards.start));
  const play = orchards.createBot();
  const events = new Set<string>();
  let crossed = false;
  for (let i = 0; i < orchards.length / STEP; i++) {
    step(pim, play(pim));
    for (const event of pim.events) events.add(event.kind);
    if (pim.grounded && pim.position.x < -85 && pim.position.y >= 40) crossed = true;
  }
  expect(events.has("respawn")).toBe(false);
  expect(events.has("release")).toBe(true);
  expect(crossed).toBe(true);
  expect(events.has("pylon")).toBe(true);
  expect(pim.rope?.run?.way).toBe(1);
});
