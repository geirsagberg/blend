// Everything Pim can touch at a moment in time: the route, the city around it, and the trains.
import { Quaternion, Vector3 } from "three";
import { city } from "./city";
import { hill } from "./land";
import { type Box, CARS, CAR_HALF, TRAINS, placeCar, route } from "./level";

const cars: Box[] = Array.from({ length: TRAINS * CARS }, () => ({ center: new Vector3(), half: CAR_HALF, turn: new Quaternion(), surface: "train" }));
/** The route comes first and the cars last, so an index says which of them a box belongs to and stays the same from step to step.
 * Just before the cars comes the land of the hills. */
export const solids: Box[] = [...route, ...city.solid, hill, ...cars];
export const FIRST_CAR = solids.length - cars.length;
/** The land of the hills, which has a shape of its own in `land.ts`. `near` leaves it out. */
export const HILL = FIRST_CAR - 1;

// What stands still is sorted into squares on the map, so a question about one spot only looks at what is near it.
const CELL = 12;
const key = (x: number, z: number) => (x + 500) * 1000 + z + 500;
const cells = new Map<number, number[]>();
const side = new Vector3();
for (let index = 0; index < HILL; index++) {
  const { center, half, turn } = solids[index];
  let [wide, deep] = [0, 0];
  for (const axis of ["x", "y", "z"] as const) {
    side.set(0, 0, 0)[axis] = half[axis];
    side.applyQuaternion(turn);
    wide += Math.abs(side.x);
    deep += Math.abs(side.z);
  }
  for (let x = Math.floor((center.x - wide) / CELL); x <= Math.floor((center.x + wide) / CELL); x++)
    for (let z = Math.floor((center.z - deep) / CELL); z <= Math.floor((center.z + deep) / CELL); z++) {
      const cell = cells.get(key(x, z));
      if (cell) cell.push(index);
      else cells.set(key(x, z), [index]);
    }
}

const seen = new Uint32Array(solids.length);
let visit = 0;
const found: number[] = [];
/** The boxes that may lie within `reach` of a line on the map from one point to another. The list is reused by the next call. */
export function near(ax: number, az: number, bx: number, bz: number, reach: number) {
  visit++;
  found.length = 0;
  const [dx, dz] = [bx - ax, bz - az];
  const long = dx * dx + dz * dz;
  const gap = (reach + CELL * 0.7072) ** 2;
  for (let x = Math.floor((Math.min(ax, bx) - reach) / CELL); x <= Math.floor((Math.max(ax, bx) + reach) / CELL); x++)
    for (let z = Math.floor((Math.min(az, bz) - reach) / CELL); z <= Math.floor((Math.max(az, bz) + reach) / CELL); z++) {
      const [mx, mz] = [(x + 0.5) * CELL - ax, (z + 0.5) * CELL - az];
      const t = long ? Math.max(0, Math.min(1, (mx * dx + mz * dz) / long)) : 0;
      if ((mx - dx * t) ** 2 + (mz - dz * t) ** 2 > gap) continue;
      for (const index of cells.get(key(x, z)) ?? []) {
        if (seen[index] === visit) continue;
        seen[index] = visit;
        found.push(index);
      }
    }
  for (let index = FIRST_CAR; index < solids.length; index++) found.push(index);
  // Always in the same order, so the same run gives the same result.
  return found.sort((a, b) => a - b);
}

const up = new Vector3();
let placedAt = Number.NaN;
export function moveTrains(time: number) {
  if (time === placedAt) return;
  placedAt = time;
  cars.forEach((box, i) => {
    placeCar(Math.floor(i / CARS), i % CARS, time, box.center, box.turn);
    box.center.addScaledVector(up.set(0, 1, 0).applyQuaternion(box.turn), CAR_HALF.y);
  });
}
moveTrains(0);

const past = new Vector3();
const pastTurn = new Quaternion();
const inverse = new Quaternion();
/** Velocity of a point on a car, including the sweep of its ends through a curve. */
export function carVelocity(index: number, point: Vector3, out: Vector3) {
  const box = solids[index];
  const moment = 1 / 120;
  placeCar(Math.floor((index - FIRST_CAR) / CARS), (index - FIRST_CAR) % CARS, placedAt - moment, past, pastTurn);
  past.addScaledVector(out.set(0, 1, 0).applyQuaternion(pastTurn), CAR_HALF.y);
  out.copy(point).sub(box.center).applyQuaternion(inverse.copy(box.turn).invert()).applyQuaternion(pastTurn).add(past);
  return out.subVectors(point, out).divideScalar(moment);
}
