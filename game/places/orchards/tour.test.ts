import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { crosses } from "../../movement/crosses";
import { createPlayer, EYE, STEP, step } from "../../movement/player";
import { ladders } from "../../world/ladders";
import { feeder, sheave, trolley, winchWheel } from "./orchards";
import { crateSwing, orchards, orchardsPier } from "./tour";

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

/** Where the crate's trolley is at a moment. */
const trolleyAt = (time: number) => {
  const at = new Vector3();
  trolley.course(time, at, new Quaternion());
  return at;
};

test("Pim hooks the crate on the cable way and swings from the orchard deck to the landing", () => {
  const pim = createPlayer(new Vector3(...crateSwing.start));
  const play = crateSwing.createBot();
  const events = new Set<string>();
  let [swung, off, stretch] = [0, 0, 0];
  for (let i = 0; i < crateSwing.length / STEP; i++) {
    step(pim, play(pim));
    for (const event of pim.events) events.add(event.kind);
    if (!pim.rope) continue;
    expect(pim.rope.mover).toBeTruthy();
    // The end of the line goes where the trolley goes.
    off = Math.max(off, Math.abs(pim.rope.point.distanceTo(trolleyAt(pim.time)) - trolley.grips[0].length()));
    if (!pim.rope.taut) continue;
    swung += pim.velocity.length() * STEP;
    stretch = Math.max(stretch, pim.position.clone().setY(pim.position.y + EYE).distanceTo(pim.rope.point) - pim.rope.length);
  }
  expect(events.has("taut")).toBe(true);
  expect(events.has("respawn")).toBe(false);
  expect(off).toBeLessThan(.01);
  expect(stretch).toBeLessThan(.05);
  expect(swung).toBeGreaterThan(8);
  expect(pim.grounded).toBe(true);
  expect(pim.position.y).toBeCloseTo(42, 1);
  expect(pim.position.x).toBeGreaterThan(-51.4);
});

test("Pim who stays on the line under the crate is not thrown when it takes them to the edge of a deck", () => {
  for (const time of [3, 15]) {
    const pim = createPlayer(trolleyAt(time).add(new Vector3(-3, -7, 0)));
    pim.time = time;
    pim.grounded = false;
    pim.sinceGround = 9;
    for (let i = 0; i < 14 / STEP; i++) {
      step(pim, { yaw: -Math.PI / 2, pitch: .6, move: { x: 0, y: 0 }, jump: false, hook: true });
      // On the way the line bends around the landing, and Pim swings below it.
      expect(pim.velocity.length()).toBeLessThan(25);
    }
    expect(pim.rope?.mover).toBeTruthy();
  }
});

test("the crate never pulls Pim through the railing of the landing", () => {
  const pim = createPlayer(new Vector3(...crateSwing.start));
  const play = crateSwing.createBot();
  const last = new Vector3();
  let [caught, leaned] = [false, false];
  for (let i = 0; i < 14 / STEP; i++) {
    const input = play(pim);
    caught ||= !!pim.rope;
    last.copy(pim.position);
    step(pim, { ...input, yaw: input.yaw + .04, ...(caught && { move: { x: 0, y: 0 }, hook: true }) });
    // The railing at the north end of the landing holds Pim while the crate goes on.
    leaned ||= !!pim.rope && Math.abs(pim.position.z + 7.18) < .01;
    expect(crosses(last, pim.position)).toBe(-1);
  }
  expect(leaned).toBe(true);
});

test("the crate turns back before its trolley meets the wheels at either end", () => {
  for (let time = 0; time < 23; time += .1) {
    const at = trolleyAt(time);
    for (const side of [-.5, .5]) for (const wheel of [sheave(side), winchWheel(side)]) expect(Math.hypot(at.x + side * .21 - wheel.x, at.z + side * .98 - wheel.z)).toBeGreaterThan(.65 + .57);
    expect(at.distanceTo(feeder(.5))).toBeLessThan(11);
  }
});
