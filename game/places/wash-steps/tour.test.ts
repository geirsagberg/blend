import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Event, STEP, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { GROUND } from "../../world/level";
import { WEATHERS } from "../../look/weather";
import { createSky, stepSky } from "../../movement/forecast";
import { AROUND, aroundWashSteps, intoTheWashrooms, throughTheArch, walk, washSteps } from "./tour";
import { BAY, BEAM, FLOOR, GATE, HOIST, LANES, STAIR, WALK, WASHROOM, WINDOWS, washSteps as place } from "./wash-steps";

/** `jolt` is how hard this step hit Pim: the speed it took, or the change in their velocity over the ground if that is more, since a fall hides a hit from the side.
 * On the feet only the ground counts, since a landing takes the fall. The tug of a line that goes taut does not count. */
type Moment = { time: number; at: Vector3; speed: number; grounded: boolean; jolt: number };
function play(legs: Leg[], start = washSteps.start, seconds = washSteps.length, yaw = -0.1) {
  const p = createPlayer(new Vector3(...start));
  const bot = follow(legs, yaw, 0);
  const events: (Event & { time: number; at: Vector3 })[] = [];
  const path: Moment[] = [];
  while (p.time < seconds) {
    const before = p.velocity.clone();
    step(p, bot(p));
    const aside = Math.hypot(p.velocity.x - before.x, p.velocity.z - before.z);
    const jolt = p.grounded ? aside : Math.max(aside, before.length() - p.velocity.length());
    events.push(...p.events.map((e) => ({ ...e, time: p.time, at: p.position.clone() })));
    path.push({ time: p.time, at: p.position.clone(), speed: p.velocity.length(), grounded: p.grounded, jolt: p.events.some((e) => e.kind === "taut") ? 0 : jolt });
  }
  const catches = events.flatMap((e) => (e.kind === "hook" ? [e.point] : []));
  return { events, path, catches, respawned: events.some((e) => e.kind === "respawn") };
}
/** Whether Pim keeps their momentum from the first swing until they are out at the back. Even a brush against a pier or a railing takes more than this in one step. */
const clean = ({ events, path }: ReturnType<typeof play>) => {
  const from = events.find((e) => e.kind === "taut")!.time, out = path.find(({ at }) => at.z < -141);
  return !!out && path.every(({ time, jolt }) => time < from || time > out.time || jolt < 1.5);
};
/** How many seconds the longest unbroken stretch of good releases lasts, tried at every step. */
const longest = (from: number, to: number, good: (release: number) => boolean) => {
  let best = 0, now = 0;
  for (let i = Math.round(from / STEP); i <= to / STEP; i++) best = Math.max(best, (now = good(i * STEP) ? now + 1 : 0));
  return best * STEP;
};
const near = (point: Vector3 | undefined, y: number) => !!point && Math.abs(point.y - y) < 0.1;
/** On the rail along the arch that faces the city. */
const onWalk = (point: Vector3 | undefined) => !!point && Math.abs(point.x - WALK.x) < 0.5 && point.y > WALK.spring && point.y < WALK.under;
const overStreet = (point: Vector3) => near(point, 13) && point.z < -180;

/** Up from the hoist, down through the opening in the garden onto the tiles of the hall, and out over the street. */
const downTheOpening = (run: ReturnType<typeof play>) => {
  const { catches, path, respawned } = run;
  const first = path.find(({ time, at, grounded }) => time > 4 && grounded && at.x > 30);
  return !respawned && clean(run) && near(catches[0], HOIST.y) && !!first && Math.abs(first.at.y - FLOOR) < 0.1 && first.at.z > WASHROOM.back && catches.some(overStreet);
};
/** From the covered walk and the beam under the floor out through the middle arch, at the speed of the swing. */
const underTheFloor = (run: ReturnType<typeof play>) => {
  const { catches, path, respawned } = run;
  const out = path.find(({ at }) => at.z < -141);
  return !respawned && clean(run) && onWalk(catches[0]) && near(catches[1], BEAM.y) && catches.slice(2).some(overStreet) && !!out && out.at.x > 38.2 && out.at.x < 45.4 && out.at.y < 12 && out.speed > 20;
};

test("Pim swings up from the hoist, drops through the garden into the hall without touching anything, and runs out through the washroom to the beam over the street", () => {
  expect(downTheOpening(play(intoTheWashrooms(), undefined, washSteps.length))).toBe(true);
});

test("Pim falls further, swings from the arch of the covered walk and the beam under the floor, and goes out through the middle arch without losing speed", () => {
  expect(underTheFloor(play(throughTheArch()))).toBe(true);
});

test("both ways pass under the main over the street, not through it", () => {
  for (const legs of [intoTheWashrooms(), throughTheArch()]) {
    const under = play(legs).path.filter(({ at }) => Math.abs(at.z + 187.6) < 1.5);
    expect(under.length).toBeGreaterThan(0);
    expect(Math.max(...under.map(({ at }) => at.y))).toBeLessThan(8);
  }
});

test("letting go of the hoist within a fifth of a second lands Pim cleanly in the hall", () => {
  expect(longest(0.9, 1.25, (release) => downTheOpening(play(intoTheWashrooms(release))))).toBeGreaterThanOrEqual(26 * STEP);
}, 20_000);

test("letting go of the covered walk within a fifth of a second, and of the beam after it within two fifths, takes Pim cleanly through the arch", () => {
  expect(longest(0.4, 0.7, (first) => underTheFloor(play(throughTheArch(first))))).toBeGreaterThanOrEqual(24 * STEP);
  expect(longest(0.8, 1.2, (second) => underTheFloor(play(throughTheArch(undefined, second))))).toBeGreaterThanOrEqual(0.4);
}, 20_000);

test("Pim who lets go and catches nothing more comes to rest on something firm, or starts again", () => {
  for (const legs of [intoTheWashrooms(0.35), intoTheWashrooms(1.1), throughTheArch(0.2), throughTheArch(0.9), throughTheArch(0.5, 0.2), throughTheArch(0.5, 1.4)]) {
    const last = legs.findLastIndex(({ hook }, i) => hook && !legs[i + 1]?.hook && i < legs.length - 2);
    const { path, respawned } = play([...legs.slice(0, last + 1), { look: [40, 0, -200], run: false, until: () => false }], undefined, 12);
    const end = path.at(-1)!;
    expect(respawned || (end.grounded && end.speed < 0.5)).toBe(true);
  }
});

test("Pim walks along the landing, into the washroom, and up both flights to the garden", () => {
  const { path, respawned } = play(walk(Object.values(AROUND).slice(1)), aroundWashSteps.start, aroundWashSteps.length, 1.2);
  expect(respawned).toBe(false);
  // They pass every spot in turn.
  let from = 0;
  for (const [name, [x, y, z]] of Object.entries(AROUND)) {
    const next = path.slice(from).findIndex(({ at, grounded }) => grounded && Math.hypot(at.x - x, at.z - z) < 1 && Math.abs(at.y - y) < 0.5);
    expect([name, next >= 0]).toEqual([name, true]);
    from += next;
  }
});

test("Pim walks from the washing floor down to the lane", () => {
  // Down one lane and back along the other, with a step to the side on every landing.
  const { levels, front, back } = STAIR;
  const [inner, outer] = LANES;
  const spots = [inner, outer, inner].flatMap((x, i): [number, number, number][] => {
    const end = i % 2 ? front + 0.8 : back - 0.8;
    return [[x, levels[i + 1], end], [i < 2 ? outer + inner - x : x, levels[i + 1], end]];
  });
  const { path, respawned } = play(walk(spots), [inner, levels[0], front + 0.8], 32, 0);
  expect(respawned).toBe(false);
  expect(path.at(-1)!.at.y).toBeCloseTo(GROUND, 0);
});

test("Pim sees out of the washing area through every window, and through the open bay into the washroom", () => {
  for (const { along, at, middle, wide, sill, spring } of WINDOWS) {
    // The glass is solid, and nothing else stands in the opening on either side of it.
    for (const s of [-1, 1]) {
      const from = along === "x" ? new Vector3(middle, (sill + spring) / 2, at + s) : new Vector3(at + s, (sill + spring) / 2, middle);
      expect(raycast(from, along === "x" ? new Vector3(0, 0, -s) : new Vector3(-s, 0, 0), 0.5)).toBeGreaterThan(0.5);
    }
    expect(wide).toBeGreaterThan(1);
  }
  const eye = new Vector3(BAY.x, FLOOR + 1.6, WASHROOM.front + 3);
  expect(raycast(eye, new Vector3(GATE.x, FLOOR + 1.6, WASHROOM.back - 2).sub(eye).normalize(), 11)).toBeGreaterThan(11);
});

test("nothing hangs over the lane between the piers, from the height of a cart up to the washroom floor", () => {
  for (let x = 39.4; x < 45; x += 0.8) for (let z = -139; z < -121; z += 2) expect(raycast(new Vector3(x, GROUND + 2.5, z), new Vector3(0, 1, 0), 31)).toBeGreaterThan(30);
});

test("someone on the lane sees the sky through the arch at the back", () => {
  const eye = new Vector3(42, GROUND + 1.6, -116);
  expect(raycast(eye, new Vector3(41.8, 6, -141).sub(eye).normalize(), 200)).toBeGreaterThan(199);
});

test("the sun falls through the garden onto the tiles, and shows from the porch", () => {
  const { around, up } = WEATHERS.harvest.sun;
  const [a, h] = [around, up].map((degrees) => (degrees * Math.PI) / 180);
  const sun = new Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
  const [x, y, z] = place.views.walk.stand, eye = new Vector3(x, y + 1.6, z);
  let lit = 0;
  // The hall has walls all around, so the sun on its floor comes in through the opening in the garden.
  for (let x = 32.5; x < 41.5; x += 0.25) for (let z = -133; z < -127; z += 0.25) {
    const spot = new Vector3(x, FLOOR + 0.05, z);
    if (raycast(spot, new Vector3(0, -1, 0), 1) > 0.2) continue;
    if (raycast(spot, sun, 60) < 60) continue;
    const way = spot.clone().sub(eye), far = way.length();
    if (raycast(eye, way.normalize(), far - 0.2) >= far - 0.2) lit++;
  }
  expect(lit * 0.0625).toBeGreaterThan(5);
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
