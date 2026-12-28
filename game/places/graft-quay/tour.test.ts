import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Event, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { GROUND } from "../../world/level";
import { LEVELS, QUAY, STAIR, TRUNK, lanesAt, turnsAt } from "./graft-quay";
import { ROUND } from "./ship";
import { graftQuay, onTheShip, throughTheFork } from "./tour";

function play(legs: Leg[], time = 3, seconds = 9, start = graftQuay.start) {
  const p = createPlayer(new Vector3(...start));
  p.time = time;
  const bot = follow(legs, 0, 0);
  const events: Event[] = [];
  let [landed, slowest, snap] = [false, 99, 0];
  const before = new Vector3();
  while (p.time < time + seconds) {
    before.copy(p.velocity);
    const hangs = p.rope?.mover;
    step(p, bot(p));
    if (hangs && p.rope) snap = Math.max(snap, before.distanceTo(p.velocity));
    events.push(...p.events);
    const onDeck = p.grounded && Math.abs(p.position.y - QUAY.top) < 0.1 && p.position.z < QUAY.z1 + 0.5;
    if (onDeck && !landed) slowest = p.velocity.length();
    landed ||= onDeck;
  }
  return { p, landed, slowest, snap, respawned: events.some(({ kind }) => kind === "respawn"), hooks: events.filter(({ kind }) => kind === "hook").length };
}
const APART = 0.1;
const longest = (tries: boolean[]) => tries.reduce(([most, now], ok) => [Math.max(most, ok ? now + 1 : 0), ok ? now + 1 : 0], [0, 0])[0];

test("Pim runs out through the gate, swings from the ship and lands on the nursery at a run", () => {
  const { landed, slowest, respawned, hooks } = play(onTheShip());
  expect(respawned).toBe(false);
  expect(hooks).toBe(1);
  expect(landed).toBe(true);
  expect(slowest).toBeGreaterThan(9);
});

test("the line under the ship draws Pim into the swing without a snap", () => {
  for (const time of [2, 3, 4, 6, 8]) {
    const { landed, snap } = play(onTheShip(), time);
    expect(landed).toBe(true);
    expect(snap).toBeLessThan(2);
  }
});

test("Pim dives from the gate, swings through the fork and comes up over the far edge onto the nursery", () => {
  const { landed, slowest, respawned, hooks } = play(throughTheFork(), 25);
  expect(respawned).toBe(false);
  expect(hooks).toBe(1);
  expect(landed).toBe(true);
  expect(slowest).toBeGreaterThan(9);
});

test("whenever Pim comes to the gate, one of the two swings leads across", () => {
  let ships = 0;
  for (let time = 0; time < ROUND; time += 2) {
    const [ship, fork] = [play(onTheShip(), time), play(throughTheFork(), time)];
    if (ship.landed) ships++;
    expect(fork.landed).toBe(true);
  }
  // The ship is there for more than ten seconds in every round.
  expect(ships * 2).toBeGreaterThanOrEqual(10);
});

test("there is room for an early or a late hand on both swings", () => {
  const angles = Array.from({ length: 13 }, (_, i) => 0.2 + i * APART);
  expect(longest(angles.map((up) => play(onTheShip(up)).landed))).toBeGreaterThanOrEqual(4);
  expect(longest(angles.map((up) => play(throughTheFork(up), 25).landed))).toBeGreaterThanOrEqual(3);
});

test("Pim who misses everything starts again at the gate", () => {
  const { p, respawned } = play([...onTheShip().slice(0, 3), { look: [-94.5, 30, -60], until: (p) => p.grounded, run: false }, { look: [-94.5, 41, -60], run: false, until: () => false }], 25);
  expect(respawned).toBe(true);
  expect(p.position.z).toBeGreaterThan(-22);
  expect(p.position.y).toBeGreaterThan(39);
});

test("Pim climbs the stair from the street to the nursery", () => {
  const spots: [number, number, number][] = LEVELS.slice(1).flatMap((y, i): [number, number, number][] => {
    const end = turnsAt(i)[i % 2 ? 0 : 1], out = end + (i % 2 ? 0.8 : -0.8);
    return [[lanesAt(i)[i % 2], y, out], [lanesAt(i + 1)[(i + 1) % 2], y, out]];
  });
  const legs = spots.flatMap((spot, i): Leg[] => {
    const eyes = ([x, y, z]: [number, number, number]): [number, number, number] => [x, y + 1.6, z];
    return [
      { look: eyes(spot), until: (p) => Math.hypot(p.position.x - spot[0], p.position.z - spot[2]) < 0.5 },
      { look: eyes(spots[i + 1] ?? [-95, QUAY.top, -54]), run: false, until: (_, since) => since > 0.4 },
    ];
  });
  const { p, respawned } = play([...legs, { ...legs.at(-1)!, until: () => false }], 25, 60, [lanesAt(0)[0], GROUND, STAIR.south + 1.5]);
  expect(respawned).toBe(false);
  expect(p.position.y).toBeCloseTo(QUAY.top, 1);
});

test("the way through the fork stays open", () => {
  for (const x of [-1.5, 0, 1.5]) for (const y of [3, 6, 9]) expect(raycast(new Vector3(TRUNK.x + x, TRUNK.fork + y, -40), new Vector3(0, 0, -1), 30)).toBeGreaterThan(29);
});
