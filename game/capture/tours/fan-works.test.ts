import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createPlayer, STEP, step } from "../../movement/player";
import { at } from "../../world/places/fan-works";
import { TOURS } from ".";

test("Pim swings across the break in front of the fan and jumps the gap in the upper gallery without respawning", () => {
  const tour = TOURS["fan-works"];
  const bot = tour.createBot();
  const player = createPlayer(new Vector3(...tour.start));
  const events = new Set<string>();
  for (let i = 0; i < tour.length / STEP; i++) {
    step(player, bot(player));
    for (const event of player.events) {
      if (event.kind === "land" && !events.has("land")) {
        expect(player.position.distanceTo(at(15.5, -18.6, 8.5))).toBeLessThan(1);
      }
      events.add(event.kind);
    }
  }
  expect(events.has("taut")).toBe(true);
  expect(events.has("jump")).toBe(true);
  expect(events.has("land")).toBe(true);
  expect(events.has("respawn")).toBe(false);
  expect(player.grounded).toBe(true);
  expect(player.position.distanceTo(at(28.15, -7, 9.5))).toBeLessThan(1);
});
