// The way down from the front door of a home on the hills: stone steps against the terrace, planned on the ground that each home happens to stand on.
import { Matrix4, Vector3 } from "three";
import type { Tools } from "./city";
import type { Box } from "./level";
import { matrixAt } from "./place";
import { leaning, part, railing } from "./shapes";

/** How wide the steps are and how deep a tread is, as in `models/hills.py`, and how high a step may be. */
const WIDE = 1.5;
const TREAD = 0.28;
const RISE = [0.13, 0.21];
/** The most steps without a landing. */
const LONGEST = 13;
/** How long the slab at the foot is. The slope runs up over one side of it. */
const FOOT = 0.7;
/** A drop higher than this gets a railing. */
const GUARD = 1;

/** Along the front of the home from the middle of its gate, and out from the terrace. */
type Way = readonly [along: number, out: number];
const [LEFT, RIGHT, OUT]: Way[] = [[-1, 0], [1, 0], [0, 1]];
/** A length of the way down, from the middle of its upper edge. A flight has `steps` treads, each lower than the last. The rest are level. */
type Stretch = { kind: "flight" | "landing" | "foot"; from: Way; way: Way; long: number; steps: number; top: number };
type Steps = { base: Matrix4; turn: number; rise: number; stretches: Stretch[] };
/** A home on its terrace, in meters: where its door is, and how far the terrace reaches out and to each side. */
export type Terrace = { x: number; y: number; z: number; turn: number; door: number; wall: number; end: number };
type LandAt = (x: number, z: number) => number;
/** Pim slides on ground that rises more than this for every meter. */
const STEEP = 0.98;

/** The spot `t` meters down a stretch and `side` meters off its middle. */
const spotOn = ({ from, way }: Pick<Stretch, "from" | "way">, t: number, side = 0): Way => [from[0] + way[0] * t - way[1] * side, from[1] + way[1] * t + way[0] * side];
const isBack = (a: Way, b: Way) => a[0] === -b[0] && a[1] === -b[1];

type Route = [way: Way, steps: number][];
/** Straight out through the gate, or from a landing outside it, in one flight or two. */
const WAYS: [Way, Way?][] = [[OUT], [LEFT], [RIGHT], [LEFT, LEFT], [RIGHT, RIGHT], [LEFT, OUT], [RIGHT, OUT], [LEFT, RIGHT], [RIGHT, LEFT], [OUT, LEFT], [OUT, RIGHT], [OUT, OUT]];

/** Lays a route out from the middle of the gate. Tops are counted in steps. */
function trace(route: Route) {
  const stretches: Stretch[] = [];
  let [from, top]: [Way, number] = [[0, 0], 0];
  const add = (kind: Stretch["kind"], way: Way, long: number, steps = 0) => {
    stretches.push({ kind, from, way, long, steps, top });
    from = spotOn({ from, way }, long);
    top += steps;
  };
  /** A landing. The next stretch leaves from the middle of one of its sides, or beside the last flight when it goes back. */
  const land = (way: Way, next: Way) => {
    let middle = spotOn({ from, way }, WIDE / 2);
    add("landing", way, WIDE);
    if (isBack(way, next)) {
      from = spotOn({ from: middle, way: OUT }, WIDE / 2);
      middle = spotOn({ from: middle, way: OUT }, WIDE);
      add("landing", OUT, WIDE);
    }
    from = spotOn({ from: middle, way: next }, WIDE / 2);
  };
  if (route[0][0] !== OUT) land(OUT, route[0][0]);
  route.forEach(([way, steps], i) => {
    if (i) land(route[i - 1][0], way);
    // The last step of a flight is the edge of the landing or the slab after it.
    if (steps > 1) add("flight", way, (steps - 1) * TREAD, steps - 1);
    top++;
    if (i === route.length - 1) add("foot", way, FOOT);
  });
  return { stretches, count: top, cost: top + stretches.length * 2 };
}
/** Every way down there is, those with the fewest steps and landings first. */
const ROUTES = WAYS.flatMap(([a, b]) => Array.from({ length: LONGEST - 1 }, (_, n) => n + 2).flatMap((n): Route[] =>
  b ? Array.from({ length: LONGEST - 2 }, (_, m) => [[a, n], [b, m + 3]]) : [[[a, n]]])).map(trace).sort((a, b) => a.cost - b.cost);

const at = new Vector3();
/** Whether a spot lies in a solid box. */
const isIn = ({ center, half, turn }: Box, spot: Vector3) => {
  const { x, y, z } = at.copy(spot).sub(center).applyQuaternion(turn.clone().invert());
  return Math.abs(x) < half.x && Math.abs(y) < half.y && Math.abs(z) < half.z;
};
/** How high the land is around a home, seen from its terrace. */
const groundBy = (base: Matrix4, landAt: LandAt) => ([along, out]: Way) => {
  const spot = new Vector3(along, 0, out).applyMatrix4(base);
  return landAt(spot.x, spot.z) - spot.y;
};

/** The easiest way down from the gate to ground that Pim can walk on, if there is one. */
export function planSteps(home: Terrace, landAt: LandAt, solid: Box[]): Steps | undefined {
  const base = matrixAt(home).multiply(new Matrix4().makeTranslation(home.door, 0, home.wall));
  const ground = groundBy(base, landAt);
  const close = solid.filter(({ center, half }) => Math.hypot(center.x - home.x, center.z - home.z) < Math.hypot(half.x, half.z) + 14);
  const isBlocked = ([along, out]: Way, top: number) => [0.3, 1, 1.7].some((up) => {
    const spot = new Vector3(along, top + up, out).applyMatrix4(base);
    return close.some((box) => isIn(box, spot));
  });
  let [best, least]: [Steps | undefined, number] = [undefined, Number.POSITIVE_INFINITY];
  for (const { stretches, count, cost: work } of ROUTES) {
    if (work >= least) break;
    const foot = stretches[stretches.length - 1];
    const drop = -ground(spotOn(foot, FOOT / 2));
    const rise = drop / count;
    if (!(rise >= RISE[0] && rise <= RISE[1])) continue;
    // From the slab Pim walks out onto the slope.
    const beyond = spotOn(foot, FOOT + 0.35);
    const rest = ground(beyond) + drop;
    const isSteep = (spot: Way) => Math.hypot(...[LEFT, OUT].map((way) => ground(spotOn({ from: spot, way }, 0.05)) - ground(spotOn({ from: spot, way }, -0.05)))) / 0.1 > STEEP;
    if (!(rest > -0.33 && rest < 0.7) || [0.1, 0.35, 0.6].some((t) => [-0.35, 0, 0.35].some((side) => isSteep(spotOn(foot, FOOT + t, side)))) || isBlocked(beyond, Math.max(0, rest) - drop)) continue;
    let cost = work;
    const fits = stretches.every(({ kind, from, way, long, steps, top }) => {
      const count = Math.max(steps, 2);
      for (let i = 0; i < count; i++) for (const side of [-0.45, 0, 0.45]) {
        const spot = spotOn({ from, way }, ((i + 0.5) / count) * long, side * WIDE);
        const level = -(top + (steps ? i + 1 : 0)) * rise;
        const over = level - ground(spot);
        // Earth may lie against the uphill side, but the middle stays free.
        const buried = kind === "foot" ? (side ? 0.85 : 0.3) : side ? 0.5 : 0.05;
        if (!(over > -buried) || isBlocked(spot, level)) return false;
        cost += Math.max(0, over - 0.3) * 0.25;
      }
      return true;
    });
    if (fits && cost < least) [best, least] = [{ base, turn: home.turn, rise, stretches: stretches.map((stretch) => ({ ...stretch, top: -stretch.top * rise })) }, cost];
  }
  return best;
}

/** Whether earth covers the terrace before the door, and how deep. */
export function earthAtDoor(home: Terrace, landAt: LandAt) {
  const ground = groundBy(matrixAt(home), landAt);
  return Math.max(0, ...[-0.6, 0, 0.6].flatMap((side) => [0.1, 0.6, 1.1].map((out) => ground([home.door + side, out]))));
}

/** The spots along the middle of the steps, and the slope at the foot. */
export const spotsAlong = ({ base, stretches }: Steps) => stretches.flatMap(({ kind, from, way, long }) =>
  Array.from({ length: Math.ceil(long / 0.6) + (kind === "foot" ? 2 : 0) }, (_, i) => {
    const [along, out] = spotOn({ from, way }, i * 0.6);
    return new Vector3(along, 0, out).applyMatrix4(base);
  }));

/** Builds the steps: worn treads and flags on dry stone that goes down into the hill, and iron railings along the high sides. */
export function laySteps({ base, turn, rise, stretches }: Steps, { door, wall, end }: Terrace, { build, trim, put, solid }: Pick<Tools, "build" | "trim" | "put" | "solid">, landAt: LandAt) {
  const ground = groundBy(base, landAt);
  const levelOn = ({ steps, top }: Stretch, t: number) => (steps ? top - (Math.min(steps - 1, Math.max(0, Math.floor(t / TREAD))) + 1) * rise : top);
  /** What there is to stand on beside the steps: the slope, the terrace or another stretch. */
  const floorBeside = (spot: Way) => {
    let floor = ground(spot);
    if (Math.abs(spot[0] + door) < end && spot[1] < 0 && spot[1] > -wall) floor = Math.max(floor, 0);
    for (const stretch of stretches) {
      const { from, way, long } = stretch;
      const [along, out] = [spot[0] - from[0], spot[1] - from[1]];
      const [t, side] = [along * way[0] + out * way[1], out * way[0] - along * way[1]];
      if (t > 0 && t < long && Math.abs(side) < WIDE / 2) floor = Math.max(floor, levelOn(stretch, t));
    }
    return floor;
  };
  const posts: Vector3[] = [];
  /** A railing from one spot to another, each with its height, on posts at all of them. At the gate it ends inside the stone gatepost instead. */
  const guard = (line: [Way, number][], atGate = false) => {
    const spots = line.map(([[along, out], y]) => new Vector3(along, y, out));
    const [from, to] = [spots[0], spots[spots.length - 1]];
    const wall = railing("homes_iron", [from.x, from.y, -from.z], [to.x, to.y, -to.z], 1.1)(base);
    solid.push(wall);
    const middle = from.clone().lerp(to, 0.5).applyMatrix4(base);
    for (const [high, thick] of [[1.08, 0.05], [0.56, 0.028]]) trim("homes_iron", { ...wall, center: middle.clone().setY(middle.y + high), half: new Vector3(thick / 2, thick / 2, wall.half.z + 0.02) });
    for (const spot of atGate ? spots.slice(1) : spots) if (posts.every((post) => post.distanceTo(spot) > 0.1)) {
      posts.push(spot);
      const { x, y, z } = spot.clone().applyMatrix4(base);
      put("hill-post", { x, y, z, turn });
    }
  };

  for (const stretch of stretches) {
    const { kind, from, way, long, steps, top } = stretch;
    const facing = Math.atan2(way[0], way[1]);
    /** Dry stone under a length of the stretch, from just below its top down into the hill. */
    const stone = (t0: number, t1: number, level: number) => {
      const low = Math.min(...[t0, t1].flatMap((t) => [-0.5, 0, 0.5].map((side) => ground(spotOn(stretch, t, side * WIDE)))));
      const [high, foot] = [level - 0.1, Math.min(low, level - 0.3) - 0.4];
      const [along, out] = spotOn(stretch, (t0 + t1) / 2);
      build("drystone", part("drystone", 0, 0, 0, WIDE, high - foot, t1 - t0)(base.clone().multiply(matrixAt({ x: along, y: (high + foot) / 2, z: out, turn: facing }))));
    };
    const lay = (name: string, t: number, level: number) => {
      const [along, out] = spotOn(stretch, t);
      const { x, y, z } = new Vector3(along, level, out).applyMatrix4(base);
      put(name, { x, y, z, turn: turn + facing });
    };
    if (steps) {
      for (let i = 0; i < steps; i++) {
        const level = levelOn(stretch, (i + 0.5) * TREAD);
        lay(`hill-tread-${Math.abs(Math.round(from[0] * 7 + top * 5) + i * 2) % 3}`, (i + 0.5) * TREAD, level);
        stone(i * TREAD, (i + 1) * TREAD, level);
      }
      // Pim runs on one slope through the middles of the treads.
      const edge = (t: number, y: number) => [-0.5, 0.5].map((side) => {
        const [along, out] = spotOn(stretch, t, side * WIDE);
        return [along, y, -out];
      });
      solid.push(leaning("stair", edge(long + TREAD / 2, top - (steps + 1) * rise), edge(-TREAD / 2, top), 0.3)(base));
    } else {
      lay(kind === "foot" ? "hill-foot" : "hill-landing", long / 2, top);
      stone(0, long, top);
      const [along, out] = spotOn(stretch, long / 2);
      solid.push(part("slab", 0, -0.1, 0, WIDE, 0.2, long)(base.clone().multiply(matrixAt({ x: along, y: top, z: out, turn: facing }))));
    }
    if (kind === "foot") continue;
    const isHigh = (spots: [t: number, side: number, near: number][]) => spots.some(([t, side, on]) => levelOn(stretch, on) - floorBeside(spotOn(stretch, t, side)) > GUARD);
    const halves = [0.05, 0.25, 0.5, 0.75, 0.95].map((share) => share * long);
    const inset = WIDE / 2 - 0.06;
    // On a flight the railing runs from the landing above to the one below, with a post on every fourth tread.
    const between = Math.max(0, Math.round(steps / 4) - 1);
    const treads = Array.from({ length: between }, (_, i) => Math.round(((i + 1) * steps) / (between + 1)));
    const ends = steps ? [-0.06, ...treads.map((i) => (i + 0.5) * TREAD), long + 0.06] : [0.06, long - 0.06];
    const atGate = stretch === stretches[0];
    // At the gate the railing starts lower, so that it meets the gatepost under its coping.
    const levelAt = (t: number) => ((t < 0 && !atGate) || !steps ? top : t > long ? top - (steps + 1) * rise : levelOn(stretch, t));
    for (const side of [-1, 1]) if (isHigh(halves.map((t) => [t, side * (WIDE / 2 + 0.2), t]))) guard(ends.map((t) => [spotOn(stretch, t, side * inset), levelAt(t)]), atGate);
    if (!steps && isHigh([-0.4, 0, 0.4].map((side) => [long + 0.2, side * WIDE, long]))) guard([[spotOn(stretch, long - 0.06, -inset), top], [spotOn(stretch, long - 0.06, inset), top]]);
  }
}
