import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { CLIFF_WALK, WALKS, at, bearing, lower } from "../../world/places/fan-works";
import { TOURS } from ".";

test("Pim swings up to the broken gallery, leaps the break, climbs the cliff and jumps the gap above", () => {
  const tour = TOURS["fan-works"];
  const bot = tour.createBot();
  const player = createPlayer(new Vector3(...tour.start));
  const events = new Set<string>();
  const landings: Vector3[] = [];
  for (let i = 0; i < tour.length / STEP; i++) {
    step(player, bot(player));
    for (const { kind } of player.events) {
      events.add(kind);
      if (kind === "land") landings.push(player.position.clone());
    }
  }
  expect(events.has("taut")).toBe(true);
  expect(events.has("respawn")).toBe(false);
  expect(landings[0].distanceTo(lower(-4))).toBeLessThan(2.5);
  expect(landings[1].distanceTo(lower(4))).toBeLessThan(2.5);
  expect(player.grounded).toBe(true);
  expect(player.position.distanceTo(at(28.15, -7, 10))).toBeLessThan(1.5);
});

test("Every gangway, stair and gallery of the fan works has a floor from end to end", () => {
  const down = new Vector3(0, -1, 0);
  const lines = [...WALKS.map(({ from, to }) => [from, to]), ...CLIFF_WALK.slice(1).map((to, i) => [CLIFF_WALK[i], to])];
  for (const [a, b] of lines) for (let t = 0.06; t < 0.95; t += 0.04) {
    const spot = at(...a).lerp(at(...b), t);
    spot.y += 1.6;
    expect(Math.abs(raycast(spot, down, 3) - 1.6)).toBeLessThan(0.25);
  }
});

test("The rail on the cliff stops Pim from walking into the sea", () => {
  const player = createPlayer(at(60, -7, CLIFF_WALK[8][2] - 0.5));
  for (let i = 0; i < 2 / STEP; i++) step(player, { move: { x: 0, y: 0.1 }, yaw: bearing + Math.PI, pitch: 0, jump: false, hook: false });
  expect(player.position.y).toBeCloseTo(at(0, -7, 0).y, 1);
});
