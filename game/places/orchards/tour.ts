import { MathUtils } from "three";
import type { Tour } from "../../capture/tours";

/** Around the beds: north past the mast, between the shed and the back beds, and out through the gap in the railing. */
const PATH = [[-85, 11], [-89.4, 7], [-89.4, -3], [-86.6, -6.4], [-75, -6.4], [-70.4, -11.6], [-60, -18], [-29, -44], [-20, -90], [-18, -200]];

/** The yaw that faces a spot on the map. */
const facing = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export const orchards: Tour = {
  start: [-44, 33, -27],
  length: 10,
  createBot() {
    let next = 1;
    let yaw = 0;
    return ({ time, position, yaw: last }) => {
      const turn = (from: number, to: number) => MathUtils.smoothstep(time, from, to);
      // Catch the fan and look over the ridge towards the beds.
      const swinging = time < 2.6;
      if (swinging) yaw = 2.125 + .68 * turn(1.25, 2.3) - 1.4 * turn(2.24, 3.15);
      const way = [0, 1];
      if (!swinging) {
        while (next < PATH.length - 1 && Math.hypot(PATH[next][0] - position.x, PATH[next][1] - position.z) < 2.2) next++;
        way[0] = PATH[next][0] - position.x;
        way[1] = PATH[next][1] - position.z;
        const after = PATH[Math.min(next + 1, PATH.length - 1)];
        // The eyes are on the bend that comes after this one.
        const near = 1 - MathUtils.smoothstep(Math.hypot(...way), 2, 9);
        const ahead = facing(way[0] + near * .5 * (after[0] - PATH[next][0]), way[1] + near * .5 * (after[1] - PATH[next][1]));
        const off = Math.atan2(Math.sin(ahead - yaw), Math.cos(ahead - yaw));
        yaw += MathUtils.clamp(off * .055, -.034, .034);
      }
      const course = facing(way[0], way[1]) - yaw;
      return {
        yaw: yaw || last,
        pitch: .33 + .24 * turn(1.05, 1.4) - .98 * turn(1.6, 2.3) + .36 * turn(3, 4) + .1 * turn(6.8, 7.8) - .12 * turn(8.6, 9.6),
        move: swinging ? { x: 0, y: 1 } : { x: -Math.sin(course), y: Math.cos(course) },
        jump: time > .65 && time < 1.9,
        hook: (time > .9 && time < 1.97) || (next > 6 && position.x > -66),
      };
    };
  },
};
