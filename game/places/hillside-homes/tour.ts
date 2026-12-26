// Down over the roofs of the hillside homes, and back up on the old goods cable, through the gully between the homes.
import { Vector3 } from "three";
import type { Tour } from "../../capture/tours";
import { EYE, type Input, type Player, STEP } from "../../movement/player";

const START: Tour["start"] = [171, 27, -29];
/** A straight line from the top roof to the lowest one: garden walls, the stair, the lane and the gangway. */
const DOWN = new Vector3(131, 6, -44.5);
const ROUND = new Vector3(128.2, 6, -47.4);
const LEAP = new Vector3(127.6, 6, -49.2);
/** The stretch of the cable to catch, and where to let it take Pim. */
const CATCH = new Vector3(159.5, 37.4, -50.9);
const TOP = new Vector3(177.5, 28, -61);
/** From the edge of the lookout, back over the gully and the city. */
const EDGE = new Vector3(194.8, 35.5, -62.2);
const VIEW = new Vector3(100, 10, -66);

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function createBot() {
  const input: Input = { move: { x: 0, y: 1 }, yaw: Math.atan2(START[0] - DOWN.x, START[2] - DOWN.z), pitch: -0.15, jump: false, hook: false };
  let yawSpeed = 0;
  let pitchSpeed = 0;
  /** Turns the head like a hand on a mouse: quick, smooth and never instant. */
  const lookAt = (p: Player, point: Vector3, lift = 0) => {
    const [dx, dy, dz] = [point.x - p.position.x, point.y + lift - p.position.y - EYE, point.z - p.position.z];
    yawSpeed += (angle(Math.atan2(-dx, -dz) - input.yaw) * 60 - yawSpeed * 15) * STEP;
    pitchSpeed += ((Math.max(-0.5, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz)))) - input.pitch) * 60 - pitchSpeed * 15) * STEP;
    input.yaw += yawSpeed * STEP;
    input.pitch += pitchSpeed * STEP;
  };
  const isNear = (p: Player, point: Vector3, reach: number) => Math.hypot(point.x - p.position.x, point.z - p.position.z) < reach;
  let part: "down" | "round" | "leap" | "catch" | "swing" | "land" | "view" = "down";

  return (p: Player): Input => {
    input.jump = false;
    if (part === "down") {
      lookAt(p, DOWN);
      // Over the wall at the edge of every terrace.
      input.jump = p.grounded && [168.16, 157.78, 146.4].some((x) => p.position.x < x && p.position.x > x - 1.2);
      if (isNear(p, DOWN, 2.5)) part = "round";
    } else if (part === "round") {
      lookAt(p, ROUND);
      if (isNear(p, ROUND, 2)) part = "leap";
    } else if (part === "leap") {
      lookAt(p, LEAP);
      if (isNear(p, LEAP, 1.6) && p.grounded) {
        input.jump = true;
        part = "catch";
      }
    } else if (part === "catch") {
      lookAt(p, CATCH);
      if (!p.grounded && p.target && p.target.point.distanceTo(CATCH) < 6) {
        input.hook = true;
        part = "swing";
      }
    } else if (part === "swing") {
      lookAt(p, TOP, 3);
      // Let go on the way up.
      const rise = p.rope ? (p.rope.point.y - p.position.y - EYE) / p.rope.length : 1;
      if (p.rope && p.rope.age > 0.7 && p.velocity.y > 0 && rise < 0.5) {
        input.hook = false;
        part = "land";
      }
    } else if (part === "land") {
      if (p.grounded) part = "view";
    } else {
      lookAt(p, VIEW);
      // Walk to the edge, whichever way the head is turned.
      const [dx, dz] = [EDGE.x - p.position.x, EDGE.z - p.position.z];
      const pace = 0.7 / Math.max(1.5, Math.hypot(dx, dz));
      const [sin, cos] = [Math.sin(input.yaw), Math.cos(input.yaw)];
      input.move = { x: (dx * cos - dz * sin) * pace, y: (-dx * sin - dz * cos) * pace };
    }
    return input;
  };
}

export const hillsideHomes: Tour = { start: START, length: 12, createBot };
