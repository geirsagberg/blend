// Along the service walk, over its rail and down into the lane, then up the street under the railway into the light, and there a look back.
import { Vector3 } from "three";
import { EYE, type Input, type Player, STEP } from "../../movement/player";
import { STREET } from "../../world/level";
import type { Tour } from "../../capture/tours";

const [WALK, RAILWAY] = [-16, -139.2];

export const marketStreet: Tour = {
  start: [-15.2, WALK, -189.4],
  length: 9,
  createBot() {
    const input: Input = { move: { x: 0, y: 1 }, yaw: -1.01, pitch: -0.08, jump: false, hook: false };
    const goal = new Vector3();
    const turn = (p: Player, quick: number) => {
      const to = goal.clone().sub(p.position);
      const yaw = Math.atan2(-to.x, -to.z) - input.yaw;
      input.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * quick * STEP;
      input.pitch += (Math.atan2(to.y - EYE, Math.hypot(to.x, to.z)) - input.pitch) * quick * STEP;
    };
    let swung = false;
    return (p) => {
      const { x, y, z } = p.position;
      input.jump = false;
      if (p.rope) {
        swung = true;
        turn(p, 2);
        // Let go on the way up.
        if (z > p.rope.point.z + 2 && p.velocity.y > 0) input.hook = false;
        goal.set(-5, y + 2, z + 30);
        return input;
      }
      if (y > WALK - 1 && z < -186) {
        // Along the walk first, then out over the rail.
        if (x < -13.4) goal.set(x + 8.5, WALK + 1.2, z - 5.3);
        else goal.set(-8, WALK - 1, -178);
        turn(p, x < -13.4 ? 6 : 9);
        input.jump = p.grounded && x > -13.05;
        return input;
      }
      if (swung) {
        // In the light, turn back towards the bridge and slow down.
        const left = Math.atan2(5 + x, 165 + z) - input.yaw;
        input.yaw += Math.max(-3, Math.min(3, Math.atan2(Math.sin(left), Math.cos(left)) * 4)) * STEP;
        input.pitch += (0.07 - input.pitch) * 3 * STEP;
        input.move.y = Math.abs(Math.sin(left)) > 0.5 || Math.cos(left) < 0 ? 0 : !p.grounded ? 1 : z > -114 ? 0.6 : 0;
        return input;
      }
      goal.set(-5, z > -168 ? -13 : STREET + 2.2, Math.max(z + 14, RAILWAY));
      turn(p, 5);
      if (z > -160) input.hook = true;
      return input;
    };
  },
};
