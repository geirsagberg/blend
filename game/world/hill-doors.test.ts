import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { overlap } from "../movement/overlap";
import { FEEL, STEP, createPlayer, step } from "../movement/player";
import { raycast } from "../movement/solid";
import { city } from "./city";
import { HILL_DOORS } from "./hills";
import { landAt } from "./land";
import { FIRST_CAR, near, solids } from "./solids";

/** The outer face of the terrace wall, out from the front of a home, as `base` in `models/hills.py` sets it. */
const TERRACE = 1.5;
const GRID = 0.25;
const homes = Object.entries(HILL_DOORS).flatMap(([name, door]) => (city.spots.get(name) ?? []).map((frame) => {
  /** A point before the front: along it, and out from the wall. */
  const at = (along: number, out: number, up = 0) => new Vector3(along, up, out).applyMatrix4(frame);
  const sill = at(door, 0);
  const ahead = at(door, TERRACE + 1);
  return { home: `${name} at ${sill.toArray().map(Math.round)}`, door, at, drop: sill.y - landAt(ahead.x, ahead.z) };
}));
type Home = (typeof homes)[number];

const [from, middle, push] = [new Vector3(), new Vector3(), new Vector3()];
const hit = { box: -1 };
const facing = new Vector3();
/** The floor that one stride from the height `y` reaches, if Pim fits there and it is not too steep to stand on. */
function footing({ x, z }: Vector3, y: number) {
  const high = FEEL.stepHeight + 0.01;
  const down = raycast(from.set(x, y + high, z), new Vector3(0, -1, 0), high * 2, hit);
  if (!(down > 0 && down < high * 2)) return null;
  const spot = new Vector3(x, y + high - down, z);
  const boxes = near(x, z, x, z, 0.4).filter((index) => index < FIRST_CAR);
  const fits = [0.55, 0.95, 1.5].every((up) => boxes.every((index) => overlap(solids[index], middle.copy(spot).setY(spot.y + up), 0.34, push) < 0.02));
  const { surface } = solids[hit.box];
  if (surface === "hillside" && !(landAt(x, z, facing) && facing.y > 0.7)) return null;
  return fits ? { spot, surface } : null;
}
/** The shortest way from the door to the ground in front of the terrace. */
function wayDown({ at, door }: Home) {
  const first = footing(at(door, 0.6), at(door, 0).y);
  if (!first) return null;
  type Stop = { i: number; k: number; spot: Vector3; last?: Stop };
  const queue: Stop[] = [{ i: 0, k: 0, spot: first.spot }];
  const seen = new Set(["0,0"]);
  for (const stop of queue) for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [i, k] = [stop.i + di, stop.k + dk];
    const out = 0.6 + k * GRID;
    if (Math.abs(i * GRID) > 14 || Math.abs(out) > 14 || seen.has(`${i},${k}`)) continue;
    const found = footing(at(door + i * GRID, out), stop.spot.y);
    if (!found) continue;
    seen.add(`${i},${k}`);
    const next: Stop = { i, k, spot: found.spot, last: stop };
    queue.push(next);
    if (found.surface !== "hillside" || out < TERRACE + 0.3) continue;
    const way = [];
    for (let back: Stop | undefined = next; back; back = back.last) way.unshift(back.spot);
    return way;
  }
  return null;
}
/** Runs along a way without the jump key. Says where Pim stopped, or nothing when they stand on the floor at its end. */
function run(way: Vector3[], floor: string) {
  const p = createPlayer(way[0].clone());
  const end = way[way.length - 1];
  let next = 1;
  for (let t = 0; t < 12; t += STEP) {
    if (p.grounded && p.surface === floor && p.position.distanceTo(end) < 0.8) return null;
    const to = way[next].clone().sub(p.position);
    if (next < way.length - 1 && Math.hypot(to.x, to.z) < 0.45) next++;
    step(p, { move: { x: 0, y: 0.5 }, yaw: Math.atan2(-to.x, -to.z), pitch: 0, jump: false, hook: false });
  }
  return `stopped on ${p.surface} at ${p.position.toArray().map((v) => v.toFixed(1))}`;
}

test("Every front door on the hills has a way on foot down to the ground in front of it, with no step higher than a stride", () => {
  expect(homes.length).toBeGreaterThan(50);
  const shut = homes.filter((home) => !wayDown(home)).map(({ home, drop }) => `${home}: ${drop.toFixed(1)} m over the ground`);
  expect(shut).toEqual([]);
});

test("Pim runs down from every front door on the hills and up again", () => {
  const stuck: string[] = [];
  for (const home of homes) {
    const way = wayDown(home);
    if (!way) continue;
    for (const [name, path, floor] of [["down", way, "hillside"], ["up", way.toReversed(), "concrete"]] as const) {
      const stop = run(path, floor);
      if (stop) stuck.push(`${home.home}, ${name}: ${stop}`);
    }
  }
  expect(stuck).toEqual([]);
});
