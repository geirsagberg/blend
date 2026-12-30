import { Matrix4, type Quaternion, type Vector3 } from "three";
import { GROUND } from "../../world/level";
import { part } from "../../world/shapes";
import type { Mover } from "../place";

export const SHAFT = { x0: -31.7, x1: -28.3, half: 1.8, head: 54 };
export const CAGE = { x: -30.35, wide: 2.2, deep: 3, high: 2.6, yard: GROUND + 0.35, court: 39.2, ropeTop: 57 };
export const WEIGHT = { x: -28.8, dz: -2.9, high: 2.4, wide: 0.45, deep: 0.8 };
const WAIT = 8, TRAVEL = 20, LEG = WAIT + TRAVEL;

/** Both cages share one cycle, with a gentle start and stop at each landing. */
function rise(time: number) {
  const phase = ((time % (2 * LEG)) + 2 * LEG) % (2 * LEG);
  const t = Math.max(0, (phase % LEG - WAIT) / TRAVEL);
  const eased = t * t * (3 - 2 * t);
  return phase < LEG ? eased : 1 - eased;
}

const sides = [-1, 1];
const cageParts = [
  part("steel", 0, -0.075, 0, CAGE.wide, 0.15, CAGE.deep),
  part("steel", 0, CAGE.high - 0.06, 0, CAGE.wide, 0.12, CAGE.deep),
  ...sides.flatMap((x) => sides.map((z) => part("steel", x * (CAGE.wide / 2 - 0.06), CAGE.high / 2, z * (CAGE.deep / 2 - 0.06), 0.12, CAGE.high, 0.12))),
];
const railZ = CAGE.deep / 2 - 0.05;
const cageShapes = [...cageParts, ...sides.map((z) => part("steel", 0, 0.55, z * railZ, CAGE.wide, 1.1, 0.08))];
const cageTrim = sides.flatMap((z) => [0.55, 1.07].map((y) => part("steel", 0, y, z * railZ, CAGE.wide, 0.06, 0.06)));
const weight = part("concrete", 0, WEIGHT.high / 2, 0, WEIGHT.wide, WEIGHT.high, WEIGHT.deep);
const local = new Matrix4();
export const cageBoxes = [...cageParts, ...cageTrim].map((shape) => shape(local));
export const weightBox = weight(local);

export const LIFTS = [46, 62].map((z, i) => {
  const fraction = (time: number) => rise(time + (1 - i) * LEG);
  const cage = {
    course(time: number, position: Vector3, turn: Quaternion) {
      position.set(CAGE.x, CAGE.yard + fraction(time) * (CAGE.court - CAGE.yard), z);
      turn.identity();
    },
    shapes: cageShapes, pushAside: cageParts[0], grips: [], reach: 0, line: 0,
  } satisfies Mover;
  const counterweight = {
    course(time: number, position: Vector3, turn: Quaternion) {
      position.set(WEIGHT.x, GROUND + 0.6 + (1 - fraction(time)) * (CAGE.court - CAGE.yard), z + WEIGHT.dz);
      turn.identity();
    },
    shapes: [weight], pushAside: weight, grips: [], reach: 0, line: 0,
  } satisfies Mover;
  return { z, cage, counterweight };
});
