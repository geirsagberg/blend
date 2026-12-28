import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { matrixAt } from "../../world/place";
import "../../world/solids";
import { HOUSES } from "./market-street";

// Where the doors and then the shop windows and shutters stand along each front, as `models/places/market_street.py` sets them.
// Doors to the walk and the footbridges are left out.
const FRONTS: Record<string, [number[], number[]]> = {
  arches: [[5.2, -7.4], [10.4, 0.6]],
  works: [[-0.4], [-5, 5.2]],
  pottery: [[-6.4, 2.8], [-2.2]],
  "house-a": [[-0.44], [-5.94, 3.96, 8.58]],
  "house-b": [[-0.46, 3.91], [-6.21, 8.51]],
  "house-c": [[-0.36], [-4.86, 3.24, 7.02]],
  "house-d": [[-0.42, 3.57], [-5.67, 7.77]],
  "house-e": [[-0.48, 4.08], [-6.48, 8.88]],
  "house-f": [[-0.46, 3.91], [-6.21, 8.51]],
  "house-g": [[-0.44, 9.24], [-5.94, 4.84]],
  "cottage-a": [[1.54], [-2.31]],
  "cottage-b": [[1.98], [-1.89]],
  "cottage-c": [[1.82], [-2.73]],
  "cottage-d": [[1.68], [-2.52]],
};
const fronts = HOUSES.map(({ name, spot }) => {
  const model = name.split("/")[0].replace("market-street-", "");
  const [doors, windows] = FRONTS[model];
  const frame = matrixAt(spot);
  /** A point before the front: along it, and out from the wall. */
  const at = (along: number, out: number, up = 0) => new Vector3(along, up, out).applyMatrix4(frame);
  return { house: `${model} at ${spot.x}, ${spot.z}`, raised: spot.x === 21, doors, windows, at, floor: spot.y };
});

test("No street door or shop window on Market Street hangs more than a step above the paving", () => {
  const high: string[] = [];
  for (const { house, doors, windows, at, floor } of fronts) for (const along of [...doors, ...windows]) {
    const from = at(along, 0.6, 0.6);
    const drop = raycast(from, new Vector3(0, -1, 0), 20) - 0.6;
    if (drop > 0.3) high.push(`${house}: ${along} stands ${drop.toFixed(1)} m over ${floor}`);
  }
  expect(high).toEqual([]);
});

test("Every street door on Market Street can be reached on foot", () => {
  const shut: string[] = [];
  for (const { house, raised, doors, at, floor } of fronts) for (const door of doors) {
    // From the paving straight in, or up the steps of the raised house and along its landing.
    const way = raised ? [at(-6.5, 2.5, -2), at(door, 2.5), at(door, 0)] : [at(door, 2), at(door, 0)];
    const p = createPlayer(way[0]);
    let next = 1;
    for (let t = 0; t < 4 && next < way.length; t += STEP) {
      const to = way[next].clone().sub(p.position);
      step(p, { move: { x: 0, y: 0.3 }, yaw: Math.atan2(-to.x, -to.z), pitch: 0, jump: false, hook: false });
      if (Math.hypot(to.x, to.z) < (next === way.length - 1 ? 0.6 : 0.2)) next++;
    }
    if (next < way.length || !p.grounded || Math.abs(p.position.y - floor) > 0.2) shut.push(`${house}: the door at ${door}, stopped at ${p.position.toArray().map((v) => v.toFixed(1))}`);
  }
  expect(shut).toEqual([]);
});
