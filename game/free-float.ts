// Free float, for debugging: the eyes fly anywhere in the city, and Pim comes along without weight or body.
import { Vector3 } from "three";
import { stepSky } from "./movement/forecast";
import { type Input, type Player, STEP, createPlayer, lookDirection } from "./movement/player";
import { floats, stepBuoy } from "./world/floats";
import { moveSolids } from "./world/solids";

/** Meters per second. */
const [SPEED, FAST] = [12, 60];
const way = new Vector3();
const ahead = new Vector3();

/** Takes Pim out of whatever they were doing, at rest in the air. A long fall still returns them to their last firm footing. */
export const lift = (p: Player) => {
  const { time, yaw, pitch, held, safe, buoys, sky } = p;
  Object.assign(p, { ...createPlayer(p.position), time, yaw, pitch, held, safe, buoys, sky, grounded: false, sinceGround: 9 });
};

/** A step in which the world moves on and Pim stays where they are put. */
export function hover(p: Player, { yaw, pitch, jump, hook }: Input) {
  p.events.length = 0;
  Object.assign(p, { yaw, pitch, held: { jump, hook } });
  p.time += STEP;
  stepSky(p, STEP);
  moveSolids(p.time, p.sky.aim);
  floats.forEach((_, i) => stepBuoy(i, p.buoys[i], STEP));
}

/** Moves Pim the way the player looks. Jump rises and crouch sinks. */
export function fly(p: Player, { move, yaw, pitch, jump, crouch }: Input, fast: boolean) {
  way.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(move.x).addScaledVector(lookDirection(yaw, pitch, ahead), move.y);
  way.y += Number(jump) - Number(!!crouch);
  p.position.addScaledVector(way.normalize(), (fast ? FAST : SPEED) * STEP);
}
