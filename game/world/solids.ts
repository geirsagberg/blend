// Everything Pim can touch at a moment in time: the route, the city around it, and what moves.
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Aim, settledOn } from "../look/weather";
import { city } from "./city";
import { hill } from "./land";
import { type Box, CARS, CAR_HALF, TRAINS, placeCar, route } from "./level";
import { moveMovers, movers, poses } from "./movers";

const cars: Box[] = Array.from({ length: TRAINS * CARS }, () => ({ center: new Vector3(), half: CAR_HALF, turn: new Quaternion(), surface: "train" }));
/** The solid parts of what travels. `own` is where a part is on its mover. */
const parts = movers.flatMap(({ shapes, pushAside }, mover) => shapes.map((shape) => {
  const own = shape(new Matrix4());
  return { mover, own, pushesAside: shape === pushAside, box: { ...own, center: new Vector3(), turn: new Quaternion() } };
}));
/** The route comes first and the cars last, so an index says which of them a box belongs to and stays the same from step to step.
 * Before the cars come the parts of the movers, and before those the land of the hills. */
export const solids: Box[] = [...route, ...city.solid, hill, ...parts.map(({ box }) => box), ...cars];
export const FIRST_CAR = solids.length - cars.length;
/** The land of the hills, which has a shape of its own in `land.ts`. `near` leaves it out. Everything after it moves. */
export const HILL = FIRST_CAR - parts.length - 1;
export const pushesAside = parts.flatMap((part, i) => part.pushesAside ? [HILL + 1 + i] : []);
/** Which solids belong to each mover. */
const belong = movers.map((_, mover) => parts.flatMap((part, i) => (part.mover === mover ? [HILL + 1 + i] : [])));
/** How far the solid parts of each mover reach from its middle. */
const reaches = movers.map((_, i) => Math.max(0, ...parts.filter(({ mover }) => mover === i).map(({ own: { center, half } }) => center.length() + half.length())));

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
/** The boxes that may lie within `reach` of a line on the map from one point to another. The list is reused by the next call, also from `raycast`, so copy it to keep it longer. */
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
  for (let mover = 0; mover < movers.length; mover++) {
    const { x, z } = poses[mover].position;
    const t = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long)) : 0;
    const [across, along] = [x - ax - dx * t, z - az - dz * t], far = reach + reaches[mover];
    if (across * across + along * along < far * far) found.push(...belong[mover]);
  }
  for (let index = FIRST_CAR; index < solids.length; index++) found.push(index);
  // Always in the same order, so the same run gives the same result.
  return found.sort((a, b) => a - b);
}

const up = new Vector3();
let placedAt = Number.NaN;
let aimed = settledOn("afternoon");
type Pose = { position: Vector3; turn: Quaternion };
function onPose({ position, turn }: Pose, own: Box, out: { center: Vector3; turn: Quaternion }) {
  out.center.copy(own.center).applyQuaternion(turn).add(position);
  out.turn.multiplyQuaternions(turn, own.turn);
}
/** Puts everything that moves where it is at a moment, with what follows the sun pointed at `aim`. */
export function moveSolids(time: number, aim: Aim) {
  if (time === placedAt && aim.from === aimed.from && aim.to === aimed.to && aim.since === aimed.since) return;
  placedAt = time;
  aimed = { ...aim };
  moveMovers(time, aim);
  parts.forEach(({ mover, own, box }) => onPose(poses[mover], own, box));
  cars.forEach((box, i) => {
    placeCar(Math.floor(i / CARS), i % CARS, time, box.center, box.turn);
    box.center.addScaledVector(up.set(0, 1, 0).applyQuaternion(box.turn), CAR_HALF.y);
  });
}

const past = new Vector3();
const pastTurn = new Quaternion();
const pastPose: Pose = { position: new Vector3(), turn: new Quaternion() };
const inverse = new Quaternion();
/** Velocity of a point on a box that moves, including the sweep of its ends through a curve. */
export function velocityOn(index: number, point: Vector3, out: Vector3) {
  const box = solids[index];
  const moment = 1 / 120;
  if (index < FIRST_CAR) {
    const { mover, own } = parts[index - HILL - 1];
    movers[mover].course(placedAt - moment, pastPose.position, pastPose.turn, { ...aimed, since: aimed.since - moment });
    onPose(pastPose, own, { center: past, turn: pastTurn });
  } else {
    placeCar(Math.floor((index - FIRST_CAR) / CARS), (index - FIRST_CAR) % CARS, placedAt - moment, past, pastTurn);
    past.addScaledVector(out.set(0, 1, 0).applyQuaternion(pastTurn), CAR_HALF.y);
  }
  out.copy(point).sub(box.center).applyQuaternion(inverse.copy(box.turn).invert()).applyQuaternion(pastTurn).add(past);
  return out.subVectors(point, out).divideScalar(moment);
}
moveSolids(0, aimed);
