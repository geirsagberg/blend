import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { along, people } from "./people";
import { FIRST_CAR, near, solids } from "./solids";

const inside = (at: Vector3, room: number) =>
  near(at.x, at.z, at.x, at.z, 1).some((index) => {
    const { center, half, turn } = solids[index];
    const { x, y, z } = at.clone().sub(center).applyQuaternion(new Quaternion().copy(turn).invert());
    return index < FIRST_CAR && Math.abs(x) < half.x + room && Math.abs(y) < half.y + room && Math.abs(z) < half.z + room;
  });
const above = (at: Vector3, up: number) => new Vector3(at.x, at.y + up, at.z);

test("everyone in the city stands on the ground, and walks through nothing on the way", () => {
  const lost = people.flatMap(({ who, at, round }) => {
    const spots = round ? Array.from({ length: 2 * Math.ceil(round.from.distanceTo(round.to)) + 6 }, (_, i) => along(round, i).at) : [at];
    return spots.filter((spot) => !inside(above(spot, -0.05), 0) || [0.5, 1, 1.5].some((up) => inside(above(spot, up), 0.2))).map((spot) => `${who} ${spot.toArray().map((n) => n.toFixed(1))}`);
  });
  expect(lost).toEqual([]);
});

test("someone who walks a round turns at both ends without a jump, and faces the way they go", () => {
  const round = { from: new Vector3(3, 1, 5), to: new Vector3(-4, 1, 12), wide: 1.2 };
  for (let way = 0; way < 40; way += 0.05) {
    const [here, next] = [along(round, way), along(round, way + 0.05)];
    const step = next.at.clone().sub(here.at);
    expect(step.length()).toBeCloseTo(0.05, 3);
    expect(Math.cos(Math.atan2(-step.x, -step.z) - here.turn)).toBeGreaterThan(0.99);
  }
});
