// Bends the line around the edges of the boxes that it sweeps over.
import { Quaternion, Vector3 } from "three";
import type { Box } from "../world/level";
import { HILL, near, solids } from "../world/solids";

/** `edge` points along the edge, signed so that a line bent around it turns the positive way. A bend that has come off its edge has `box` -1, until the line has pulled it straight. */
export type Bend = { point: Vector3; edge: Vector3; box: number };
/** `laid` is how much line lies between the hook and the last bend, `hand` is where the hand was a step ago, and the line may touch the boxes in `held`. */
export type Wrapped = { point: Vector3; bends: Bend[]; laid: number; hand: Vector3; held: number[] };
/** Where the line goes from the hand: to the last bend, or else to the hook. */
export const leadsTo = ({ bends, point }: Pick<Wrapped, "bends" | "point">) => bends.at(-1)?.point ?? point;

/** `JOINT` is how wide a gap the line slides over to the next piece, since pieces that meet at an angle leave one. `GLIDE` is how far a bend moves in one step at most. */
const CLEAR = 0.03, MOST = 8, JOINT = 0.15, GLIDE = 0.15, LOOSE = -1;
const inverse = new Quaternion(), back = new Quaternion();
const corner = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3(), n = new Vector3(), hit = new Vector3(), v = new Vector3(), side = new Vector3();
const best = { sweep: 2, box: -1, point: new Vector3(), edge: new Vector3() };
const AXES = ["x", "y", "z"] as const;

/** Whether a spot lies inside one of these boxes. */
const buried = (spot: Vector3, among: number[], but: number) => among.some((index) => {
  if (index >= HILL || index === but) return false;
  const { center, half, turn } = solids[index];
  side.subVectors(spot, center).applyQuaternion(back.copy(turn).invert());
  return AXES.every((k) => Math.abs(side[k]) < half[k]);
});

/** The first edge that a line from `pivot` meets while its other end goes straight from `from` to `to`. */
function firstEdge(pivot: Vector3, from: Vector3, to: Vector3, held: number[]) {
  best.sweep = 2;
  const moved = from.distanceTo(to);
  if (moved < 1e-5) return false;
  const close = near(pivot.x, pivot.z, to.x, to.z, moved + 0.1);
  for (const index of close) {
    // What moves does not bend the line.
    if (index >= HILL || held.includes(index)) continue;
    const { center, half, turn } = solids[index];
    // Far from the line, as in raycast.
    v.subVectors(to, pivot);
    const t = Math.max(0, Math.min(1, a.subVectors(center, pivot).dot(v) / v.lengthSq()));
    if (a.addScaledVector(v, -t).length() > half.length() + moved) continue;
    inverse.copy(turn).invert();
    a.subVectors(pivot, center).applyQuaternion(inverse);
    b.subVectors(from, center).applyQuaternion(inverse);
    c.subVectors(to, center).applyQuaternion(inverse);
    if (AXES.some((k) => Math.min(a[k], b[k], c[k]) > half[k] || Math.max(a[k], b[k], c[k]) < -half[k])) continue;
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac);
    const area = n.lengthSq();
    if (area < 1e-12) continue;
    for (let i = 0; i < 3; i++) {
      const [k, p, q] = [AXES[i], AXES[(i + 1) % 3], AXES[(i + 2) % 3]];
      if (Math.abs(n[k]) < 1e-12) continue;
      for (const sp of [-1, 1]) for (const sq of [-1, 1]) {
        hit[p] = sp * half[p];
        hit[q] = sq * half[q];
        hit[k] = a[k] - (n[p] * (hit[p] - a[p]) + n[q] * (hit[q] - a[q])) / n[k];
        if (Math.abs(hit[k]) > half[k]) continue;
        // Where in the triangle: u towards `from`, w towards `to`.
        v.subVectors(hit, a);
        const u = side.copy(v).cross(ac).dot(n) / area;
        const w = side.copy(ab).cross(v).dot(n) / area;
        if (u < 0 || w < 0 || u + w > 1 || u + w < 1e-4) continue;
        const sweep = w / (u + w);
        if (sweep >= best.sweep) continue;
        corner.copy(hit);
        corner[p] += sp * CLEAR;
        corner[q] += sq * CLEAR;
        corner.applyQuaternion(turn).add(center);
        // Where two pieces lie against each other, the line can't get at the edges between them.
        if (buried(corner, close, index)) continue;
        best.sweep = sweep;
        best.box = index;
        best.point.copy(corner);
        best.edge.set(0, 0, 0)[k] = Math.sign(n[k]);
        best.edge.applyQuaternion(turn);
      }
    }
  }
  return best.sweep <= 1;
}

/** Boxes that the hook holds or that crowd it. The line may touch them. */
export function heldBy(point: Vector3) {
  const held = [] as number[];
  for (const index of near(point.x, point.z, point.x, point.z, 1.5)) {
    const { center, half, turn } = solids[index];
    a.subVectors(point, center).applyQuaternion(inverse.copy(turn).invert());
    if (AXES.every((k) => Math.abs(a[k]) < half[k] + 0.6)) held.push(index);
  }
  return held;
}

type Held = Pick<Wrapped, "bends" | "point" | "held">;
/** The hook, the bends and the hand, from 0 on. */
const node = ({ bends, point }: Held, hand: Vector3, i: number) => (i < 1 ? point : i > bends.length ? hand : bends[i - 1].point);

const start = new Vector3();
/** Bends the line around what it meets while one of its nodes goes from `from` to where it is now. `side` is -1 for the stretch towards the hook and 1 for the one towards the hand. */
function sweep(rope: Held, hand: Vector3, moved: number, from: Vector3, side: 1 | -1) {
  const { bends, held } = rope, to = node(rope, hand, moved);
  start.copy(from);
  for (let next = moved + side; bends.length < MOST && firstEdge(node(rope, hand, next), start, to, held); ) {
    bends.splice(side < 0 ? next : next - 1, 0, { point: best.point.clone(), edge: best.edge.clone().multiplyScalar(-side), box: best.box });
    start.lerp(to, best.sweep);
    if (side < 0) next++;
  }
}

const before = new Vector3(), after = new Vector3(), end = new Vector3();
const lows = new Float64Array(MOST), highs = new Float64Array(MOST), slid = new Float64Array(MOST), tried = new Float64Array(MOST), slope = new Float64Array(MOST), own = new Float64Array(MOST), shared = new Float64Array(MOST), by = new Float64Array(MOST);

/** How far a bend can slide from where it is, against its edge and along it. */
function room({ point, edge, box }: Bend) {
  const { center, half, turn } = solids[box];
  c.copy(edge).applyQuaternion(inverse.copy(turn).invert());
  const reach = Math.abs(c.x) * half.x + Math.abs(c.y) * half.y + Math.abs(c.z) * half.z + CLEAR;
  const at = v.subVectors(point, center).dot(edge);
  return [-reach - at, reach - at];
}

/** Where a piece ends, takes a bend over to the edge of the next piece, `way` along it. Says whether there was one. */
function goesOn(rope: Held, hand: Vector3, i: number, way: number) {
  const { edge, box, point } = rope.bends[i];
  end.copy(point).addScaledVector(edge, way);
  if (!firstEdge(node(rope, hand, i), end, node(rope, hand, i + 2), [...rope.held, box]) || best.edge.dot(edge) < 0.9 || best.point.distanceTo(end) > 2 * JOINT) return false;
  const next = { point: best.point.clone(), edge: best.edge.clone(), box: best.box };
  const [low, high] = room(next);
  next.point.addScaledVector(next.edge, Math.max(low, Math.min(high, v.subVectors(point, next.point).dot(next.edge))));
  Object.assign(rope.bends[i], next);
  return true;
}

/** Two bends may lie on the same spot, where the length of the line between them has no slope. This rounds it off. */
const ROUND = 1e-6;
/** The stretch of line that ends at a bend, or at the hand, when the bends have slid by `by`. */
function stretch(rope: Held, hand: Vector3, i: number, by: Float64Array) {
  const { bends } = rope;
  v.subVectors(node(rope, hand, i + 1), node(rope, hand, i));
  if (i < bends.length) v.addScaledVector(bends[i].edge, by[i]);
  if (i > 0) v.addScaledVector(bends[i - 1].edge, -by[i - 1]);
  const long = Math.sqrt(v.lengthSq() + ROUND);
  v.divideScalar(long);
  return long;
}
function lengthOf(rope: Held, hand: Vector3, by: Float64Array) {
  let sum = 0;
  for (let i = 0; i <= rope.bends.length; i++) sum += stretch(rope, hand, i, by);
  return sum;
}

/** Finds how far each bend slides when the line pulls tight: where the whole line is shortest. Leaves it in `slid`, and in `slope` how the length changes along each edge there. */
function tighten(rope: Held, hand: Vector3) {
  const { bends } = rope, count = bends.length;
  slid.fill(0);
  let long = lengthOf(rope, hand, slid);
  for (let round = 0; round < 20; round++) {
    // Newton's method. Each bend only knows the ones beside it, so the rows solve in one pass down and one up.
    slope.fill(0);
    own.fill(1e-9);
    shared.fill(0);
    for (let i = 0; i <= count; i++) {
      const long = stretch(rope, hand, i, slid);
      const here = i < count ? v.dot(bends[i].edge) : 0, last = i > 0 ? v.dot(bends[i - 1].edge) : 0;
      if (i < count) {
        slope[i] += here;
        own[i] += (1 - here * here) / long;
      }
      if (i > 0) {
        slope[i - 1] -= last;
        own[i - 1] += (1 - last * last) / long;
      }
      if (i > 0 && i < count) shared[i] = (here * last - bends[i].edge.dot(bends[i - 1].edge)) / long;
    }
    const stays = (i: number) => (slid[i] <= lows[i] && slope[i] >= 0) || (slid[i] >= highs[i] && slope[i] <= 0);
    for (let i = 0; i < count; i++) {
      by[i] = -slope[i];
      if (stays(i)) [by[i], own[i], shared[i]] = [0, 1, 0];
      else if (i > 0 && !stays(i - 1)) {
        const share = shared[i] / own[i - 1];
        own[i] -= share * shared[i];
        by[i] -= share * by[i - 1];
      } else shared[i] = 0;
    }
    for (let i = count - 1; i >= 0; i--) by[i] = (by[i] - (i < count - 1 ? shared[i + 1] * by[i + 1] : 0)) / own[i];
    // A step that makes the line longer went too far.
    let gain = 0;
    for (let part = 1; part > 1e-3 && gain <= 0; part /= 2) {
      for (let i = 0; i < count; i++) tried[i] = Math.max(lows[i], Math.min(highs[i], slid[i] + by[i] * part));
      gain = long - lengthOf(rope, hand, tried);
    }
    if (gain <= 0) return;
    slid.set(tried);
    long -= gain;
    if (gain < 1e-10) return;
  }
}

/** Whether the line still turns around the edge of a bend. */
const turns = (rope: Held, hand: Vector3, i: number) => {
  const { point, edge } = rope.bends[i];
  before.subVectors(point, node(rope, hand, i));
  after.subVectors(node(rope, hand, i + 2), point);
  return before.cross(after).dot(edge) > 0;
};

const was = new Vector3(), goal = new Vector3();
/** Call once per step, after collision, with where the hand has come to. The bends slide along their edges to where the line is tight. Past the end of an edge a bend comes off, and the line pulls it straight at a speed that Pim can follow.
 * Says whether the line now hangs from another bend, and how many meters came loose. */
export function bend(rope: Wrapped, hand: Vector3) {
  const { bends } = rope, held = bends.at(-1);
  sweep(rope, hand, bends.length + 1, rope.hand, -1);
  let loose = 0;
  if (bends.length) {
    const most = Math.max(GLIDE, hand.distanceTo(rope.hand));
    bends.forEach((bend, i) => ([lows[i], highs[i]] = bend.box === LOOSE ? [0, 0] : room(bend)));
    tighten(rope, hand);
    const lay = bends.map((bend, i) => ({ bend, by: slid[i], pull: slope[i], off: bend.box !== LOOSE && ((slid[i] >= highs[i] && slope[i] < -1e-4) || (slid[i] <= lows[i] && slope[i] > 1e-4)) }));
    for (const { bend, by, pull, off } of lay) {
      let i = bends.indexOf(bend);
      const { point, edge } = bend;
      const [last, next] = [node(rope, hand, i), node(rope, hand, i + 2)];
      let done = false;
      was.copy(point);
      if (bend.box === LOOSE) {
        goal.subVectors(next, last);
        const t = Math.max(0, Math.min(1, v.subVectors(point, last).dot(goal) / Math.max(1e-9, goal.lengthSq())));
        goal.multiplyScalar(t).add(last).sub(point);
        done = goal.length() <= most;
        goal.clampLength(0, most);
      } else goal.copy(edge).multiplyScalar(Math.max(-most, Math.min(most, by)));
      const long = last.distanceTo(point) + point.distanceTo(next);
      point.add(goal);
      if (bend.box === LOOSE || Math.abs(by) > most) loose += Math.max(0, long - last.distanceTo(point) - point.distanceTo(next));
      if (off && Math.abs(by) <= most && !goesOn(rope, hand, i, Math.sign(-pull) * JOINT)) bend.box = LOOSE;
      sweep(rope, hand, i + 1, was, -1);
      i = bends.indexOf(bend);
      sweep(rope, hand, i + 1, was, 1);
      if (done) bends.splice(i, 1);
    }
    bends.forEach((bend, i) => {
      if (bend.box !== LOOSE && !turns(rope, hand, i)) bend.box = LOOSE;
    });
  }
  rope.hand.copy(hand);
  rope.laid = 0;
  bends.forEach(({ point }, i) => (rope.laid += point.distanceTo(bends[i - 1]?.point ?? rope.point)));
  const holds = bends.at(-1);
  return { changed: holds !== held && holds?.box !== LOOSE, loose };
}
