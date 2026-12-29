// In from the lower city, over the wall, under the pool on Pom's line, up to the balcony and across to the water.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";

const LEGS: Leg[] = [
  { look: [96, -18.6, -235.5], until: (p) => p.position.x > 87 },
  { look: [97.5, -20.5, -262], until: (p) => p.position.z < -243.87 },
  { look: [97.5, -20.5, -262], jump: true, until: (p) => p.position.z < -251 },
  { look: [101.5, -18, -290], until: (p) => p.position.z < -262 },
  { look: [101.5, -14.5, -285], jump: true, until: (_, since) => since > 0.2 },
  { look: [101.5, -14, -285], hook: true, until: (p) => !!p.rope && p.position.z < -281 && p.velocity.y > 5 },
  // Down on the far side, and around in one curve.
  { look: [103.5, -20, -302], until: (p) => p.grounded },
  { look: [104.5, -20, -270], until: (p) => p.position.z > -272 },
  { look: [108.5, -13, -262], jump: true, until: (_, since) => since > 0.2 },
  { look: [106, -13, -258], hook: true, until: (p) => !!p.rope && p.position.z > -266 && p.position.y > -17.8 && p.velocity.y > 3 },
  // Over the rail onto the outer half of the balcony, with the eyes already on the railway.
  { look: [114, -15, -264], until: (p, since) => p.position.x > 108.8 || since > 1 },
  { look: [88, 10, -280], until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], run: false, until: (p) => p.grounded },
  // From the balcony, a line on the railway's bridge carries Pim over the front of the pool.
  { look: [88, 10, -280], run: false, until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], jump: true, until: (_, since) => since > 0.2 },
  { look: [88, 10, -280], hook: true, until: (p) => !!p.rope && p.position.x < 96 },
  { look: [91.2, -10, -285], until: (p) => p.position.z < -279 },
  { look: [103, -12, -287], run: false, until: () => false },
];

export const baths: Tour = {
  start: [46, -24, -239.5],
  length: 20,
  createBot: () => follow(LEGS, -Math.PI / 2, 0.05),
};
