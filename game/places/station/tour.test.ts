import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Event, createPlayer, step } from "../../movement/player";
import { STOP, branch } from "../../world/level";
import { at } from "./station";
import { station } from "./tour";

const still = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };

test("The rails run straight through the station, at the height of its platform", () => {
  const spot = new Vector3();
  for (const n of [-36, -20, 0, 18]) {
    let near = Infinity;
    for (let d = STOP - 60; d < STOP + 40; d += 0.25) near = Math.min(near, branch.at(d, spot).distanceTo(at(0, 0, n)));
    expect(near).toBeLessThan(0.5);
  }
});

test("Pim can stand on the platforms, the kiosk, the footbridge, the hall and the gardens", () => {
  for (const [x, y, n] of [[-6, 0.95, -30], [-8, 0.95, 15], [9, 0.95, 12], [-10, 5.17, 4], [3, 5.95, 12.8], [-2, 13.55, -20], [-18, 19.4, 50], [3, 18.95, 46.5], [16, 20.2, 48]]) {
    const p = createPlayer(at(x, y + 0.8, n));
    p.grounded = false;
    while (p.time < 1.2) step(p, still);
    expect(p.grounded).toBe(true);
    expect(Math.abs(p.position.y - at(x, y, n).y)).toBeLessThan(0.25);
  }
});

test("Pim runs over the footbridge onto the roof of a train and leaves the station on it", () => {
  const p = createPlayer(new Vector3(...station.start));
  const bot = station.createBot();
  const events: Event[] = [];
  while (p.time < station.length) {
    step(p, bot(p));
    events.push(...p.events);
  }
  expect(events.some((e) => e.kind === "respawn")).toBe(false);
  expect(p.position.distanceTo(at(0, 0, 0))).toBeGreaterThan(100);
  expect(p.grounded).toBe(true);
});

test("Pom catches the outer hoop and Pim swings up onto the glass", () => {
  const p = createPlayer(new Vector3(138, 32.7, -349));
  const events: Event[] = [];
  while (p.time < 3.8) {
    step(p, { move: { x: 0, y: 1 }, yaw: p.time < 1.64 ? -1.54 : -1.69, pitch: 0.3, jump: p.time > 1.61 && p.time < 3.15, hook: p.time >= 1.49 && p.time < 3.15 });
    events.push(...p.events);
  }
  const rim = events.find(e => e.kind === "hook")!.point;
  expect(rim.distanceTo(at(-12.6, 19.4 + 12.4 * 0.95, 47))).toBeCloseTo(11 * 0.95);
  expect(events.map(e => e.kind)).toContain("taut");
  expect(events.find(e => e.kind === "land")?.surface).toBe("glass");
  expect(p.grounded).toBe(true);
});
