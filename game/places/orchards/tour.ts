import { MathUtils } from "three";
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";

/** Around the beds: north past the mast, between the shed and the back beds, and out through the gap in the railing. */
const PATH = [[-85, 11], [-89.4, 7], [-89.4, -3], [-86.6, -6.4], [-75, -6.4], [-70.4, -11.6], [-60, -18], [-29, -44], [-20, -90], [-18, -200]];

/** The yaw that faces a spot on the map. */
const facing = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export const orchards: Tour = {
  start: [-44, 33, -27],
  length: 11,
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
        hook: (time > .9 && time < 2.43) || (next > 6 && position.x > -66),
      };
    };
  },
};

/** Up the pier from the street, over the landing at the head of the drain, and on up to the beds. */
const CLIMB: Leg[] = [
  { look: [-72, -22, -14.365], until: (p) => p.position.x < -69.9 },
  { look: [-72, -21, -14.365], jump: true, until: (p) => !!p.climb },
  { look: [-130, 20, -14.365], until: (p) => !p.climb && p.grounded },
  // Turned away from the way in, which has no railing.
  { look: [-70, 27, -20], run: false, until: (_, since) => since > .4 },
  { look: [-66, 26, -15.4], run: false, until: (_, since) => since > .5 },
  { look: [-66, 26, -15.4], until: (p) => p.position.x > -67.9 },
  { look: [-67.2, 25.6, -18], until: (p) => p.position.z < -16.2 },
  { look: [-72, 27, -16.6], run: false, until: (_, since) => since > .5 },
  { look: [-72, 27, -16.6], jump: true, until: (p) => !!p.climb },
  { look: [-130, 48, -16.6], until: (p) => !p.climb && p.grounded },
  { look: [-84, 41, -6], until: () => false },
];
export const orchardsPier: Tour = { start: [-66.5, -23.9, -14.365], length: 25, createBot: () => follow(CLIMB, Math.PI / 2, 0) };

/** From beside the A-frame, over the railing, and under the crate of the cable way across to the landing. */
export const crateSwing: Tour = {
  start: [-72.3, 40, -2.3],
  length: 7,
  createBot() {
    let caught = 0;
    return ({ time, position, rope, grounded }) => {
      const turn = (from: number, to: number) => MathUtils.smoothstep(time, from, to);
      const running = time > 2.6;
      if (rope && !caught) caught = time;
      const held = caught ? time - caught : 0;
      return {
        yaw: -2.39 + .6 * turn(1.2, 2.4) + .15 * turn(3.4, 4.2),
        pitch: .24 + .1 * turn(3, 3.6) - .45 * turn(4.8, 5.8),
        move: { x: 0, y: running && !(caught && grounded && position.x > -48) ? 1 : 0 },
        jump: !caught && position.x > -69.8,
        hook: (!caught && position.x > -68) || (caught > 0 && held < 1.6),
      };
    };
  },
};
