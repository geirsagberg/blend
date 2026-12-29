import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { replay } from "../replay";
import { type Input, type Player, STEP, createPlayer, step } from "./player";

// The fire escape on Market Street that was reported as impossible to climb.
const STREET = new Vector3(40.5, -23.98, -393.75);
const FACING = -Math.PI / 2;
const LANDING = new Vector3(43.35, -19.6, -393.35);

const input = (y = 0, jump = false, yaw = FACING, x = 0): Input => ({ move: { x, y }, yaw, pitch: 0, jump, hook: false });
function run(p: Player, seconds: number, of: Input, until?: () => boolean) {
  for (let i = 0; i < seconds / STEP && !until?.(); i++) step(p, of);
}
function walkUp(seconds = 0) {
  const p = createPlayer(STREET);
  run(p, 2, input(1), () => p.position.x > 42);
  run(p, STEP, input(1, true));
  run(p, seconds, input(1));
  return p;
}

test("Pim jumps at the fire escape from the street, climbs it and stands on its landing", () => {
  const p = walkUp();
  expect(p.climb).not.toBeNull();
  run(p, 5, input(1), () => !p.climb);
  expect(p.position.distanceTo(LANDING)).toBeLessThan(0.2);
  run(p, 0.5, input(0));
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(LANDING.y, 1);
});

test("Pim holds still on the ladder, climbs down and lands on the street", () => {
  const p = walkUp(0.8);
  const high = p.position.y;
  run(p, 1, input(0));
  expect(p.position.y).toBe(high);
  run(p, 3, input(-1), () => !p.climb);
  expect(p.climb).toBeNull();
  run(p, 1, input(0));
  expect(p.grounded).toBe(true);
  // The pavement is a little above the road.
  expect(p.position.y).toBeLessThan(STREET.y + 0.2);
});

test("Pim pushes off the ladder with a jump and is not caught again while still pushing", () => {
  const p = walkUp(0.6);
  run(p, STEP, input(1, true));
  expect(p.climb).toBeNull();
  expect(p.velocity.x).toBeLessThan(-4);
  run(p, 1.5, input(1), () => !!p.climb);
  expect(p.climb).toBeNull();
});

test("Pim can jump off in the middle of the step over the top", () => {
  const p = walkUp();
  run(p, 5, input(1), () => (p.climb?.over ?? -1) > 0.2);
  run(p, STEP, input(1, true));
  expect(p.climb).toBeNull();
  expect(p.velocity.y).toBeGreaterThan(5);
});

test.each([0, 0.2])("Pim can back down before crossing the landing after %f seconds of lifting", (delay) => {
  const p = walkUp();
  run(p, 5, input(1), () => (p.climb?.over ?? -1) >= delay);
  expect(p.climb?.over).toBeGreaterThanOrEqual(delay);
  const from = p.position.clone();
  for (let i = 0; i < 60; i++) {
    const before = p.position.clone();
    step(p, input(-1));
    expect(p.climb).not.toBeNull();
    expect(p.position.y).toBeLessThanOrEqual(before.y);
    expect(p.position.distanceTo(before)).toBeLessThan(0.1);
    expect(p.position.x).toBeCloseTo(from.x, 8);
  }
  expect(p.climb?.over).toBe(-1);
  expect(p.position.y).toBeLessThan(from.y - 0.5);
  run(p, 5, input(1), () => !p.climb);
  expect(p.position.distanceTo(LANDING)).toBeLessThan(0.2);
});

test("A replay from the moment Pim leaves the ladder keeps Pim from grabbing it again", () => {
  const p = walkUp(0.6);
  run(p, STEP, input(1, true));
  const recording = { start: p, inputs: [[10, 0, 1, FACING, 0, false, false]] } satisfies Parameters<typeof replay>[0];
  const copy = replay(recording, (p) => expect(p.climb).toBeNull());
  const withoutRelease = replay({ ...recording, start: { ...p, leftLadder: null }, inputs: [[1, 0, 1, FACING, 0, false, false]] });
  expect(withoutRelease.climb).not.toBeNull();
  run(p, 10 * STEP, input(1));
  expect(copy).toEqual(p);
});

test("Pim lets go of the ladder by jumping while pulling back", () => {
  const p = walkUp(0.6);
  run(p, STEP, input(-1, true));
  expect(p.climb).toBeNull();
  expect(Math.abs(p.velocity.x)).toBeLessThan(1.5);
  run(p, 1.5, input(0));
  expect(p.grounded).toBe(true);
});

test("Pim is not caught while running or jumping past the ladder, or while walking under it", () => {
  for (const jump of [false, true]) {
    const p = createPlayer(new Vector3(42.65, STREET.y + 0.15, -400));
    for (let i = 0; i < 1.2 / STEP; i++) {
      step(p, input(1, jump && p.position.z > -394.6, Math.PI));
      expect(p.climb).toBeNull();
    }
    expect(p.position.z).toBeGreaterThan(-393.75);
  }
  const p = createPlayer(STREET);
  run(p, 1, input(1), () => !!p.climb);
  expect(p.climb).toBeNull();
});

