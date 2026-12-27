// Out through the gate in the orchard. One tour swings over on the ship, and the other dives, swings through the fork and comes up behind the nursery.
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";
import type { Player } from "../../movement/player";
import { BEAM, TRUNK } from "./graft-quay";

/** Up the path between the citrus beds. */
const start: Tour["start"] = [-94.5, 40, -7];
const NORTH: [number, number, number] = [-94.5, 42, -120];
const leap: Leg[] = [
  { look: [-94.5, 43, -60], until: (p) => p.position.z < -21 },
  { look: [-94.5, 44, -60], jump: true, until: (p) => !p.grounded },
];
/** How far Pim has swung past the hook, in radians. */
const past = ({ rope, position }: Player) => (rope ? Math.atan2(rope.point.z - position.z, rope.point.y - position.y - 1.64) : -1);

/** Lets the ship come closer for a while, and lets go `up` radians past it. */
export const onTheShip = (up = 0.6, wait = 0): Leg[] => [
  { look: [-101, 47, -34], run: false, until: (_, since) => since >= wait },
  ...leap,
  { look: [-92, 46, -34], hook: true, until: (p) => !!p.rope },
  { look: [-91, 42, -60], hook: true, until: (p) => past(p) > up },
  { look: [-92, 41, -58], until: (p) => p.grounded },
  { look: [-90, 41.5, -70], until: (p) => p.position.z < -59 },
  { look: [-86, 47, -76], run: false, until: () => false },
];
/** Lets go `up` radians past the beam and steers back onto the deck from behind. */
export const throughTheFork = (up = 1.1): Leg[] => [
  ...leap,
  { look: [TRUNK.x, BEAM.y, BEAM.z], until: (p) => p.position.y < 30.5 },
  { look: [TRUNK.x, BEAM.y - 3, -70], hook: true, until: (p) => !!p.rope },
  { look: [TRUNK.x, BEAM.y, -75], hook: true, until: (p) => past(p) > up },
  { look: NORTH, back: true, until: (p) => p.grounded },
  { look: [-94, 41, -110], run: false, until: () => false },
];

const tour = (legs: () => Leg[], length: number): Tour => ({ start, length, createBot: () => follow(legs(), 0, 0) });
export const graftQuay = tour(() => onTheShip(0.6, 3), 12);
export const underGraftQuay = tour(throughTheFork, 9);
