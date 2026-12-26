import { MathUtils } from "three";
import type { Tour } from ".";

export const orchards: Tour = {
  start: [-44, 33, -27],
  length: 10,
  createBot() {
    return ({ time }) => {
      const turn = (from: number, to: number) => MathUtils.smoothstep(time, from, to);
      // Catch the fan, look over the ridge towards the beds, then turn around its mast.
      const orchard = 2.125 + .68 * turn(1.25, 2.3) - 1.4 * turn(2.24, 3.15) - 1.45 * turn(3.25, 4.13);
      const yaw = orchard - 1.53 * turn(4.36, 5.13) + .66 * turn(6.1, 6.95) + .81 * turn(8.2, 9.3);
      return {
        yaw,
        pitch: .33 - .74 * turn(1.3, 2.2) - .36 * turn(3, 4) + .19 * turn(6.8, 7.8) - .22 * turn(8.2, 9.35),
        move: { x: 0, y: 1 },
        jump: time > .65 && time < 1.9,
        hook: (time > .9 && time < 1.97) || time > 7.6,
      };
    };
  },
};
