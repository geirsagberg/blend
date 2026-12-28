// Through the lane and around the light well, up the keepers' tower, and down through the open middle of the chandelier to the street.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";
import type { Player } from "../../movement/player";
import { GROUND } from "../../world/level";
import { GIRDER, TOWER, WALKWAY } from "./court";
import { DECK } from "./kit";
import { RING, RINGS, WELL } from "./middle";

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

const ring = (i: number, seaward: number): Spot => [WELL.x, RINGS[i] - 0.3, WELL.z - seaward * RING];
/** From the walkway to the floor of the street. Pim turns to the gap in the railing, steps off, and swings from the two lower ring beams, where the line stays under the hall. */
export const downTheWell: Leg[] = [
  ...run([[-GIRDER.x, WALKWAY, WELL.z]], 0.5),
  { look: [0, 50, WELL.z], run: false, until: (_, since) => since > 1 },
  { look: [0, 50, WELL.z], until: (p) => p.position.x > -GIRDER.x + 0.6 },
  { look: ring(1, 1), run: false, until: (p) => p.position.y < CATCH[0] },
  { look: ring(1, 1), run: false, hook: true, until: (p) => !!p.rope?.taut && p.velocity.z > 2 },
  // On the way back in, Pim already looks across at the next ring.
  { look: ring(2, -1), run: false, hook: true, until: (p) => p.position.z > WELL.z - 8 },
  { look: ring(2, -1), run: false, until: (p) => p.position.y < CATCH[1] },
  { look: ring(2, -1), run: false, hook: true, until: (p) => !!p.rope?.taut && p.velocity.z < 0 },
  // They let go on the way back in once more, and drop onto the square under the well.
  { look: [0, GROUND, WELL.z], run: false, hook: true, until: (p) => p.velocity.z < -6 },
  { look: [0, GROUND, WELL.z - 12], run: false, until: () => false },
];
/** How far down Pim is when they throw the line at each ring. */
const CATCH = [17, 10];

export const firstDeckTour: Tour = {
  start: [0, DECK, 30], length: 27,
  createBot: () => follow([
    { look: [0, DECK + 1.6, 0], until: (p) => p.position.z < 4.8 },
    { look: [2, DECK + 1.6, 0], jump: true, until: (p) => p.position.z < 2 },
    ...run([[6, DECK, -2.2], [8.8, DECK, -3.6], [10.2, DECK, -6.6], [10.8, DECK, -9.5], [11.2, DECK, -14], [9.8, DECK, -20], [4, DECK, -25], [-4, DECK, -24.2]]),
    ...upTheTower, ...downTheWell,
  ], 0, 0),
};
