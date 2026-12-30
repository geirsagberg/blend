// Out over the street under a solar sail: Pom takes its lowest rib, Pim lets go on the way up, and the next beam is within reach.
import type { Tour } from ".";
import { type Leg, follow } from "./legs";

const NEXT: Leg["look"] = [41.6, 38, -116];
export const sailSwing: Tour = {
  start: [79.48, 16.33, 17.2], length: 6.8,
  createBot: () => follow([
    { look: [69, 40, -12.4], hook: true, until: (p, since) => !!p.rope && since > 0.6 },
    { look: [48, 6, -60], hook: true, until: (p) => p.position.z < -37 },
    { look: NEXT, until: (_, since) => since > 0.7 },
    { look: NEXT, hook: true, until: (p, since) => since > 0.5 && !!p.rope && p.position.z < p.rope.point.z - 12 },
    { look: [41.6, 0, -220], until: () => false },
  ], 0.336, 0.533),
};
