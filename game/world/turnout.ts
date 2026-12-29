// Where the branch parts from the line and joins it again: one bed under both, their four rails, and the two blades that move. No rendering here.
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Box, SWITCHES, TURNOUT, alongTrack, branch, branchBays, mainBays } from "./level";

const HALF_GAUGE = 0.75;
/** How far the open blade stands from its rail at the tip, and how long a blade is. */
const [THROW, BLADE] = [0.14, 8];
const UP = new Vector3(0, 1, 0);

/** The middle of one line, `s` meters into a turnout. */
function middle(end: number, branched: number, s: number, out = new Vector3()) {
  const { along, way } = SWITCHES[end];
  return branched ? branch.at(way > 0 ? s : branch.length - s, out) : alongTrack(along + way * s, out);
}
/** What stretches a model that is `long` meters along its local z axis from `a` to `b`. */
export function reach(a: Vector3, b: Vector3, long = 1) {
  const centre = a.clone().add(b).multiplyScalar(0.5);
  return new Matrix4().lookAt(a, b, UP).scale(new Vector3(1, 1, a.distanceTo(b) / long)).setPosition(centre);
}

type Stretch = { at: Vector3; next: Vector3 };

/** Cuts what runs beside a stretch of line to meet what runs beside the stretches `before` and `after`, where there are any.
 * On a bend the ends are cut along the bisector, so that one length meets the next without a gap or an overlap. */
export function mitred(before: Stretch | undefined, bay: Stretch, after: Stretch | undefined) {
  const way = ({ at, next }: Stretch) => next.clone().sub(at).setY(0).normalize();
  const right = (stretch: Stretch) => new Vector3(-way(stretch).z, 0, way(stretch).x);
  /** How far the corner lies from a joint for each meter out from the line. */
  const corner = (a: Stretch, b: Stretch) => {
    const [r, s] = [right(a), right(b)];
    const spread = 1 + r.dot(s);
    return r.add(s).divideScalar(spread);
  };
  const [first, last] = [corner(before ?? bay, bay), corner(bay, after ?? bay)];
  /** Where a line `x` meters to the right starts and ends. */
  const ends = (x: number) => [bay.at.clone().addScaledVector(first, x), bay.next.clone().addScaledVector(last, x)] as const;
  /** A box along the stretch, its middle `x` meters to the right and `y` above the rail head. */
  const box = (surface: string, x: number, y: number, wide: number, high: number): Box => {
    const [a, b] = ends(x);
    a.y += y;
    b.y += y;
    return {
      surface,
      center: a.clone().add(b).multiplyScalar(0.5),
      half: new Vector3(wide / 2, high / 2, a.distanceTo(b) / 2),
      turn: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(a, b, UP)),
      cut: [{ middle: a, across: first }, { middle: b, across: last }],
    };
  };
  return { ends, box };
}

const ends = SWITCHES.map(({ along, way }) => {
  const bayAt = (distance: number) => mainBays[Math.round(distance / 6)];
  const stem = bayAt(way > 0 ? along - 6 : along);
  const line = bayAt(way > 0 ? along + TURNOUT : along - TURNOUT - 6);
  const diverging = way > 0 ? branchBays[0][0] : branchBays.at(-1)!.at(-1)!;
  const frame = ({ at, next }: typeof diverging | typeof stem) => reach(at, next, 6);
  return { stem: frame(stem), line: frame(line), branch: frame(diverging) };
});

/** A spot beside one line, `aside` meters to the right in the direction the trains go. */
export function beside(end: number, branched: number, s: number, aside: number, up = 0) {
  const { way } = SWITCHES[end];
  // The rail ends, trusses and walk meet the adjoining bays at their actual cross sections.
  if (s === 0) return new Vector3(aside, up, -way * 3).applyMatrix4(ends[end].stem);
  if (s === TURNOUT) return new Vector3(aside, up, way * 3).applyMatrix4(branched ? ends[end].branch : ends[end].line);
  const along = middle(end, branched, s + way * 0.2).sub(middle(end, branched, s - way * 0.2)).setY(0).normalize();
  return middle(end, branched, s).add(new Vector3(-along.z * aside, up, along.x * aside));
}
/** How far the middle of the branch is to the left of the line, at `s` on the line. */
export function apart(end: number, s: number) {
  const { way } = SWITCHES[end];
  const at = middle(end, 0, s);
  const ahead = middle(end, 0, s + way * 0.2).sub(middle(end, 0, s - way * 0.2)).setY(0).normalize();
  let other = s;
  for (let i = 0; i < 8; i++) other -= way * middle(end, 1, other).sub(at).dot(ahead);
  const off = middle(end, 1, other).sub(at);
  return off.x * ahead.z - off.z * ahead.x;
}
/** The first `s` on the line, to the nearest 10 cm, where the two are this far apart. */
function parted(end: number, gap: number) {
  let s = 0;
  while (s < TURNOUT && apart(end, s) < gap) s += 0.1;
  return s;
}
/** Find the crossing of the two inside rails in plan. Each step intersects their local tangents. */
function crossing(end: number) {
  const cross = (a: Vector3, b: Vector3) => a.x * b.z - a.z * b.x;
  let line = parted(end, HALF_GAUGE * 2);
  let diverging = line;
  for (let i = 0; i < 5; i++) {
    const a = beside(end, 0, line, -HALF_GAUGE);
    const b = beside(end, 1, diverging, HALF_GAUGE);
    const da = beside(end, 0, line + 0.1, -HALF_GAUGE).sub(a);
    const db = beside(end, 1, diverging + 0.1, HALF_GAUGE).sub(b);
    const gap = b.sub(a);
    const turn = cross(da, db);
    line += 0.1 * cross(gap, db) / turn;
    diverging += 0.1 * cross(gap, da) / turn;
  }
  return [line, diverging] as const;
}

export const TURNOUTS = SWITCHES.map((_, end) => {
  const heel = parted(end, 0.25);
  return { heel, toe: heel - BLADE, frog: crossing(end), split: Math.round(parted(end, 3) / 6) * 6 };
});

/** A rail from `a` to `b` along a line, in pieces of about a meter. */
function run(end: number, branched: number, side: number, a: number, b: number, aside = (_: number) => 0, up = 0) {
  const count = Math.max(1, Math.round(b - a));
  const spots = Array.from({ length: count + 1 }, (_, i) => {
    const s = a + ((b - a) * i) / count;
    return beside(end, branched, s, side * HALF_GAUGE + aside(s), up);
  });
  return spots.slice(1).map((next, i) => [spots[i], next] as const);
}

/** The stock rails run through. The inside rails run from the blade heels to the flangeways and resume at the frog. */
export function fixedRails(end: number) {
  const { heel, frog } = TURNOUTS[end];
  const check = (branched: number, side: number) => run(end, branched, side, frog[branched] - 2, frog[branched] + 2, () => -side * 0.12, -0.035);
  const inner = (branched: number, side: number) => [
    ...run(end, branched, side, heel, frog[branched] - 0.31),
    ...run(end, branched, side, frog[branched] + 0.12, TURNOUT),
  ];
  return {
    running: [run(end, 0, 1, 0, TURNOUT), run(end, 1, -1, 0, TURNOUT), inner(0, -1), inner(1, 1)],
    check: [check(0, 1), check(1, -1)],
  };
}

/** The two blades, set for the branch by `set` from 0 to 1, and the rod that ties their tips. */
export function blades(end: number, set: number) {
  const { toe, heel } = TURNOUTS[end];
  const open = (share: number) => (s: number) => share * THROW * Math.max(0, (heel - s) / BLADE);
  // The line's left blade and the branch's right one. Each opens toward the middle of the track.
  const rails = [run(end, 0, -1, toe, heel, open(set)), run(end, 1, 1, toe, heel, (s) => -open(1 - set)(s))];
  const tip = toe + 0.65;
  const shift = open(set)(tip);
  const rod = [beside(end, 0, tip, -HALF_GAUGE + shift, -0.13), beside(end, 0, tip, 1.13 + shift, -0.13)] as const;
  return { rails, rod };
}
