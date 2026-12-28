// Finds everywhere Pim can get to on foot, with the same solid boxes as the game: walking, climbing, jumping and dropping, two meters at a time.
// Swings reach further, so the search starts from every spot where the tours and the route touch the ground.
import { Vector3 } from "three";
import { createBot } from "../movement/bot";
import { FEEL, createPlayer, step } from "../movement/player";
import { overlap } from "../movement/overlap";
import { raycast } from "../movement/solid";
import { PLACES, placeAt } from "../places";
import { WATER } from "../world/level";
import { FIRST_CAR, near, solids } from "../world/solids";
import { TOURS } from "./tours";

export type Footing = { at: Vector3; surface: string; place: string };
const DOWN = new Vector3(0, -1, 0);
/** A drop that Pim walks away from without a thought. */
const DROP = 12;
const GRID = 2;
const push = new Vector3();
const middle = new Vector3();
const hit = { box: -1 };

/** Whether Pim fits with the feet here. */
function fits(x: number, y: number, z: number) {
  const boxes = near(x, z, x, z, 0.4).filter((index) => index < FIRST_CAR);
  return [0.45, 0.95, 1.5].every((high) => boxes.every((index) => overlap(solids[index], middle.set(x, y + high, z), 0.3, push) < 0.05));
}
/** The floors within reach over and under a height, highest first. */
function floors(x: number, y: number, z: number, up: number, known: (y: number) => boolean = () => false) {
  const out: { y: number; surface: string }[] = [];
  const from = new Vector3(x, y + up, z);
  for (let i = 0; i < 6; i++) {
    const down = raycast(from, DOWN, up + DROP, hit);
    if (down === Number.POSITIVE_INFINITY) break;
    if (down > 0.01 && hit.box < FIRST_CAR && !known(from.y - down) && fits(x, from.y - down, z)) out.push({ y: from.y - down, surface: solids[hit.box].surface });
    from.y -= down + 0.25;
    if (from.y < y - DROP) break;
  }
  return out;
}
/** Whether Pim falls from `y` to this floor. They land on the first one below, and not on another under it. */
const lands = (x: number, y: number, z: number, floor: number) => raycast(middle.set(x, y + 0.9, z), DOWN, y + 0.9 - floor) > y + 0.8 - floor;

export function reach() {
  const found = new Map<string, Footing>();
  const queue: Footing[] = [];
  const add = (x: number, y: number, z: number, surface: string) => {
    const key = `${x},${Math.round(y)},${z}`;
    if (y < WATER || found.has(key)) return;
    const footing = { at: new Vector3(x, y, z), surface, place: placeAt(x, z)?.name ?? "city" };
    found.set(key, footing);
    // The bare hills go on and on, and are looked at from the city.
    if (surface !== "hillside") queue.push(footing);
  };
  const begin = ({ x, y, z }: Vector3) => {
    const [i, k] = [Math.round(x / GRID) * GRID, Math.round(z / GRID) * GRID];
    for (const floor of floors(i, y, k, 1)) if (lands(i, y, k, floor.y)) add(i, floor.y, k, floor.surface);
  };
  for (const { start, length, bot } of [{ start: undefined, length: 45, bot: createBot() }, ...Object.values(TOURS).map((tour) => ({ start: tour.start, length: tour.length, bot: tour.createBot() }))]) {
    const player = createPlayer(start && new Vector3(...start));
    while (player.time < length) {
      step(player, bot(player));
      if (player.grounded && player.car < 0) begin(player.position);
    }
  }
  for (const place of PLACES) for (const { stand } of Object.values(place.views)) begin(new Vector3(...stand));
  const way = new Vector3();
  while (queue.length) {
    const { at } = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      for (const far of [GRID, 3 * GRID]) {
        const [x, z] = [at.x + dx * far, at.z + dz * far];
        for (const floor of floors(x, at.y, z, far === GRID ? FEEL.climbHeight : 0.6, (y) => found.has(`${x},${Math.round(y)},${z}`))) {
          // The way there is clear at the height of the belly and of the head. One ray alone slips through the joint between two walls.
          const low = Math.max(at.y, floor.y);
          if ([0.9, 1.5].some((high) => raycast(middle.set(at.x, low + high, at.z), way.set(dx, 0, dz), far) !== Number.POSITIVE_INFINITY)) continue;
          if (!lands(x, low, z, floor.y)) continue;
          add(x, floor.y, z, floor.surface);
        }
      }
  }
  return [...found.values()];
}

/** Spots to look around from, this far apart, with everything Pim can reach within sight of one. */
export function lookouts(gap: number) {
  const out: Footing[] = [];
  for (const footing of reach()) if (footing.surface !== "hillside" && out.every(({ at }) => at.distanceTo(footing.at) > gap)) out.push(footing);
  return out;
}
