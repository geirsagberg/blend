import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Event, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { GROUND } from "../../world/level";
import { WEATHERS } from "../../look/weather";
import { createSky, stepSky } from "../../movement/forecast";
import { intoTheWashrooms, throughTheArch, washSteps } from "./tour";
import { BEAM, FLOOR, HOIST, LANES, STAIR } from "./wash-steps";

type Moment = { time: number; at: Vector3; speed: number; grounded: boolean };
function play(legs: Leg[], start = washSteps.start, seconds = washSteps.length, yaw = -0.1) {
  const p = createPlayer(new Vector3(...start));
  const bot = follow(legs, yaw, 0);
  const events: (Event & { time: number; at: Vector3 })[] = [];
  const path: Moment[] = [];
  while (p.time < seconds) {
    step(p, bot(p));
    events.push(...p.events.map((e) => ({ ...e, time: p.time, at: p.position.clone() })));
    path.push({ time: p.time, at: p.position.clone(), speed: p.velocity.length(), grounded: p.grounded });
  }
  const catches = events.flatMap((e) => (e.kind === "hook" ? [e.point] : []));
  return { events, path, catches, respawned: events.some((e) => e.kind === "respawn") };
}
/** How many seconds long the longest unbroken stretch of good releases is. */
const longest = (tries: boolean[], apart: number) => Math.max(...tries.map((_, i) => tries.slice(i).findIndex((ok) => !ok)).map((n, i) => (n < 0 ? tries.length - i : n))) * apart;
const near = (point: Vector3 | undefined, y: number) => !!point && Math.abs(point.y - y) < 0.1;
const overStreet = (point: Vector3) => near(point, 13) && point.z < -180;

test("Pim swings from the hoist onto the washroom floor, runs out through the back and catches the beam over the street", () => {
  const { catches, path, respawned } = play(intoTheWashrooms());
  expect(respawned).toBe(false);
  expect(near(catches[0], HOIST.y)).toBe(true);
  expect(catches.some(overStreet)).toBe(true);
  const inside = path.filter(({ at }) => at.x > 33 && at.x < 47 && at.z < -124 && at.z > -139 && at.y > FLOOR - 0.1 && at.y < FLOOR + 6);
  expect(inside.some(({ grounded, at }) => grounded && Math.abs(at.y - FLOOR) < 0.1)).toBe(true);
  expect(Math.min(...inside.map(({ speed }) => speed))).toBeGreaterThan(15);
});

test("Pim falls further, swings from the truss and the beam under the floor, and goes out through the middle arch at speed", () => {
  const { catches, path, respawned } = play(throughTheArch());
  expect(respawned).toBe(false);
  expect(near(catches[0], 19.4)).toBe(true);
  expect(near(catches[1], BEAM.y)).toBe(true);
  expect(overStreet(catches[2])).toBe(true);
  const out = path.find(({ at }) => at.z < -141)!;
  expect(out.at.x).toBeGreaterThan(38.2);
  expect(out.at.x).toBeLessThan(45.4);
  expect(out.speed).toBeGreaterThan(20);
});

test("both ways pass under the main over the street, not through it", () => {
  for (const legs of [intoTheWashrooms(), throughTheArch()]) {
    const under = play(legs).path.filter(({ at }) => Math.abs(at.z + 187.6) < 1.5);
    expect(under.length).toBeGreaterThan(0);
    expect(Math.max(...under.map(({ at }) => at.y))).toBeLessThan(8);
  }
});

const APART = 0.05;
const times = (from: number, to: number) => Array.from({ length: Math.round((to - from) / APART) + 1 }, (_, i) => from + i * APART);
test("letting go of the hoist brings Pim into the washrooms or the garden within a quarter of a second or more", () => {
  const good = times(0.4, 1).map((release) => {
    const { path, respawned } = play(intoTheWashrooms(release), undefined, 6);
    return !respawned && path.some(({ at }) => at.x > 31 && at.z < -121 && at.y > FLOOR - 0.1);
  });
  expect(longest(good, APART)).toBeGreaterThanOrEqual(0.25);
});

test("letting go of the truss, and of the beam after it, leaves a quarter of a second or more to go through the arch", () => {
  const through = (first?: number, second?: number) => {
    const { catches, respawned } = play(throughTheArch(first, second), undefined, 9);
    return !respawned && near(catches[1], BEAM.y) && catches.some(overStreet);
  };
  expect(longest(times(0.35, 0.7).map((first) => through(first)), APART)).toBeGreaterThanOrEqual(0.25);
  expect(longest(times(0.5, 1.1).map((second) => through(undefined, second)), APART)).toBeGreaterThanOrEqual(0.25);
});

test("Pim who lets go and catches nothing more comes to rest on something firm, or starts again", () => {
  for (const legs of [intoTheWashrooms(0.35), intoTheWashrooms(1.1), throughTheArch(0.2), throughTheArch(0.9), throughTheArch(0.5, 0.2), throughTheArch(0.5, 1.4)]) {
    const last = legs.findLastIndex(({ hook }, i) => hook && !legs[i + 1]?.hook && i < legs.length - 2);
    const { path, respawned } = play([...legs.slice(0, last + 1), { look: [40, 0, -200], run: false, until: () => false }], undefined, 12);
    const end = path.at(-1)!;
    expect(respawned || (end.grounded && end.speed < 0.5)).toBe(true);
  }
});

test("Pim walks from the garden through the washrooms down to the lane", () => {
  // Down one lane and back along the other, with a step to the side on every landing.
  const { levels, front, back } = STAIR;
  const [inner, outer] = LANES;
  const [first, ...rest]: [number, number, number][] = [[outer, levels[0], back - 0.8], ...[outer, inner, outer, inner].flatMap((x, i): [number, number, number][] => {
    const end = i % 2 ? back - 0.8 : front + 0.8;
    return [[x, levels[i + 1], end], [i < 3 ? outer + inner - x : x, levels[i + 1], end]];
  })];
  const above = ([x, y, z]: [number, number, number]): [number, number, number] => [x, y + 1.6, z];
  const legs = rest.flatMap((spot, i): Leg[] => [
    { look: above(spot), until: (p) => Math.hypot(p.position.x - spot[0], p.position.z - spot[2]) < 0.9 },
    // They stop there, and look where to go next.
    { look: above(rest[i + 1] ?? [42, GROUND, -120]), run: false, until: (_, since) => since > 0.6 },
  ]);
  const { path, events } = play([...legs, { ...legs.at(-1)!, until: () => false }], first, 40, Math.PI);
  expect(events.some((e) => e.kind === "respawn")).toBe(false);
  expect(path.some(({ at, grounded }) => grounded && Math.abs(at.y - FLOOR) < 0.1)).toBe(true);
  expect(path.at(-1)!.at.y).toBeCloseTo(GROUND, 0);
});

test("nothing hangs over the lane between the piers, from the height of a cart up to the washroom floor", () => {
  for (let x = 39.4; x < 45; x += 0.8) for (let z = -139; z < -121; z += 2) expect(raycast(new Vector3(x, GROUND + 2.5, z), new Vector3(0, 1, 0), 31)).toBeGreaterThan(30);
});

test("someone on the lane sees the sky through the arch at the back", () => {
  const eye = new Vector3(42, GROUND + 1.6, -116);
  expect(raycast(eye, new Vector3(41.8, 6, -141).sub(eye).normalize(), 200)).toBeGreaterThan(199);
});

test("the sun falls through the garden onto the tiles, and shows from the door by the stair", () => {
  const { around, up } = WEATHERS.harvest.sun;
  const [a, h] = [around, up].map((degrees) => (degrees * Math.PI) / 180);
  const sun = new Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
  const door = new Vector3(44.6, FLOOR + 1.6, -116.4);
  let lit = 0;
  for (let x = 31.5; x < 46; x += 0.5) for (let z = -139; z < -121; z += 0.5) {
    const spot = new Vector3(x, FLOOR + 0.05, z);
    if (raycast(spot, new Vector3(0, -1, 0), 1) > 0.2 || raycast(spot, new Vector3(0, 1, 0), 20) < 20) continue;
    if (raycast(spot, sun, 60) < 60) continue;
    const way = spot.clone().sub(door), far = way.length();
    if (raycast(door, way.normalize(), far - 0.2) >= far - 0.2) lit++;
  }
  expect(lit * 0.25).toBeGreaterThan(10);
});

test("the sun comes out for those who land in the washrooms and stays while they jump, but not for those who swing through", () => {
  const after = (seconds: number, grounded: boolean, sky: ReturnType<typeof createSky>) => {
    const player = createPlayer(new Vector3(40, FLOOR, -125));
    player.grounded = grounded;
    player.sky = sky;
    stepSky(player, 0);
    stepSky(player, seconds);
    return sky.to;
  };
  expect(after(60, false, createSky())).toBe("storm");
  const landed = createSky();
  expect(after(60, true, landed)).toBe("harvest");
  expect(after(60, false, landed)).toBe("harvest");
});
