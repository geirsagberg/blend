import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Player, createPlayer, step } from "../../movement/player";
import { floats, onFloat } from "../../world/floats";
import { combs, fanLamps, lamps } from "./floats";
import type { Tour } from "./index";

function play(tour: Tour, each: (p: Player) => void = () => {}) {
  const p = createPlayer(new Vector3(...tour.start));
  const bot = tour.createBot();
  const caught: number[] = [];
  while (p.time < tour.length) {
    step(p, bot(p));
    for (const event of p.events) {
      expect(event.kind).not.toBe("respawn");
      if (event.kind === "hook" && p.rope?.float) caught.push(p.rope.float.index);
    }
    each(p);
  }
  return { p, caught };
}

test("Pim swings from the orchards to the harbor on three combs and four lids", () => {
  expect(play(combs).caught).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

test("Pim swings along the channel from lamp to lamp", () => {
  expect(play(lamps).caught).toEqual([9, 10, 11, 12]);
});

test("Pim swings from the ship to the deck in front of the fan on three lamps", () => {
  const { p, caught } = play(fanLamps);
  expect(caught).toEqual([14, 15, 16]);
  expect(p.surface).toBe("steel");
  expect(Math.hypot(p.position.x + 118, p.position.z + 560)).toBeLessThan(8);
});

test("Whatever floats gives when Pim hangs from it, keeps hold of the line, and comes back to rest", () => {
  const lowest = floats.map(() => 0);
  const spot = new Vector3();
  const { p } = play(combs, (p) => {
    const hung = p.rope?.float;
    if (!hung) return;
    lowest[hung.index] = Math.min(lowest[hung.index], p.buoys[hung.index].shift.y);
    // It never jumps, also when Pom catches something that is still swinging back.
    expect(hung.drift.length()).toBeLessThan(20);
    // The end of the line stays on the spot that Pom holds. It is moved once in a step, before the time is.
    expect(Math.min(...[p.time, p.time - 1 / 120].map((time) => onFloat(hung.index, p.buoys[hung.index], time, hung.grip, spot).distanceTo(p.rope!.point)))).toBeLessThan(0.01);
  });
  for (const i of [0, 1, 2, 3, 4, 5, 6]) expect(lowest[i]).toBeLessThan(-0.3);
  const still = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
  const until = p.time + 8;
  while (p.time < until) step(p, still);
  for (const { shift, lean } of p.buoys) expect(shift.length() + lean.length()).toBeLessThan(0.01);
});

test("The same run ends in the same place every time", () => {
  expect(play(lamps).p.position.toArray()).toEqual(play(lamps).p.position.toArray());
});
