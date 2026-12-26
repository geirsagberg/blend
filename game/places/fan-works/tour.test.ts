import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../../movement/player";
import { bearing } from "../../world/level";
import { CLIFF_WALK, at, lower } from "./fan-works";
import { TOURS } from "../../capture/tours";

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
  expect(player.position.distanceTo(at(28.15, -7, 7.8))).toBeLessThan(1.5);
});

test("Pim can jog every gangway, stair and gallery both ways without falling", () => {
  type Spot = [number, number, number];
  const ways: Spot[][] = [
    [[-13.6, -23.5, 70.4], [-34.6, -23.5, 51.6], [-28.3, -23.2, 33], [-18.2, -22.3, 31], [-18.2, -22.3, 19], [0, -22.3, 19]],
    [[13.5, -18.6, 8.1], [20.5, -18.6, 10.7], [21.9, -18.6, 14], [21.9, -18.6, 29], [22.4, -18.6, 31.9], [46.9, -7, 31.5], [49.5, -7, 31.4], [49.5, -7, 28.7], [39.3, -7, 29.9], [28.3, -7, 30], [28.15, -7, 13.6]],
    [[49.5, -7, 28.7], ...CLIFF_WALK.slice(7, -1)],
    [[28.15, -7, 9], [28.15, -7, 8], [33.9, -7, 7.5], [33.9, -7, -4]],
  ];
  for (const way of ways) for (const line of [way, way.toReversed()]) {
    const player = createPlayer(at(...line[0]));
    for (const spot of line.slice(1)) {
      const goal = at(...spot);
      const away = () => Math.hypot(goal.x - player.position.x, goal.z - player.position.z);
      for (let i = 0; i < 15 / STEP && away() > 0.7; i++) step(player, { move: { x: 0, y: 0.35 }, yaw: Math.atan2(player.position.x - goal.x, player.position.z - goal.z), pitch: 0, jump: false, hook: false });
      expect(away()).toBeLessThan(0.71);
      expect(Math.abs(player.position.y - goal.y)).toBeLessThan(1);
    }
  }
});

test("The rail on the cliff stops Pim from walking into the sea", () => {
  const player = createPlayer(at(60, -7, CLIFF_WALK[8][2] - 0.5));
  for (let i = 0; i < 2 / STEP; i++) step(player, { move: { x: 0, y: 0.1 }, yaw: bearing + Math.PI, pitch: 0, jump: false, hook: false });
  expect(player.position.y).toBeCloseTo(at(0, -7, 0).y, 1);
});
