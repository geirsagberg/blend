// Plays a tour that is written down as a list of legs.
import { Vector3 } from "three";
import { EYE, type Input, type Player, STEP } from "../../movement/player";

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A spot, or something that moves. */
export type Look = [number, number, number] | ((p: Player) => [number, number, number]);
/** One leg of the run: where to look, what to press, and when it is over. */
export type Leg = { look: Look; run?: boolean; back?: boolean; jump?: boolean; hook?: boolean; crouch?: boolean; until(p: Player, since: number): boolean };

export function follow(legs: Leg[], yaw: number, pitch: number) {
  const input: Input = { move: { x: 0, y: 1 }, yaw, pitch, jump: false, hook: false, crouch: false };
  let [leg, since, yawSpeed, pitchSpeed] = [0, 0, 0, 0];
  const goal = new Vector3();
  return (p: Player) => {
    while (leg < legs.length - 1 && legs[leg].until(p, since)) {
      leg++;
      since = 0;
    }
    since += STEP;
    const { look, run = true, back = false, jump = false, hook = false, crouch = false } = legs[leg];
    // The head turns like a hand on a mouse: quick, smooth and never instant.
    goal.fromArray(typeof look === "function" ? look(p) : look).sub(p.position);
    const right = angle(Math.atan2(-goal.x, -goal.z) - input.yaw);
    const up = Math.max(-0.9, Math.min(0.9, Math.atan2(goal.y - EYE, Math.hypot(goal.x, goal.z)))) - input.pitch;
    yawSpeed += (right * 60 - yawSpeed * 15.5) * STEP;
    pitchSpeed += (up * 60 - pitchSpeed * 15.5) * STEP;
    input.yaw += yawSpeed * STEP;
    input.pitch += pitchSpeed * STEP;
    input.move.y = back ? -1 : run ? 1 : 0;
    input.jump = jump;
    input.hook = hook;
    input.crouch = crouch;
    return input;
  };
}
