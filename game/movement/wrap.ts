// Bends the line around the edges of the boxes that it sweeps over.
import { Quaternion, Vector3 } from "three";
import type { Box } from "../world/level";
import { HILL, near, solids } from "../world/solids";

/** `edge` points along the edge, signed so that a line bent around it turns the positive way. */
export type Bend = { point: Vector3; edge: Vector3; box: number };
/** `laid` is how much line lies between the hook and the last bend, `hand` is where the hand was a step ago, and the line may touch the boxes in `held`. */
export type Wrapped = { point: Vector3; bends: Bend[]; laid: number; hand: Vector3; held: number[] };
/** Where the line goes from the hand: to the last bend, or else to the hook. */
export const leadsTo = ({ bends, point }: Pick<Wrapped, "bends" | "point">) => bends.at(-1)?.point ?? point;

/** `JOINT` is how far past the end of an edge the line still holds, since pieces that meet at an angle leave a gap between them. */
const CLEAR = 0.03, MOST = 8, JOINT = 0.15;
const inverse = new Quaternion();
const a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3(), n = new Vector3(), hit = new Vector3(), v = new Vector3(), side = new Vector3();
const best = { sweep: 2, box: -1, point: new Vector3(), edge: new Vector3() };
const AXES = ["x", "y", "z"] as const;

/** The first edge that a line from `pivot` meets while its other end goes straight from `from` to `to`. */
function firstEdge(pivot: Vector3, from: Vector3, to: Vector3, held: number[]) {
  best.sweep = 2;
  const moved = from.distanceTo(to);
  if (moved < 1e-5) return false;
  for (const index of near(pivot.x, pivot.z, to.x, to.z, moved + 0.1)) {
    if (index === HILL || held.includes(index)) continue;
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
        best.sweep = sweep;
        best.box = index;
        best.point.copy(hit);
        best.point[p] += sp * CLEAR;
        best.point[q] += sq * CLEAR;
        best.point.applyQuaternion(turn).add(center);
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

/** Whether the straight line between two spots goes through a box. */
function through(from: Vector3, to: Vector3, { center, half, turn }: Box) {
  inverse.copy(turn).invert();
  a.subVectors(from, center).applyQuaternion(inverse);
  v.subVectors(to, from).applyQuaternion(inverse);
  let [enter, leave] = [0, 1];
  for (const k of AXES) {
    if (Math.abs(v[k]) < 1e-9) {
      if (Math.abs(a[k]) > half[k]) return false;
      continue;
    }
    const [one, other] = [(-half[k] - a[k]) / v[k], (half[k] - a[k]) / v[k]];
    enter = Math.max(enter, Math.min(one, other));
    leave = Math.min(leave, Math.max(one, other));
  }
  return enter < leave;
}

/** How far apart two spots are, seen along an edge. */
const across = (from: Vector3, to: Vector3, edge: Vector3) => v.subVectors(to, from).addScaledVector(edge, -v.dot(edge)).length();
/** Whether the line, pulled tight over the bends from `first` on, would cross their edges past where those end. A line that passes the box on its other side is still around it. `out` is where it crosses the last one. */
function slipsOff({ bends, point }: Wrapped, hand: Vector3, first: number, out: Vector3) {
  const pivot = bends[first - 1]?.point ?? point, { edge } = bends[first];
  const over = bends.slice(first);
  if (over.some((bend) => bend.edge.dot(edge) < 0.99)) return false;
  const steps = over.map((bend, i) => across(over[i - 1]?.point ?? pivot, bend.point, edge));
  const all = steps.reduce((sum, step) => sum + step, across(over.at(-1)!.point, hand, edge));
  const from = pivot.dot(edge), along = hand.dot(edge) - from;
  let gone = 0;
  return over.every(({ box, point }, i) => {
    gone += steps[i];
    const { center, half, turn } = solids[box];
    c.copy(edge).applyQuaternion(inverse.copy(turn).invert());
    const reach = Math.abs(c.x) * half.x + Math.abs(c.y) * half.y + Math.abs(c.z) * half.z;
    const crosses = from + (along * gone) / all;
    out.copy(point).addScaledVector(edge, crosses - point.dot(edge));
    return Math.abs(crosses - center.dot(edge)) > reach + JOINT && !through(pivot, hand, solids[box]);
  });
}

const start = new Vector3(), into = new Vector3(), on = new Vector3();
/** Bends the line around what it meets while its end goes from `start` to the hand. Says whether it met anything. */
function sweep(rope: Wrapped, hand: Vector3, held: number[]) {
  const { bends } = rope, count = bends.length;
  // What moves does not bend the line.
  while (bends.length < MOST && firstEdge(leadsTo(rope), start, hand, held) && best.box < HILL) {
    bends.push({ point: best.point.clone(), edge: best.edge.clone(), box: best.box });
    start.lerp(hand, best.sweep);
  }
  return bends.length > count;
}

/** Lets the line slip off the ends of edges, onto what lies there or straight. Says whether it did. */
function slip(rope: Wrapped, hand: Vector3) {
  const { bends } = rope, lay = [...bends], left: number[] = [];
  for (;;) {
    const first = bends.findIndex((_, i) => slipsOff(rope, hand, i, on));
    if (first < 0) return left.length > 0;
    // The line goes on to straight from where it crosses, a little outside the corner.
    start.copy(on);
    into.subVectors(bends[first - 1]?.point ?? rope.point, on).normalize();
    start.addScaledVector(into.add(on.subVectors(hand, on).normalize()).normalize(), -JOINT);
    const off = bends.splice(first).map(({ box }) => box);
    left.push(...off);
    sweep(rope, hand, [...rope.held, ...off]);
    if (!bends.slice(first).some(({ box }) => left.includes(box))) continue;
    // Back on a box that it just left, it rests in the corner between the two.
    bends.splice(0, bends.length, ...lay);
    return false;
  }
}

/** Call once per step, after collision, with where the hand has come to. Says whether the bends changed. */
export function bend(rope: Wrapped, hand: Vector3) {
  const { bends } = rope, count = bends.length;
  while (bends.length) {
    const last = bends.at(-1)!;
    into.subVectors(last.point, bends.at(-2)?.point ?? rope.point);
    on.subVectors(hand, last.point);
    if (into.cross(on).dot(last.edge) > 0) break;
    bends.pop();
  }
  let changed = bends.length < count;
  if (slip(rope, hand)) changed = true;
  else if (!changed) {
    start.copy(rope.hand);
    changed = sweep(rope, hand, rope.held);
  }
  rope.hand.copy(hand);
  rope.laid = 0;
  bends.forEach(({ point }, i) => (rope.laid += point.distanceTo(bends[i - 1]?.point ?? rope.point)));
  return changed;
}
