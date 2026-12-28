import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { FEEL, STEP, createPlayer, step } from "../../movement/player";

// The rear flue on the west roof with the washing line.
const chimney = new Vector3(-29.86, 18, -300.85);
const forward = { move: { x: 0, y: 1 }, yaw: 0, pitch: 0, jump: false, hook: false };

test("Pim never passes through a chimney", () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const direction = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // At 360 m/s one step would skip the whole chimney.
    for (const speed of [0, FEEL.runSpeed, FEEL.lineFast, 360]) {
      const p = createPlayer(chimney.clone().addScaledVector(direction, -1.8));
      p.velocity.copy(direction).multiplyScalar(speed);
      for (let i = 0; i < 0.6 / STEP; i++) {
        step(p, { ...forward, yaw });
        expect(chimney.clone().sub(p.position).dot(direction)).toBeGreaterThan(0.78);
      }
      expect(p.velocity.length()).toBeLessThan(0.01);
      expect(p.position.distanceTo(chimney)).toBeLessThan(0.87);
    }
  }
});

test("Space carries Pim over a chimney at running speed", () => {
  const p = createPlayer(chimney.clone().add(new Vector3(0, 0, 1.8)));
  p.velocity.z = -FEEL.runSpeed;
  step(p, { ...forward, jump: true });
  expect(p.vault?.over).toBe(true);
  for (let i = 0; i < 0.5 / STEP && p.vault; i++) {
    step(p, forward);
    if (Math.abs(p.position.z - chimney.z) <= 0.52) expect(p.position.y).toBeGreaterThan(chimney.y + 1.16);
  }
  expect(p.vault).toBeNull();
  expect(p.position.z).toBeLessThan(chimney.z - 0.86);
  expect(-p.velocity.z).toBeGreaterThan(FEEL.runSpeed * 0.95);
  for (let i = 0; i < 1 / STEP; i++) step(p, forward);
  expect(p.grounded).toBe(true);
  expect(p.position.z).toBeLessThan(-311);
});

test("Pim can run along both board paths past the water tanks", () => {
  for (const [x, y, z, width, side] of [[-17, 18, -303, 23, 1], [-17, -2.5, -352, 24, 1], [33, 18, -248.45, 23, -1], [34.7, -2.5, -201.6, 24, -1]]) {
    const hatch = new Vector3(x - side * 4.7, y, z - side * 0.27 * width);
    // Across to the middle of the house, and back along the long boards from the hatch.
    for (const yaw of [side * Math.PI / 2, side > 0 ? Math.PI : 0]) {
      const p = createPlayer(hatch);
      for (let i = 0; i < 0.75 / STEP; i++) step(p, { ...forward, yaw });
      expect(p.position.distanceTo(hatch)).toBeGreaterThan(4.8);
      expect(p.grounded).toBe(true);
    }
  }
});

test("Pim can run around the tall chimney on the dark brick house", () => {
  const into = createPlayer(new Vector3(-24.49, 19, -244));
  const beside = createPlayer(new Vector3(-25.65, 19, -244));
  for (let i = 0; i < 0.9 / STEP; i++) {
    step(into, forward);
    step(beside, forward);
  }
  expect(into.position.z).toBeCloseTo(-246.39);
  expect(beside.position.z).toBeLessThan(-250);
});

test("Pim steps onto the washbasin beside the tank and runs freely between its legs", () => {
  const basin = createPlayer(new Vector3(-25.45, 18, -303));
  const under = createPlayer(new Vector3(-23.83, 18, -312));
  let onBasin = false;
  for (let i = 0; i < 1 / STEP; i++) {
    step(basin, forward);
    step(under, { ...forward, yaw: Math.PI });
    if (Math.abs(basin.position.z + 306.15) < 0.1) onBasin = basin.grounded && basin.position.y > 18.28;
    expect(under.position.y).toBeCloseTo(18);
  }
  expect(onBasin).toBe(true);
  expect(under.position.z).toBeGreaterThan(-305);
});
