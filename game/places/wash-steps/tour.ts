// Off the stage to the right. One tour swings from the hoist up into the garden and drops through its opening into the washrooms. Another falls further, to the arch of the covered walk, and swings out under the floor.
// A third walks through the washing area and up to the garden.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";
import { FLOOR, LANES, UP } from "./wash-steps";

/** The beam over Market Street, where both ways join the route again. */
const STREET_BEAM: [number, number, number] = [29, 14, -187.6];
const leap = (z = -119): Leg[] => [
  { look: [4, 39, -104], until: (p) => p.position.z < -102.2 },
  { look: [30, 30, z], jump: true, until: (p) => p.position.z < -104.8 },
];
/** Swings from the beam over the street, and lets go over it. */
const onward: Leg[] = [
  { look: STREET_BEAM, hook: true, until: (p, since) => since > 3 || (!!p.rope && p.position.z < -180) },
  { look: [14, -14, -230], until: () => false },
];

/** `release` is how many seconds Pim holds on to the hoist. */
export const intoTheWashrooms = (release = 1.1): Leg[] => [
  ...leap(-113.8),
  { look: [30, 25, -113.8], until: (p) => p.position.y < 21.3 },
  { look: [32, 18, -117.4], hook: true, until: (p) => !!p.rope },
  // The hall is too short to stop in after a swing like this. The line carries them up past the covered walk instead, and the speed goes into height.
  { look: [22, 20, -110], hook: true, until: (_, since) => since > release },
  { look: [39, 25, -128], until: (p, since) => p.position.z < -122.4 || (p.grounded && since > 0.3) || since > 4 },
  { look: [39.5, 25, -124], run: false, until: (p, since) => p.grounded || since > 3 },
  // Over the rail, and down through the opening before the roof of the washroom.
  { look: [39.5, 25.6, -133], until: (p) => p.position.z < -125.4 },
  { look: [39.5, 25, -133], jump: true, until: (p) => p.position.z < -127.4 },
  { look: [39.5, 14.6, -133], run: false, back: true, until: (p) => Math.hypot(p.velocity.x, p.velocity.z) < 3 || p.position.y < 14 },
  { look: [39.5, 14.6, -133], run: false, until: (p) => p.position.y < 17 },
  { look: [39.5, 14.6, -133], until: (p) => p.position.z < -133 },
  { look: [40.2, 14, -142], until: (p) => p.position.z < -137 },
  { look: [40, 14, -150], jump: true, until: (p) => p.position.z < -141.5 },
  { look: STREET_BEAM, until: (_, since) => since > 0.3 },
  ...onward,
];

/** `first` and `second` are how many seconds Pim holds on to the covered walk and to the beam under the floor. */
export const throughTheArch = (first = 0.53, second = 1): Leg[] => [
  ...leap(),
  { look: [32, 25, -118], until: (p) => p.position.y < 20 },
  // The near shoulder of the arch that opens the covered walk to the city.
  { look: [34.7, 19, -119.5], until: (p) => p.position.y < 10.9 },
  { look: [34.7, 19, -119.5], hook: true, until: (p) => !!p.rope },
  // They pull well to the left of the open bay at the back, so that the swing curves out through its middle and stays clear of the piers and the stair.
  { look: [-2.8, 9, -141], hook: true, until: (_, since) => since > first },
  // Until the pier beside them is out of the way of the next line, which would bend around it.
  { look: [24.5, 9, -141], until: (p, since) => p.position.x > 37.2 || since > 0.4 },
  { look: [24.5, 9, -141], hook: true, until: (p, since) => !!p.rope || since > 0.5 },
  { look: [21.1, 9, -141], hook: true, until: (_, since) => since > 0.45 },
  { look: STREET_BEAM, hook: true, until: (_, since) => since > second - 0.45 },
  { look: STREET_BEAM, until: (_, since) => since > 0.5 },
  ...onward,
];

const tour = (legs: Leg[], length = 9): Tour => ({ start: [2.4, 38, -83], length, createBot: () => follow(legs, -0.1, 0) });
export const washSteps = tour(intoTheWashrooms(), 13);
export const underWashSteps = tour(throughTheArch());

type Spot = [x: number, y: number, z: number];
/** Walks from spot to spot, and stops at each to look where to go next. */
export const walk = (spots: Spot[]): Leg[] => spots.flatMap(([x, y, z], i): Leg[] => {
  const above = ([x, y, z]: Spot): Spot => [x, y + 1.6, z];
  const there: Leg = { look: above([x, y, z]), until: (p) => Math.hypot(p.position.x - x, p.position.z - z) < 0.9 };
  return i < spots.length - 1 ? [there, { look: above(spots[i + 1]), run: false, until: (_, since) => since > 0.6 }] : [there, { ...there, run: false, until: () => false }];
});
/** Out along the landing over the city, through the small arch into the hall, in and out of the washroom, and up both flights to the garden. */
export const AROUND = {
  porch: [44, FLOOR, -119.5], corner: [39.5, FLOOR, -122.9], landing: [32, FLOOR, -123.2], arch: [33.3, FLOOR, -127.4], hall: [39.2, FLOOR, -128], bay: [39.5, FLOOR, -132], washroom: [39.5, FLOOR, -136.8],
  out: [39.5, FLOOR, -131.4], back: [39, FLOOR, -125.4], foot: [43, FLOOR, -125.4], turn: [43, UP.landing, -132.5], across: [LANES[1], UP.landing, -132.5], garden: [LANES[1], 25, -116.2],
} satisfies Record<string, Spot>;
export const aroundWashSteps: Tour = { start: AROUND.porch, length: 26, createBot: () => follow(walk(Object.values(AROUND).slice(1)), 1.2, 0) };
