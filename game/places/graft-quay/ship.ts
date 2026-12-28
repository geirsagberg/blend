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

// The deck loses 80 cm at each corner. A square on its point fills the cut up to the guard.
const bevel = (x: number, z: number, rail: boolean): ReturnType<typeof part> => {
  const at = rail ? .36 : 0;
  const box = part("steel", x * (6.2 + at), DECK.y + (rail ? .55 : -.17), z * (1.7 + at), 1.13, rail ? 1.1 : .34, rail ? .08 : 1.13);
  const turn = new Quaternion().setFromAxisAngle(UP, x * z * Math.PI / 4);
  return place => {
    const shape = box(place);
    shape.turn.multiply(turn);
    return shape;
  };
};

export const ship: Mover = {
  course,
  reach: 24,
  line: 12.5,
  propelled: true,
  grips: Array.from({ length: 11 }, (_, i) => new Vector3((i / 10 - 0.5) * 2 * (RAIL.half - 0.4), 0, 0)),
  shapes: [
    part("steel", 0, 0, 0, RAIL.half * 2, .19, .19),
    part("steel", 0, DECK.y - .17, 0, 12.4, .34, DECK.wide),
    part("steel", 0, DECK.y - .17, 0, DECK.long, .34, 3.4),
    part("steel", 6.37, DECK.y + .62, 0, .68, 1.24, 1.06),
    ...[-1, 1].flatMap(s => [
      part("steel", s * RAIL.half, .77, 0, .24, 1.54, .24),
      part("steel", s * RAIL.half, 1.7, 0, .35, .34, 3.56),
      part("steel", 0, 1.73, s * 1.72, 12, .3, .18),
      part("steel", 0, DECK.y + .55, s * 2.44, 12.4, 1.1, .08),
      part("steel", s * 6.94, DECK.y + .55, 0, .08, 1.1, 3.4),
      ...[-1, 1].flatMap(d => [bevel(s, d, false), bevel(s, d, true)]),
      part("steel", -7.52, 3.18, s * 2.48, .55, 1.68, 1.32),
    ]),
    ...TUBS.flatMap(x => [
      part("wood", x, DECK.y + TUB.high / 2, 0, TUB.wide, TUB.high, TUB.wide),
      part("wood", x, DECK.y + TUB.high + .48, 0, .3, .96, .3),
      part("steel", x, 8, 0, .2, .3, 5.24),
    ]),
    // Crossed boxes follow the taper of the envelope out to the nose and tail.
    ...[5, 8.5, 11, 12.8, 14, 14.5].flatMap((half, i, ends) => {
      const x = (half + (ends[i - 1] ?? 0)) / BAG.long;
      const diameter = 2 * BAG.radius * Math.sqrt(1 - x * x);
      return [0, 1, 2, 3].map(k => part("canvas", 0, BAG.y, 0, half * 2, diameter * .97, diameter * .32, k * Math.PI / 4));
    }),
  ],
};
