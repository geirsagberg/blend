import { MathUtils } from "three";
import type { Tour } from ".";

const { clamp } = MathUtils;
/** Where Pim runs after the orchard line, as points on the map: over a crate, down the ramp and across to the ship. */
const WAY = [[-15.5, -422.5], [-14.9, -427.2], [-14.1, -431.5], [-14, -470], [-14, -520]];
/** Pim jumps for the crane here, swings out over the sea and back, and lets go for the quay. Times are in seconds from the jump. */
const CRANE = { from: -497.1, out: [-0.6, -0.86], turn: 0.46, back: [0.88, 0.43], reel: [0.12, 1.07], off: 2.46 };
/** Where Pim lands on the quay, and runs to from there. */
const [LANDING, PIER] = [[10, -486.6], [24, -484.6]];

export const harborTour: Tour = {
  start: [-20, 10.6, -371],
  length: 14.6,
  createBot() {
    let [leg, jumped, yaw, pitch, last] = [0, -1, -0.2, 0.3, 0];
    return ({ time, position: { x, z }, rope, grounded }) => {
      const line = z > -404;
      if (jumped < 0 && z < CRANE.from) jumped = time;
      const since = jumped < 0 ? -1 : time - jumped;
      while (!line && leg < WAY.length - 1 && z < WAY[leg][1]) leg++;
      const [endX, endZ] = grounded ? PIER : LANDING;
      const [dx, dz] = line ? [0.2, -1] : since < 0 ? [WAY[leg][0] - x, WAY[leg][1] - z] : since < CRANE.turn ? CRANE.out : since < CRANE.off ? CRANE.back : [endX - x, endZ - z];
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
        jump: since > CRANE.reel[0] && since < CRANE.reel[1],
        hook: (line && time > 0.1) || (since >= 0 && since < CRANE.off),
      };
    };
  },
};
