// Off the stage to the right. One tour swings from the hoist into the washrooms, and the other falls further, to the truss and through the arch below.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";

/** The beam over Market Street, where both ways join the route again. */
const STREET_BEAM: [number, number, number] = [29, 14, -187.6];
const leap: Leg[] = [
  { look: [4, 39, -104], until: (p) => p.position.z < -102.2 },
  { look: [30, 30, -119], jump: true, until: (p) => p.position.z < -104.8 },
];
/** Swings from the beam over the street, and lets go over it. */
const onward: Leg[] = [
  { look: STREET_BEAM, hook: true, until: (p, since) => since > 3 || (!!p.rope && p.position.z < -180) },
  { look: [14, -14, -230], until: () => false },
];

/** `release` is how many seconds Pim holds on to the hoist. */
export const intoTheWashrooms = (release = 0.36): Leg[] => [
  ...leap,
  { look: [35, 16, -122], until: (p) => p.position.y < 22 },
  { look: [35, 16, -122], hook: true, until: (p) => !!p.rope },
  { look: [40, 13, -126], hook: true, until: (_, since) => since > release },
  { look: [42, 14, -139], until: (p) => p.position.z < -137 },
  { look: [40, 14, -150], jump: true, until: (p) => p.position.z < -141.5 },
  { look: STREET_BEAM, until: (_, since) => since > 0.3 },
  ...onward,
];

/** Left of the arch, so that the swing curves out through its middle and stays clear of the stair. */
const ARCH: [number, number, number] = [25, 9, -141];
const TRUSS: [number, number, number] = [31, 19.4, -116.4];
/** `first` and `second` are how many seconds Pim holds on to the truss and to the beam under the floor. */
export const throughTheArch = (first = 0.55, second = 0.6): Leg[] => [
  ...leap,
  { look: [32, 25, -118], until: (p) => p.position.y < 20 },
  { look: TRUSS, until: (p) => p.position.y < 14 },
  { look: TRUSS, hook: true, until: (p) => !!p.rope },
  { look: ARCH, hook: true, until: (_, since) => since > first },
  // Until the pier beside them is out of the way of the next line, which would bend around it.
  { look: ARCH, until: (p, since) => p.position.x > 38 || since > 0.5 },
  { look: ARCH, hook: true, until: (p, since) => !!p.rope || since > 0.5 },
  { look: ARCH, hook: true, until: (_, since) => since > 0.45 },
  { look: STREET_BEAM, hook: true, until: (_, since) => since > second - 0.45 },
  { look: STREET_BEAM, until: (_, since) => since > 0.5 },
  ...onward,
];

const tour = (legs: Leg[]): Tour => ({ start: [2.4, 38, -83], length: 9, createBot: () => follow(legs, -0.1, 0) });
export const washSteps = tour(intoTheWashrooms());
export const underWashSteps = tour(throughTheArch());
