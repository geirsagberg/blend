// Plays the route by looking and pressing keys like a person would. Used by the tests and the captured clips.
import { Vector3 } from "three";
import { beams } from "../world/level";
import { FIRST_CAR, solids } from "../world/solids";
import { EYE, type Input, type Player, STEP } from "./player";

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where on the way to the leap the bot holds the jump key. */
const JUMPS = [[-6.78, -8], [-24.8, -26], [-47.94, -49], [-77.2, -78.6], [-103.3, -104.5]];

export function createBot() {
  const input: Input = { move: { x: 0, y: 1 }, yaw: 0, pitch: -0.05, jump: false, hook: false };
  let boarded = 0;
  let yawSpeed = 0;
  let pitchSpeed = 0;
  /** Turns the head like a hand on a mouse: quick, smooth and never instant. */
  const lookAt = (p: Player, point: Vector3, lift = 0) => {
    const dx = point.x - p.position.x;
    const dy = point.y + lift - p.position.y - EYE;
    const dz = point.z - p.position.z;
    const yaw = angle(Math.atan2(-dx, -dz) - input.yaw);
    const pitch = Math.max(-0.9, Math.min(0.7, Math.atan2(dy, Math.hypot(dx, dz)))) - input.pitch;
    yawSpeed += (yaw * 60 - yawSpeed * 15) * STEP;
    pitchSpeed += (pitch * 60 - pitchSpeed * 15) * STEP;
    input.yaw += yawSpeed * STEP;
    input.pitch += pitchSpeed * STEP;
  };
  const goal = new Vector3();
  let swings = 0;
  let hooking = false;

  return (p: Player): Input => {
    input.jump = false;
    input.move.x = 0;
    input.move.y = 1;
    if (p.car >= FIRST_CAR) boarded += STEP;
    const z = p.position.z;
    if (p.rope && !hooking) swings++;
    hooking = !!p.rope;
    if (p.rope) {
      const { point } = p.rope;
      const past = (point.z - z) / p.rope.length;
      goal.set(swings > 1 ? 24 : 6, p.position.y - 1, z - 40);
      lookAt(p, goal, 6);
      // Let go on the way up.
      if (past > 0.55 && p.velocity.y > 0) input.hook = false;
      return input;
    }
    if (z > -104.8 && !boarded) {
      lookAt(p, goal.set(0, p.position.y + 1, z - 30));
      // Vault the wall, climb the crown walk and the stage, and leap from the edges.
      input.jump = p.grounded && JUMPS.some(([from, to]) => z < from && z > to);
      return input;
    }
    if (p.car >= 0) {
      // Ride home, looking down the line, and step off where it passes the first terrace.
      const home = p.position.y > 39.5 && z > -16;
      if (home) lookAt(p, goal.set(8, p.position.y + 1.5, z + 6));
      else lookAt(p, goal.copy(solids[p.car].center).addScaledVector(p.ground, 0.8), 1.5);
      input.move.y = (boarded > 0.6 && !home) || (home && z < -13) ? 0 : 1;
      input.jump = home && p.position.x < 15.8;
      return input;
    }
    if (boarded > 5) {
      // Home again: in over the terrace, then around to the route in the same turn.
      const landed = p.grounded && p.position.x < 8;
      lookAt(p, landed ? goal.set(p.position.x, p.position.y + 2, z - 30) : goal.set(0, 41, 10));
      input.move.y = landed ? 0 : 1;
      return input;
    }
    const next = beams.findIndex(({ a, b }) => (a.z + b.z) / 2 < z - 15);
    const beam = beams[next];
    if (beam && swings < 2) {
      const x = [0, 11][swings];
      lookAt(p, goal.copy(beam.a).lerp(beam.b, (x - beam.a.x) / (beam.b.x - beam.a.x)));
      if (p.target?.beam === next && p.velocity.y < (swings ? -7 : -12)) input.hook = true;
    } else lookAt(p, goal.set(19, p.position.y - 6, z - 30));
    return input;
  };
}
