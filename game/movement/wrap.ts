// THROWAWAY PROTOTYPE, only on this branch: bends the line around the edges of the boxes it sweeps over.
import { Quaternion, Vector3 } from "three";
import { HILL, near, solids } from "../world/solids";

/** What Geir can switch on while he plays. Every step takes them from its input, so a recording knows them.
 * `snug` takes in the line whenever it hangs loose, as Pom already does under movers. `wrap` bends it around edges. */
export const TRY = { snug: false, wrap: false };
const env = (key: string) => typeof process !== "undefined" && !!process.env?.[key];
/** What a step without a word on the switches does, so that tests and scripts can run with them on. */
const UNSAID = { snug: env("SNUG"), wrap: env("WRAP") };
export function switchTo({ snug = UNSAID.snug, wrap = UNSAID.wrap }: { snug?: boolean; wrap?: boolean }) {
  TRY.snug = snug;
  TRY.wrap = wrap;
}
/** `edge` points along the edge, signed so that a line bent around it turns the positive way. */
export type Bend = { point: Vector3; edge: Vector3; box: number };
/** `laid` is how much line lies between the hook and the last bend, `hand` is where the hand was a step ago, and the line may touch the boxes in `held`. */
export type Wrapped = { point: Vector3; bends: Bend[]; laid: number; hand: Vector3; held: number[] };
/** Where the line goes from the hand: to the last bend, or else to the hook. */
export const leadsTo = ({ bends, point }: Pick<Wrapped, "bends" | "point">) => bends.at(-1)?.point ?? point;

const CLEAR = 0.03, MOST = 8;
const inverse = new Quaternion();
const a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3(), n = new Vector3(), hit = new Vector3(), v = new Vector3();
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
        const u = hit.clone().sub(a).cross(ac).dot(n) / area;
        const w = ab.clone().cross(v).dot(n) / area;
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

const start = new Vector3(), into = new Vector3(), on = new Vector3();
/** Call once per step, after collision, with where the hand has come to. Says whether the bends changed. */
export function bend(rope: Wrapped, hand: Vector3) {
  const { bends } = rope;
  let loosened = false, bent = false;
  // Switched off in the middle of a swing, the line is straight again.
  if (!TRY.wrap && bends.length) loosened = !(bends.length = 0);
  while (bends.length) {
    const last = bends.at(-1)!;
    into.subVectors(last.point, bends.at(-2)?.point ?? rope.point);
    on.subVectors(hand, last.point);
    if (into.cross(on).dot(last.edge) > 0) break;
    bends.pop();
    loosened = true;
  }
  if (TRY.wrap && !loosened) {
    start.copy(rope.hand);
    // What moves does not bend the line.
    while (bends.length < MOST && firstEdge(leadsTo(rope), start, hand, rope.held) && best.box < HILL) {
      bends.push({ point: best.point.clone(), edge: best.edge.clone(), box: best.box });
      start.lerp(hand, best.sweep);
      bent = true;
    }
  }
  rope.hand.copy(hand);
  rope.laid = 0;
  bends.forEach(({ point }, i) => (rope.laid += point.distanceTo(bends[i - 1]?.point ?? rope.point)));
  return loosened || bent;
}
