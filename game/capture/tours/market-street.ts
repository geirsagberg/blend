// Along the service walk, over its rail and down into the lane, then up the street and under the railway into the light.
import { Vector3 } from "three";
import { EYE, type Input, type Player, STEP } from "../../movement/player";
import { STREET } from "../../world/level";
import type { Tour } from "./index";

const [WALK, RAILWAY] = [-16, -139.2];

export const marketStreet: Tour = {
  start: [-15.2, WALK, -189.4],
  length: 7,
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
        return input;
      }
      goal.set(-5, z > -168 && !swung ? -13 : STREET + 2.2, Math.max(z + 14, swung ? z + 14 : RAILWAY));
      turn(p, 5);
      if (!swung && z > -160) input.hook = true;
      if (swung && p.grounded && z > -112) input.move.y = 0;
      return input;
    };
  },
};
