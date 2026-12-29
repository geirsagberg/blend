import { expect, test } from "bun:test";
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { OBB } from "three/addons/math/OBB.js";
import { overlap } from "../../movement/overlap";
import { FEEL, STEP, createPlayer, step, type Player } from "../../movement/player";
import { GROUND } from "../../world/level";
import { HILL, near, pushesAside, solids } from "../../world/solids";
import { DECK } from "./kit";
import { CAGE, LIFTS, WEIGHT } from "./lifts";

const input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0.17, jump: false, hook: false };

function walkTo(p: Player, x: number) {
  const direction = Math.sign(x - p.position.x);
  for (let i = 0; i < 3 / STEP; i++) {
    // Let Pim brake just before the center of the cage or the landing.
    const moving = (x - p.position.x) * direction > 0.24;
    step(p, { ...input, move: { x: moving ? 0.4 * direction : 0, y: 0 } });
  }
  expect(Math.abs(p.position.x - x)).toBeLessThan(0.2);
  expect(p.grounded).toBe(true);
}

function ride(p: Player, floor: number) {
  const car = p.car, x = p.position.x, z = p.position.z;
  expect(car).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 26 / STEP; i++) {
    step(p, input);
    expect(p.grounded).toBe(true);
    expect(p.car).toBe(car);
  }
  expect(p.position.x).toBeCloseTo(x, 4);
  expect(p.position.z).toBeCloseTo(z, 4);
  expect(p.position.y).toBeCloseTo(floor, 4);
  expect(p.yaw).toBe(input.yaw);
  expect(p.pitch).toBe(input.pitch);
}

test("Pim walks into a cage in the lift yard, rides up and steps onto the Lift Court", () => {
  const p = createPlayer(new Vector3(-33, GROUND + 0.14, LIFTS[1].z));
  walkTo(p, CAGE.x);
  expect(p.position.y).toBeCloseTo(CAGE.yard, 4);
  ride(p, CAGE.court);
  walkTo(p, -26.5);
  expect(p.position.y).toBeCloseTo(DECK, 4);
  expect(p.car).toBe(-1);
});

test("Pim walks into a cage from the Lift Court, rides down and steps into the lift yard", () => {
  const p = createPlayer(new Vector3(-26.5, DECK, LIFTS[0].z));
  walkTo(p, CAGE.x);
  expect(p.position.y).toBeCloseTo(CAGE.court, 4);
  ride(p, CAGE.yard);
  walkTo(p, -33);
  expect(p.position.y).toBeCloseTo(GROUND + 0.14, 4);
  expect(p.car).toBe(-1);
});

function waitUnder(x: number, z: number, pad: number, start = new Vector3(x, pad, z)) {
  const p = createPlayer(start);
  while (p.time < 1) step(p, input);
  const settled = p.position.clone();
  const index = pushesAside.find((i) => solids[i].center.x === x && solids[i].center.z === z)!;
  const probe = new Vector3(), normal = new Vector3();
  while (p.time < 29) {
    const lastX = p.position.x, lastZ = p.position.z;
    step(p, input);
    expect(p.position.y).toBeGreaterThanOrEqual(pad - 0.001);
    expect(p.car).toBe(-1);
    expect(Math.hypot(p.position.x - lastX, p.position.z - lastZ)).toBeLessThan(0.07);
    for (const height of [0.34, 0.92, 1.5]) {
      probe.copy(p.position).y += height;
      expect(overlap(solids[index], probe, 0.34, normal)).toBeLessThan(0.001);
    }
  }
  expect(Math.hypot(p.position.x - settled.x, p.position.z - settled.z)).toBeGreaterThan(0.15);
}

test("A descending cage pushes Pim aside without passing through them or pressing them below the pad", () => {
  waitUnder(CAGE.x, LIFTS[0].z, GROUND + 0.3);
});

test("A descending counterweight pushes Pim aside without passing through them or pressing them into the yard", () => {
  const z = LIFTS[1].z + WEIGHT.dz, pad = GROUND + 0.14;
  waitUnder(WEIGHT.x, z, pad);
  waitUnder(WEIGHT.x, z, pad, new Vector3(WEIGHT.x - 0.375 * WEIGHT.wide, pad, z + WEIGHT.deep / 2));
});

test("The counterweights clear the fixed steel and masonry along their entire travel", () => {
  const low = new Vector3(), high = new Vector3(), turn = new Quaternion();
  for (const { counterweight } of LIFTS) {
    counterweight.course(0, low, turn);
    counterweight.course(28, high, turn);
    const stroke = Math.abs(high.y - low.y);
    const center = low.clone().lerp(high, 0.5).add(new Vector3(0, WEIGHT.high / 2, 0));
    const swept = new OBB(center, new Vector3(WEIGHT.wide / 2, (stroke + WEIGHT.high) / 2, WEIGHT.deep / 2));
    const fixed = near(center.x, center.z, center.x, center.z, 0.6).filter((index) => index < HILL);
    const crossed = fixed.filter((index) => {
      const { center, half, turn } = solids[index];
      const rotation = new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turn));
      return swept.intersectsOBB(new OBB(center, half, rotation));
    });
    expect(crossed.map((index) => solids[index].center.toArray())).toEqual([]);
  }
});

test("Pim steps off the open court landing and rides a descending cage roof", () => {
  const { z, cage } = LIFTS[0];
  const p = createPlayer(new Vector3(-26.5, DECK, z));
  p.time = 10;
  while (p.time < 12 && p.car < 0) step(p, { ...input, move: { x: p.position.x > -30.2 ? -0.45 : 0, y: 0 } });
  const position = new Vector3(), turn = new Quaternion();
  cage.course(p.time, position, turn);
  expect(p.grounded).toBe(true);
  expect(p.car).toBeGreaterThanOrEqual(0);
  expect(p.position.y).toBeCloseTo(position.y + CAGE.high, 4);
});

test("Pim keeps the cage's upward speed when jumping out mid-ride", () => {
  const p = createPlayer(new Vector3(CAGE.x, CAGE.yard, LIFTS[1].z));
  while (p.time < 18.5) step(p, input);
  expect(p.ground.y).toBeGreaterThan(4);
  const west = { ...input, move: { x: -0.6, y: 0 } };
  while (p.time < 19.5 && p.position.x > CAGE.x - 0.8) step(p, west);
  expect(p.position.x).toBeLessThanOrEqual(CAGE.x - 0.8);
  const speed = p.ground.y;
  step(p, { ...west, jump: true });
  expect(p.grounded).toBe(false);
  expect(p.car).toBe(-1);
  expect(p.velocity.y).toBeCloseTo(FEEL.jump + speed, 2);
  for (let i = 0; i < 0.35 / STEP; i++) step(p, west);
  expect(p.position.x).toBeLessThan(CAGE.x - CAGE.wide / 2 - 0.34);
});

test("Pom catches a lift headframe from the Lift Court", () => {
  const z = LIFTS[1].z;
  const p = createPlayer(new Vector3(-22, DECK, z));
  step(p, { ...input, yaw: Math.PI / 2, pitch: 1.14, hook: true });
  expect(p.rope?.point.distanceTo(new Vector3(-27.6, 53.9, z)) ?? Infinity).toBeLessThan(1);
});
