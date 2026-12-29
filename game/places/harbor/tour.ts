import { MathUtils } from "three";
import type { Tour } from "../../capture/tours";

const { clamp } = MathUtils;
/** Where Pim runs after the orchard line, as points on the map: over a crate, down the ramp and across to the ship. */
const WAY = [[-15.5, -422.5], [-14.9, -427.2], [-14.1, -431.5], [-14, -450], [-14, -490]];
/** Pim jumps for the crane here, swings out over the sea and back, and lets go for the quay. Times are in seconds from the jump. */
const CRANE = { from: -461.59, out: [-0.17, -0.78], turn: 0.79, back: [2.34, 0.74], off: 2.76 };
/** Pim lands on the pier with the head already turned this way, and runs on. */
const PIER = [60, -449.5];

export const harborTour: Tour = {
  start: [-20, 10.6, -371],
  length: 14.4,
  createBot() {
    let [leg, jumped, yaw, pitch, last] = [0, -1, -0.2, 0.3, 0];
    return ({ time, position: { x, z }, rope }) => {
      const line = z > -404;
      if (jumped < 0 && z < CRANE.from) jumped = time;
      const since = jumped < 0 ? -1 : time - jumped;
      while (!line && leg < WAY.length - 1 && z < WAY[leg][1]) leg++;
      const [dx, dz] = line ? [0.2, -1] : since < 0 ? [WAY[leg][0] - x, WAY[leg][1] - z] : since < CRANE.turn ? CRANE.out : since < CRANE.off ? CRANE.back : [PIER[0] - x, PIER[1] - z];
      // The head turns smoothly to where Pim is going, while the feet and the swing answer at once.
      const passed = time - last;
      last = time;
      const ahead = Math.atan2(-dx, -dz);
      const off = Math.atan2(Math.sin(ahead - yaw), Math.cos(ahead - yaw));
      yaw += off * Math.min(1, passed * 5);
      const wanted = line ? (rope ? -0.12 : 0.3) : since < 0 ? (z < CRANE.from + 9 ? 0.4 : -0.12) : since < 0.4 ? 0.4 : since < CRANE.off ? -0.1 : -0.35;
      pitch += (wanted - pitch) * Math.min(1, passed * 5);
      const far = Math.hypot(dx, dz);
      const push = clamp(far, 0, 1);
      const turned = ahead - yaw;
      return {
        yaw,
        pitch,
        move: { x: -Math.sin(turned) * push, y: Math.cos(turned) * push },
        // Over the wall of the fruit house.
        jump: z < -424.1 && z > -426,
        hook: (line && time > 0.1) || (since >= 0 && since < CRANE.off),
      };
    };
  },
};

/** A walk over the sand from the houses to the water and back, to hear the sea come and go. */
const SAND = [[-62, -432], [-75, -465]];

export const shoreTour: Tour = {
  start: [-62, -23, -432],
  length: 15,
  createBot() {
    let [goal, yaw] = [1, 0.37];
    return ({ position: { x, z } }) => {
      const to = () => [SAND[goal][0] - x, SAND[goal][1] - z];
      if (goal && Math.hypot(...to()) < 1) goal = 0;
      const [dx, dz] = to();
      const ahead = Math.atan2(-dx, -dz);
      yaw += Math.atan2(Math.sin(ahead - yaw), Math.cos(ahead - yaw)) * 0.03;
      const push = 0.55 * Math.min(1, Math.hypot(dx, dz));
      return { yaw, pitch: -0.05, move: { x: -Math.sin(ahead - yaw) * push, y: Math.cos(ahead - yaw) * push }, jump: false, hook: false };
    };
  },
};
