import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { CARS, STOP, TRACK_LENGTH, TRAINS, TRAIN_SPEED, TUNNELS, TUNNEL_TOP, branch, placeCar } from "./level";
import { groundAt } from "./hills";
import { placeAt } from "./places";
import { bridge } from "./places/weir";

const turn = new Quaternion();
/** Every train passes the same spots, one gap after the other, so one round of the whole line shows them all. */
const round = (TRAINS * 4 * TRACK_LENGTH) / 5 / TRAIN_SPEED;

test("a train that takes the branch runs straight over the weir's bridge", () => {
  const spot = new Vector3();
  for (let along = -60; along <= 60; along += 5) {
    const middle = bridge(along, 5.05);
    let near = Infinity;
    for (let d = 700; d < 1000; d += 0.25) near = Math.min(near, branch.at(d, spot).distanceTo(middle));
    expect(near).toBeLessThan(0.4);
  }
});

test("two trains never touch", () => {
  const cars = Array.from({ length: TRAINS * CARS }, () => new Vector3());
  for (let time = 0; time < round / TRAINS; time += 0.5) {
    cars.forEach((at, i) => placeCar(Math.floor(i / CARS), i % CARS, time, at, turn));
    for (let i = 0; i < cars.length; i++) for (let k = i + 1; k < cars.length; k++) {
      if (Math.floor(i / CARS) === Math.floor(k / CARS)) continue;
      expect(cars[i].distanceTo(cars[k])).toBeGreaterThan(TUNNEL_TOP + 4);
    }
  }
});

test("a train stops in the station and moves smoothly", () => {
  const [now, before] = [new Vector3(), new Vector3()];
  const stop = branch.at(STOP, new Vector3());
  let standing = 0;
  placeCar(0, 0, 0, before, turn);
  for (let time = 0.1; time < round; time += 0.1) {
    placeCar(0, 0, time, now, turn);
    const speed = now.distanceTo(before) / 0.1;
    expect(speed).toBeLessThan(TRAIN_SPEED * 1.1);
    if (speed < 0.01 && now.distanceTo(stop) < 0.5) standing += 0.1;
    before.copy(now);
  }
  expect(standing).toBeGreaterThan(18);
});

test("the hills cover the tunnels", () => {
  const spot = new Vector3();
  for (const [mouth, end] of TUNNELS) for (let along = mouth + 12; along < end - 12; along += 4) {
    const { x, y, z } = branch.at(along, spot);
    if (!placeAt(x, z)) expect(groundAt(x, z)).toBeGreaterThan(y + TUNNEL_TOP);
  }
});
