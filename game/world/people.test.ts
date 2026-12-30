import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { POOL, ROPES, WATER_TOP } from "../places/baths/baths";
import { SWIMMERS, along, people } from "./people";
import { FIRST_CAR, near, solids } from "./solids";

const inside = (at: Vector3, room: number) =>
  near(at.x, at.z, at.x, at.z, 1).some((index) => {
    const { center, half, turn } = solids[index];
    const { x, y, z } = at.clone().sub(center).applyQuaternion(new Quaternion().copy(turn).invert());
    return index < FIRST_CAR && Math.abs(x) < half.x + room && Math.abs(y) < half.y + room && Math.abs(z) < half.z + room;
  });
const swims = ({ who }: { who: string }) => SWIMMERS.includes(who);
const above = (at: Vector3, up: number) => new Vector3(at.x, at.y + up, at.z);

test("everyone in the city stands on the ground, and walks through nothing on the way", () => {
  const lost = people.filter((one) => !swims(one)).flatMap(({ who, at, round }) => {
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

test("three swimmers lie in the surface of the pool, and stay clear of its walls and the ropes", () => {
  const swimmers = people.filter(swims);
  expect(swimmers.map(({ who }) => who).sort()).toEqual([...SWIMMERS].sort());
  for (const { at, round } of swimmers) {
    const spots = round ? Array.from({ length: 80 }, (_, i) => along(round, i / 2).at) : [at];
    for (const { x, y, z } of spots) {
      expect(y).toBe(WATER_TOP);
      expect(Math.min(x - POOL[0], POOL[1] - x)).toBeGreaterThan(round ? 1.2 : 0.4);
      expect(Math.min(...ROPES.map((rope) => Math.abs(z - rope)))).toBeGreaterThan(0.7);
    }
  }
});
