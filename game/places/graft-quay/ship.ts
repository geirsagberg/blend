// The freight airship: its course around the nursery, its solid parts and the rail that Pom catches.
import { Quaternion, Vector3 } from "three";
import { part } from "../../world/shapes";
import type { Mover } from "../place";

/** The loop on the map. The ship flies east through the gap along `gap`, turns in front of the fog comb and comes back around the nursery. */
const LOOP = { west: -130, east: -78, gap: -34, back: -76, round: 14 };
/** The height of the grab rail, which is the middle of the ship. */
export const RAIL = { y: 48, half: 5.5 };
/** Meters per second in the gap and on the way back, and where the gap begins and ends. */
const PACE = { slow: 2.2, fast: 4.5, from: -116, to: -84 };
/** Where on the loop it starts: just west of the gate, coming closer. */
const START = -112;

const { west, east, gap, back, round } = LOOP;
/** Straight sides and quarter circles, each given by its length and where the ship is on it, from 0 to 1. */
const corner = (x: number, z: number, from: number) => ({ long: (Math.PI / 2) * round, at: (t: number): [number, number] => [x + round * Math.sin(from + (t * Math.PI) / 2), z + round * Math.cos(from + (t * Math.PI) / 2)] });
const side = (x0: number, z0: number, x1: number, z1: number) => ({ long: Math.hypot(x1 - x0, z1 - z0), at: (t: number): [number, number] => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t] });
const LEGS = [
  side(west + round, gap, east - round, gap), corner(east - round, gap - round, 0),
  side(east, gap - round, east, back + round), corner(east - round, back + round, Math.PI / 2),
  side(east - round, back, west + round, back), corner(west + round, back + round, Math.PI),
  side(west, back + round, west, gap - round), corner(west + round, gap - round, Math.PI * 1.5),
];
const LENGTH = LEGS.reduce((sum, { long }) => sum + long, 0);
function onLoop(along: number): [number, number] {
  let left = ((along % LENGTH) + LENGTH) % LENGTH;
  for (const { long, at } of LEGS) {
    if (left < long) return at(left / long);
    left -= long;
  }
  return LEGS[0].at(0);
}

// How long the ship takes to every spot on its loop, since it slows down in the gap.
const STEPS = 800;
const ease = (t: number) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };
const paceAt = (along: number) => {
  const [x, z] = onLoop(along);
  const away = Math.max(PACE.from - x, x - PACE.to, 0) + Math.abs(z - gap);
  return PACE.slow + (PACE.fast - PACE.slow) * ease(away / 16);
};
const TIMES = [0];
for (let i = 0; i < STEPS; i++) TIMES.push(TIMES[i] + LENGTH / STEPS / paceAt(((i + 0.5) / STEPS) * LENGTH));
/** Seconds for one round. */
export const ROUND = TIMES[STEPS];
const alongAt = (time: number) => {
  const t = ((time % ROUND) + ROUND) % ROUND;
  let [low, high] = [0, STEPS];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (TIMES[middle] <= t) low = middle;
    else high = middle;
  }
  return ((low + (t - TIMES[low]) / (TIMES[high] - TIMES[low])) / STEPS) * LENGTH;
};
const HEAD_START = TIMES[Math.round(((START - west - round) / LENGTH) * STEPS)];

const UP = new Vector3(0, 1, 0);
/** Long as it is, it turns with its nose and its tail on the loop, and it bobs a little. Its bow points along its own x axis. */
export function course(time: number, position: Vector3, turn: Quaternion) {
  const along = alongAt(time + HEAD_START);
  const [x, z] = onLoop(along);
  const [[ax, az], [bx, bz]] = [onLoop(along - 7), onLoop(along + 7)];
  position.set(x, RAIL.y + 0.12 * Math.sin(time * 0.5), z);
  turn.setFromAxisAngle(UP, Math.atan2(az - bz, bx - ax));
}

/** The red deck: how high its floor is over the rail, how long and wide. */
export const DECK = { y: 2.2, long: 14, wide: 5 };
/** The gasbag: how high its middle is over the rail, how long, and its radius. */
export const BAG = { y: 14.2, long: 29, radius: 5.4 };
/** The middles of the tubs along the deck, and how big one is. */
export const TUBS = [-4.2, 0, 4.2];
export const TUB = { wide: 2, high: 1.3 };

export const ship: Mover = {
  course,
  reach: 24,
  line: 11,
  propelled: true,
  grips: Array.from({ length: 11 }, (_, i) => new Vector3((i / 10 - 0.5) * 2 * (RAIL.half - 0.4), 0, 0)),
  shapes: [
    part("steel", 0, 0, 0, RAIL.half * 2, 0.14, 0.14),
    part("steel", 0, DECK.y - 0.3, 0, DECK.long, 0.6, DECK.wide),
    ...[-1, 1].flatMap((s) => [
      part("steel", 0, DECK.y + 0.55, s * (DECK.wide / 2 - 0.05), DECK.long, 1.1, 0.08),
      part("steel", s * (DECK.long / 2 - 0.05), DECK.y + 0.55, 0, 0.08, 1.1, DECK.wide),
    ]),
    ...TUBS.map((x) => part("wood", x, DECK.y + TUB.high / 2, 0, TUB.wide, TUB.high, TUB.wide)),
    // Three boxes in each other come close to the round bag.
    part("canvas", 0, BAG.y, 0, BAG.long * 0.8, BAG.radius * 1.2, BAG.radius * 1.2),
    part("canvas", 0, BAG.y, 0, BAG.long * 0.55, BAG.radius * 1.9, BAG.radius * 0.9),
    part("canvas", 0, BAG.y, 0, BAG.long * 0.55, BAG.radius * 0.9, BAG.radius * 1.9),
  ],
};
