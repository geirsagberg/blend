// Out through the gate in the orchard. One tour swings over on the ship, and the other dives, swings through the fork and comes up behind the nursery.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";
import type { Player } from "../../movement/player";
import { BEAM, TRUNK } from "./graft-quay";

/** Up the path between the citrus beds. */
const start: Tour["start"] = [-94.5, 40, -7];
const leap: Leg[] = [
  { look: [-94.5, 43, -60], until: (p) => p.position.z < -21 },
  { look: [-94.5, 44, -60], jump: true, until: (p) => !p.grounded },
];
/** How far Pim has swung past the hook, in radians. */
const past = ({ rope, position }: Player) => (rope ? Math.atan2(rope.point.z - position.z, rope.point.y - position.y - 1.64) : -1);

/** The bench and the sail, the trees along the rail, and the ship that goes on without Pim. */
const lookAround: Leg[] = [
  { look: [-86, 44, -57], run: false, until: (_, since) => since > 1.6 },
  { look: [-101.7, 42, -51], run: false, until: (_, since) => since > 1.6 },
  { look: [-92, 52, -34], run: false, until: () => false },
];
/** Lets the ship come closer for a while, and lets go `up` radians past it. */
export const onTheShip = (up = 0.3, wait = 0): Leg[] => [
  { look: [-101, 47, -34], run: false, until: (_, since) => since >= wait },
  ...leap,
  { look: [-92, 46, -34], hook: true, until: (p) => !!p.rope },
  { look: [-91, 42, -60], hook: true, until: (p) => past(p) > up },
  { look: [-92, 41, -58], until: (p) => p.grounded },
  { look: [-93, 41.5, -70], until: (p) => p.position.z < -52 },
  ...lookAround,
];
/** Lets go `up` radians past the beam, turns around in the air and lands on the deck from behind. */
export const throughTheFork = (up = 1.1): Leg[] => [
  ...leap,
  { look: [TRUNK.x, BEAM.y, BEAM.z], until: (p) => p.position.y < 30.5 },
  { look: [TRUNK.x, BEAM.y - 3, -70], hook: true, until: (p) => !!p.rope },
  { look: [TRUNK.x, BEAM.y, -75], hook: true, until: (p) => past(p) > up },
  { look: [-95, 40, -44], run: false, until: (_, since) => since > 0.3 },
  { look: [-95, 40, -44], until: (p) => p.grounded },
  { look: [-95, 41.5, -36], until: (p) => p.position.z > -51 },
  ...lookAround,
];

const tour = (legs: () => Leg[], length: number): Tour => ({ start, length, createBot: () => follow(legs(), 0, 0) });
export const graftQuay = tour(() => onTheShip(0.3, 2), 13);
export const underGraftQuay = tour(throughTheFork, 11);
