import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { city } from "./city";
import { CARS, SWITCHES, TRACK_LENGTH, TRAINS, TRAIN_SPEED, TURNOUT, mainBays, placeCar, switchSet } from "./level";
import { TURNOUTS, beside, blades, fixedRails, reach } from "./turnout";

test("Both turnouts meet the adjoining rail bays and leave only the frog gaps", () => {
  const adjoining = city.spots.get("rail-bay")!.flatMap((matrix) =>
    [-0.75, 0.75].flatMap((x) => [-3, 3].map((z) => new Vector3(x, 0, z).applyMatrix4(matrix))));
  const meetsBay = (point: Vector3) => expect(adjoining.some((other) => point.distanceTo(other) < 0.001)).toBe(true);
  for (let end = 0; end < SWITCHES.length; end++) {
    const { running } = fixedRails(end);
    for (const [i, rail] of running.entries()) {
      if (i < 2) meetsBay(rail[0][0]);
      meetsBay(rail.at(-1)![1]);
      const gaps = rail.slice(1).map(([a], j) => a.distanceTo(rail[j][1])).filter((gap) => gap > 0.001);
      expect(gaps).toHaveLength(i < 2 ? 0 : 1);
      for (const gap of gaps) {
        expect(gap).toBeGreaterThan(0.4);
        expect(gap).toBeLessThan(0.5);
      }
    }
    const main = blades(end, 0).rails;
    const branch = blades(end, 1).rails;
    const { toe } = TURNOUTS[end];
    expect(main[0][0][0].distanceTo(beside(end, 0, toe, -0.75))).toBeLessThan(0.001);
    expect(branch[1][0][0].distanceTo(beside(end, 1, toe, 0.75))).toBeLessThan(0.001);
    for (const rail of [main, branch]) {
      for (const side of [0, 1]) expect(rail[side].at(-1)![1].distanceTo(running[side + 2][0][0])).toBeLessThan(0.001);
    }
    for (const side of [0, 1]) expect(main[side][0][0].distanceTo(branch[side][0][0])).toBeCloseTo(0.14);
  }
});

test("Both guard bars and the walkway join over the Market Street pier and at the next bay", () => {
  const frames = [mainBays.at(-1)!, ...mainBays.slice(0, 2)].map(({ at, next }) => reach(at, next, 6));
  for (let i = 0; i + 1 < frames.length; i++) {
    for (const [surface, x, y] of [["tunnel_walk", 1.76, -0.222], ["steel", 2.15, 0.41], ["steel", 2.15, 0.95]] as const) {
      const a = new Vector3(x, y, -3).applyMatrix4(frames[i]);
      const b = new Vector3(x, y, 3).applyMatrix4(frames[i + 1]);
      const joint = a.clone().lerp(b, 0.5);
      const splices = city.built.get(surface)!.filter(({ center, half }) =>
        center.distanceTo(joint) < 0.01 && half.z > a.distanceTo(b) / 2);
      expect(splices).toHaveLength(1);
    }
  }
});

test("Both sets of blades finish moving before the cars pass and line up with the route they take", () => {
  const [position, wheel, turn] = [new Vector3(), new Vector3(), new Quaternion()];
  const period = 4 * TRACK_LENGTH / (5 * TRAIN_SPEED);
  for (let end = 0; end < SWITCHES.length; end++) {
    const paths = [0, 1].map((route) => Array.from({ length: TURNOUT * 4 + 1 }, (_, i) => beside(end, route, i / 4, 0)));
    const passed = new Set<number>(), moving = new Set<number>();
    for (let time = 0; time < period; time += 0.05) {
      const set = switchSet(end, time);
      if (set > 0 && set < 1) moving.add(Math.sign(switchSet(end, time + 0.001) - set));
      for (let train = 0; train < TRAINS; train++) for (let car = 0; car < CARS; car++) {
        placeCar(train, car, time, position, turn);
        if (position.distanceToSquared(paths[0][0]) > (TURNOUT + 9) ** 2) continue;
        for (const z of [-6, 6]) {
          wheel.set(0, 0, z).applyQuaternion(turn).add(position);
          const [line, branch] = paths.map((path) => path.reduce((near, at) => Math.min(near, wheel.distanceToSquared(at)), Infinity));
          if (Math.min(line, branch) > 0.04) continue;
          expect(set === 0 || set === 1).toBe(true);
          if (Math.max(line, branch) < 0.18) continue;
          const route = Number(branch < line);
          expect(set).toBe(route);
          passed.add(route);
        }
      }
    }
    expect(passed).toEqual(new Set([0, 1]));
    expect(moving).toEqual(new Set([-1, 1]));
  }
});
