import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { type Event, EYE, type Input, type Player, STEP, createPlayer, step } from "../../movement/player";
import { overlap } from "../../movement/overlap";
import { floats } from "../../world/floats";
import { FIRST_CAR, HILL } from "../../world/solids";
import { city } from "../../world/city";
import { BAG, DECK, RAIL, ROUND, course, ship } from "./ship";

const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
const [at, turn] = [new Vector3(), new Quaternion()];
const where = (time: number) => (course(time, at, turn), at.clone());
const speedAt = (time: number) => where(time + STEP).sub(where(time)).divideScalar(STEP);
/** Pim in the air `under` the middle of the rail at a moment, where the ship flies through the gap. */
function below(time: number, under: Vector3, velocity = new Vector3()) {
  const p = createPlayer();
  p.time = time;
  p.position.copy(where(time)).add(under).y -= EYE;
  p.velocity.copy(velocity);
  p.grounded = false;
  p.sinceGround = 9;
  return p;
}
function play(p: Player, seconds: number, input: Input, each = (_: Player) => {}) {
  const events: Event[] = [];
  for (let i = 0; i < seconds / STEP; i++) {
    step(p, input);
    events.push(...p.events);
    each(p);
  }
  return events;
}
const eyes = (p: Player) => p.position.clone().setY(p.position.y + EYE);

test("Pom catches the rail of the ship and the end of the line travels with it", () => {
  const p = below(3, new Vector3(0, -8, 6));
  play(p, 0.3, { ...still, hook: true });
  expect(p.rope?.mover).toBeTruthy();
  const from = p.rope!.point.clone();
  play(p, 2, { ...still, hook: true });
  expect(p.rope!.point.x - from.x).toBeCloseTo(where(p.time).x - where(p.time - 2).x, 1);
  expect(p.rope!.point.y - where(p.time).y).toBeCloseTo(0, 1);
});

test("Pim hangs under the ship and is carried along at its speed", () => {
  const p = below(1, new Vector3(0, -9, 0.5), speedAt(1));
  play(p, 6, { ...still, hook: true });
  const off = eyes(p).sub(p.rope!.point);
  expect(Math.hypot(off.x, off.z)).toBeLessThan(1);
  expect(p.velocity.x).toBeCloseTo(speedAt(p.time).x, 0);
});

test("a swing under the ship keeps its height, as under a beam", () => {
  const p = below(1, new Vector3(0, -5, 8), speedAt(1));
  let [south, north] = [0, 0];
  play(p, 4, { ...still, hook: true }, () => {
    if (!p.rope?.taut) return;
    const off = eyes(p).z - p.rope.point.z;
    [south, north] = [Math.max(south, off), Math.min(north, off)];
  });
  expect(p.rope?.mover).toBeTruthy();
  expect(-north).toBeGreaterThan(5);
});

test("whoever lets go keeps the speed of the ship", () => {
  const p = below(1, new Vector3(0, -9, 1), speedAt(1));
  play(p, 4, { ...still, hook: true });
  const { x } = p.velocity;
  expect(x).toBeGreaterThan(1.8);
  expect(play(p, 0.5, still).some(({ kind }) => kind === "release")).toBe(true);
  expect(p.rope).toBeNull();
  expect(p.velocity.x).toBeCloseTo(x, 1);
});

test("Pom leaves the ship alone while it is out of reach", () => {
  const p = below(3, new Vector3(0, -12, ship.reach + 4));
  play(p, STEP, { ...still, hook: true });
  expect(p.target?.mover).toBeUndefined();
  expect(p.rope?.mover ?? null).toBeNull();
});

test("Pim who stays on the line is carried all the way around, clear of everything", () => {
  const p = below(1, new Vector3(0, -9, 1), speedAt(1));
  const touched = new Set<string>();
  const events = play(p, ROUND, { ...still, hook: true }, () => {
    const off = eyes(p).distanceTo(p.rope?.point ?? p.position);
    if (p.rope && p.rope.taut) expect(off).toBeLessThan(ship.line + 0.6);
    if (p.grounded || p.wall.lengthSq()) touched.add(p.surface);
  });
  expect(events.some(({ kind }) => kind === "release" || kind === "respawn")).toBe(false);
  expect([...touched]).toEqual([]);
  expect(eyes(p).distanceTo(where(p.time))).toBeLessThan(ship.line + RAIL.half + 1);
});

test("Pom lets go when something solid holds Pim back", () => {
  const p = below(1, new Vector3(0, -9, 1), speedAt(1));
  play(p, 1, { ...still, hook: true });
  // Held back means that the ship is further away than the line is long.
  p.position.x -= 6;
  expect(play(p, STEP, { ...still, hook: true }).some(({ kind }) => kind === "release")).toBe(true);
});

test("the ship can be ridden, and Pim stands still on its deck", () => {
  const p = below(1, new Vector3(2, DECK.y + EYE + 0.05, 0), speedAt(1));
  play(p, 1, still);
  expect(p.grounded).toBe(true);
  expect(p.car).toBeGreaterThan(HILL);
  expect(p.car).toBeLessThan(FIRST_CAR);
  const spot = p.position.clone().sub(where(p.time)).applyQuaternion(turn.clone().invert());
  play(p, 20, still);
  expect(p.position.clone().sub(where(p.time)).applyQuaternion(turn.clone().invert()).distanceTo(spot)).toBeLessThan(0.1);
});

test("the ship passes everything that stands, and the fog comb with its tether, with room to spare", () => {
  const first = floats.findIndex(({ kind }) => kind === "comb");
  const { at: comb, foot, turn: facing } = floats[first];
  const tied = new Vector3(5.6, 0.1, 0).applyAxisAngle(new Vector3(0, 1, 0), facing).add(comb);
  const spot = new Vector3(), normal = new Vector3();
  const tall = city.solid.filter(({ center, half }) => center.y + half.length() > RAIL.y - 3 && Math.abs(center.x + 100) < 60 && Math.abs(center.z + 55) < 60);
  for (let time = 0; time < ROUND; time += 0.5) {
    where(time);
    const on = (x: number, y: number, z: number) => spot.set(x, y, z).applyQuaternion(turn).add(at);
    for (let x = -1; x <= 1; x += 0.25) for (const [y, reach, long] of [[BAG.y, BAG.radius * Math.sqrt(1 - x * x * 0.98) + 1, BAG.long / 2], [DECK.y, 3.5, DECK.long / 2]] as const) {
      on(x * long, y, 0);
      for (const box of tall) expect(overlap(box, spot, reach, normal)).toBe(0);
      for (let t = 0; t <= 1; t += 0.05) expect(foot.clone().lerp(tied, t).distanceTo(spot)).toBeGreaterThan(reach + 0.5);
    }
  }
});

test("the ship gives the same course every round, without a jump", () => {
  expect(where(ROUND + 5).setY(0).distanceTo(where(5).setY(0))).toBeLessThan(1e-6);
  for (let time = 0; time < ROUND; time += 0.1) expect(speedAt(time).length()).toBeLessThan(5);
});
