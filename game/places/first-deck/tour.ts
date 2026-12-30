// Through the lane and around the light well, up the keepers' tower, and down through the open middle of the chandelier to the street.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";
import { FEEL, type Player } from "../../movement/player";
import { GROUND } from "../../world/level";
import { GIRDER, TOWER, WALKWAY } from "./court";
import { CROWN, DECK } from "./kit";
import { RING, RINGS, WELL } from "./middle";
import { BATTENS, EDGE } from "./theater";

type Spot = [number, number, number];
const past = ({ position }: Player, [x, , z]: Spot, near: number) => Math.hypot(position.x - x, position.z - z) < near;
/** Runs from spot to spot on the floor. The eyes look ahead, not at the feet. */
const run = (spots: Spot[], near = 1.2): Leg[] => spots.map((spot) => ({ look: [spot[0], spot[1] + 1.5, spot[2]], until: (p) => past(p, spot, near) }));

/** The stairs, with a corner after each flight, then the gallery and the bridge. */
const corner = (i: number): Spot => [TOWER.x + [2.2, 2.2, -2.2, -2.2][i % 4], DECK + 2.4 * i, TOWER.z + [2.2, -2.2, -2.2, 2.2][i % 4]];
export const upTheTower: Leg[] = [
  ...run([[-7.9, DECK, -24.4], corner(0)], 0.7),
  ...run([1, 2, 3, 4, 5, 6, 7].map(corner), 0.55),
  ...run([[-8.4, WALKWAY, -25.7], [-GIRDER.x, WALKWAY, -20.6]], 0.6),
];

const ring = (i: number, seaward: number, aside = 0): Spot => [WELL.x + aside, RINGS[i] - 0.3, WELL.z - seaward * RING];
/** Whether Pim comes down on the square under the well if they let go now. */
const fallsOnSquare = ({ position, velocity }: Player) => {
  const falls = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * FEEL.gravity * (position.y - GROUND))) / FEEL.gravity;
  return Math.max(Math.abs(position.x + velocity.x * falls - WELL.x), Math.abs(position.z + velocity.z * falls - WELL.z)) < 5;
};
/** From the walkway to the floor of the street. Pim turns to the gap in the railing, steps off, and swings from the two lower ring beams, where the line stays under the hall. */
export const downTheWell: Leg[] = [
  ...run([[-GIRDER.x, WALKWAY, WELL.z - 1.7]], 0.5),
  { look: [0, 50, WELL.z], run: false, until: (_, since) => since > 1 },
  { look: [0, 50, WELL.z], until: (p) => !p.grounded },
  // Out of reach of the edge, Pim pulls back, so that they fall down the middle of the well.
  { look: [20, 40, WELL.z], run: false, until: (p) => p.position.y < WALKWAY - 3 },
  { look: [20, 40, WELL.z], back: true, until: (p) => p.velocity.x < 0.5 },
  { look: ring(1, 1), run: false, until: (p) => p.position.y < CATCH[0] },
  // The line bends around the lowest ring. Pim swings around it, and lets go once they come back in and down.
  { look: ring(1, 1), run: false, hook: true, until: (p) => !!p.rope?.taut && p.velocity.z > 2 && p.velocity.y < 0 && p.position.y < 17 },
  // On the way back in, Pim already looks across at the next ring.
  { look: ring(2, -1, -4.5), run: false, hook: true, until: (p) => p.position.z > WELL.z - 12 },
  { look: ring(2, -1, -4.5), run: false, until: (p) => p.position.y < CATCH[1] },
  { look: ring(2, -1, -4.5), run: false, hook: true, until: (p) => !!p.rope?.taut && p.velocity.z < 0 },
  { look: [0, GROUND, WELL.z], run: false, hook: true, until: fallsOnSquare },
  { look: [0, GROUND, WELL.z - 12], run: false, until: () => false },
];
/** How far down Pim is when they throw the line at each ring. */
const CATCH = [16, 9];

export const firstDeckTour: Tour = {
  start: [0, DECK, 30], length: 30,
  createBot: () => follow([
    { look: [0, DECK + 1.6, 0], until: (p) => p.position.z < 4.8 },
    { look: [2, DECK + 1.6, 0], jump: true, until: (p) => p.position.z < 2 },
    ...run([[6, DECK, -2.2], [8.8, DECK, -3.6], [10.2, DECK, -6.6], [10.8, DECK, -9.5], [11.2, DECK, -14], [9.8, DECK, -20], [4, DECK, -25], [-4, DECK, -24.2]]),
    ...upTheTower, ...downTheWell,
  ], 0, 0),
};

/** From the start inland into the Lift Court, past both landings and the open door of the winding house, and back among the goods. */
export const liftCourtTour: Tour = {
  start: [0, DECK, 30], length: 18,
  createBot: () => follow([
    ...run([[-1.4, DECK, 34.9], [-9.2, DECK, 40.2], [-14, DECK, 40.7], [-24.6, DECK, 45.6]]),
    { look: [-28.5, 53, 46], run: false, until: (_, since) => since > 1.4 },
    ...run([[-21.4, DECK, 46], [-16.4, DECK, 50.2]]),
    { look: [-16.4, DECK + 1.7, 60], until: (p) => p.position.z > 51.6 },
    { look: [-23, DECK + 1.5, 54.25], run: false, until: (_, since) => since > 1.6 },
    ...run([[-16.4, DECK, 59.4], [-19.5, DECK, 62], [-24.8, DECK, 62.6]]),
    { look: [-28, 52, 64], run: false, until: (_, since) => since > 1.4 },
    ...run([[-21.4, DECK, 66.8], [-12.4, DECK, 67.4], [-10.6, DECK, 63], [-10.4, DECK, 54], [-9.8, DECK, 46], [-8.9, DECK, 40.8]]),
    { look: [-4.4, DECK + 0.4, 40.4], run: false, until: () => false },
  ], Math.PI, 0),
};

/** The batten that hangs over the middle of the stage. */
const BATTEN: Spot = [0, BATTENS[1].y, BATTENS[1].z];
/** Down the seating and up onto the stage, a swing from a batten out over the edge, and one more from the main down into the steam. */
export const theaterTour: Tour = {
  start: [0, CROWN, -46], length: 9,
  createBot: () => follow([
    { look: [0, 38, -80], until: (p) => p.position.z < -77.4 },
    { look: [0, 40, -90], jump: true, until: (p) => p.position.z < -78.6 },
    { look: [0, 41, -95], until: (p) => p.grounded && p.position.z < -83 },
    { look: BATTEN, jump: true, until: (_, since) => since > 0.25 },
    { look: BATTEN, hook: true, until: (p) => !!p.rope },
    { look: [0, 41, -140], hook: true, until: (p) => p.position.z < BATTEN[2] - 3 && p.velocity.y > 0 },
    { look: [0, 37, -131], until: (p) => p.position.z < EDGE - 4 && p.target?.point.z === -131 && p.velocity.y < -12 },
    { look: [0, 37, -131], hook: true, until: (p) => !!p.rope },
    { look: [0, 20, -190], hook: true, until: (p) => p.position.z < -140 && p.velocity.y > 0 },
    { look: [0, 13, -190], until: () => false },
  ], 0, -0.2),
};
