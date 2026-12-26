import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createPlayer, STEP, step } from "../../movement/player";
import { TOURS } from "../../capture/tours";

test("Pim rides the orchard line into the harbor, runs aboard the ship and swings from its crane to the quay without respawning", () => {
  const tour = TOURS.harbor;
  const bot = tour.createBot();
  const player = createPlayer(new Vector3(...tour.start));
  const events: string[] = [];
  const landings: string[] = [];
  const underfoot = new Set<string>();
  for (let i = 0; i < tour.length / STEP; i++) {
    step(player, bot(player));
    for (const event of player.events) {
      events.push(event.kind);
      if (event.kind === "land") landings.push(event.surface);
    }
    if (player.grounded) underfoot.add(player.surface);
  }
  expect(events).not.toContain("respawn");
  expect(events.filter((kind) => kind === "hook")).toHaveLength(2);
  expect(events).toContain("vault");
  expect(landings[0]).toBe("wet_flag");
  expect(underfoot).toContain("plank");
  expect(landings.at(-1)).toBe("setts");
  expect(player.grounded).toBe(true);
  expect(player.position.y).toBeCloseTo(-22);
});
