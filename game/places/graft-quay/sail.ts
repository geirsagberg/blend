// The folding sail of the nursery: five blades of amber glass that turn around one hub. They fold together while the ship passes with its load.
import { Quaternion, Vector3 } from "three";
import { part } from "../../world/shapes";
import type { Mover } from "../place";
import { course } from "./ship";

/** The foot of the mast, and how high the hub is over it. */
export const MAST = { x: -88.2, y: 40, z: -58.5, hub: 7.1 };
/** Which way the sail faces, around the vertical: to the southwest, towards the orchard and the evening sun. */
export const FACING = -0.53;
/** How far each blade leans from upright when the sail is open, in radians to the east. */
const OPEN = [-0.4, 0, 0.4, 0.8, 1.2];
/** Pom can hold on to the outermost blade on either side, which has open air below it: at the edge of the glass and at the tip, this far from the hub. */
const EDGE = 8, TIP = 10.95;
/** The sail starts to fold when the ship is this many meters away, and is folded well before it is near. */
const NEAR = { starts: 30, folded: 21 };

const at = new Vector3(), turn = new Quaternion();
/** All five blades ask for the same moment. */
const last = { time: NaN, open: 0 };
/** How far the sail is open, from 0 to 1. The ship decides, so that it is the same in every replay. */
export function openness(time: number) {
  if (time === last.time) return last.open;
  course(time, at, turn);
  const t = Math.max(0, Math.min(1, (Math.hypot(at.x - MAST.x, at.z - MAST.z) - NEAR.folded) / (NEAR.starts - NEAR.folded)));
  Object.assign(last, { time, open: t * t * (3 - 2 * t) });
  return last.open;
}

const UP = new Vector3(0, 1, 0), ALONG = new Vector3(0, 0, 1);
const face = new Quaternion().setFromAxisAngle(UP, FACING);
const lean = new Quaternion();
/** The blades lie behind each other along the axle. */
const blade = (i: number) => {
  const hub = new Vector3(0, MAST.hub, 0.78 - i * 0.19).applyQuaternion(face).add(new Vector3(MAST.x, MAST.y, MAST.z));
  const outer = i === 0 ? -1 : i === OPEN.length - 1 ? 1 : 0;
  return {
    course(time: number, position: Vector3, turn: Quaternion) {
      const shut = (i - 2) * 0.035;
      // The wind rocks the blades a little.
      const angle = shut + (OPEN[i] - shut) * openness(time) + 0.006 * Math.sin(time * 0.9 + i * 1.7);
      position.copy(hub);
      turn.copy(face).multiply(lean.setFromAxisAngle(ALONG, -angle));
    },
    shapes: [part("steel", 0, 3.4, 0.05, 1.1, 4.4, 0.12), part("steel", 0, 7.4, 0.08, 1.4, 3.8, 0.12), part("steel", 0, 10, 0.03, 0.8, 1.4, 0.12)],
    grips: outer ? [new Vector3(outer * 0.58, EDGE, 0.05), new Vector3(0, TIP, 0)] : [],
    reach: 24,
    // Pim clears the deck where the blade comes lowest.
    line: MAST.hub + EDGE * Math.cos(OPEN[i]) - 3.1,
    // One gear folds them all. The last blade turns the farthest, so it sounds for the rest.
    geared: i === OPEN.length - 1,
  } satisfies Mover;
};
export const blades = OPEN.map((_, i) => blade(i));
