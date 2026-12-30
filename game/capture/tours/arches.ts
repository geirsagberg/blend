// Two short looks at the arches from below: along the street under the middle of the First Deck, and out through the open half of the arch at (52, -26).
import type { Tour } from ".";
import { GROUND } from "../../world/level";
import { follow } from "./legs";

export const underArches: Tour = {
  start: [6.6, GROUND, 30], length: 9,
  createBot: () => follow([
    { look: [6.6, GROUND + 9, 0], until: (p) => p.position.z < 14 },
    { look: [5.5, GROUND + 24, -12], until: (p) => p.position.z < 3 },
    { look: [1, 14, -14], until: (p) => p.position.z < -5.5 },
    { look: [7, 24, -19], run: false, until: (_, since) => since > 1.6 },
    { look: [8.6, GROUND + 4, -24], until: (p) => p.position.z < -23 },
    { look: [9, GROUND + 9, -50], until: () => false },
  ], 0, 0.3),
};

export const archSwing: Tour = {
  start: [47, 8, -13], length: 3.4,
  createBot: () => follow([
    { look: [50, 11.8, -20.7], hook: true, until: (p) => p.position.z < -23.5 },
    { look: [50, 9, -80], until: () => false },
  ], -0.3, 0.3),
};
