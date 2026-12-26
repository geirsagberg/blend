import { MathUtils } from "three";
import { at, bearing } from "../../world/places/fan-works";
import type { Tour } from ".";

const { clamp, smoothstep } = MathUtils;
export const fanTour: Tour = {
  start: at(-5, -22.24, 15).toArray(),
  length: 13,
  createBot() {
    return ({ time }) => {
      const t = time - 1.5;
      const aim = smoothstep(t, -.68, 0);
      const swing = clamp((t - .55) * 1.7, 0, 1);
      const gallery = smoothstep(t, 1.89, 2.34);
      const ramp = smoothstep(t, 3.94, 4.32);
      const landing = smoothstep(t, 6.47, 6.87);
      const cliff = smoothstep(t, 6.92, 7.30);
      const duct = smoothstep(t, 8.92, 9.26);
      const glance = .48 * smoothstep(t, 9.26, 9.96) + .67 * smoothstep(t, 10.67, 11.48);
      const run = t >= 0 && t < 10.79;
      return {
        yaw: bearing - Math.PI / 2 + 1.06 - .32 * aim - 1.1 * swing - 1.222 * gallery + 1.582 * ramp + Math.PI / 2 * (landing + cliff - duct) + glance,
        pitch: .119 + .411 * aim - .81 * swing + .22 * smoothstep(t, 1.45, 2.45) + .38 * (ramp - landing) - .11 * duct + .17 * smoothstep(t, 10.25, 11.5),
        move: { x: run ? Math.sin(glance) : 0, y: run ? Math.cos(glance) : 0 },
        jump: (t > .2 && t < .94) || (t > 9.76 && t < 9.86),
        hook: t >= 0 && t < 1.13,
      };
    };
  },
};
