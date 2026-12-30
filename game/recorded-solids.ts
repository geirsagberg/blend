// The solids that a recording points at. A player points at them by index, and an index moves whenever the city gets or loses a solid, so a recording also describes each of them.
import { Quaternion, Vector3 } from "three";
import type { Player } from "./movement/player";
import { heldBy } from "./movement/wrap";
import { HILL, moveSolids, solids, velocityOn } from "./world/solids";

/** Where the middle of a solid is, how far it reaches and how it is turned, by its index at the time of the recording. */
export type Described = Record<number, number[]>;

const describe = (index: number) => {
  const { center, half, turn } = solids[index];
  return [...center.toArray(), ...half.toArray(), ...turn.toArray()];
};
/** Replaces every index of a solid in the state. Those below zero mean none. */
function repoint(p: Player, to: (index: number) => number) {
  const change = (index: number) => (index < 0 ? index : to(index));
  p.car = change(p.car);
  if (p.vault) p.vault.car = change(p.vault.car);
  if (!p.rope) return;
  p.rope.held = p.rope.held.map(change);
  for (const bend of p.rope.bends) bend.box = change(bend.box);
}

/** Describes the solids that the player points at now. */
export function describeSolids(p: Player) {
  const described: Described = {};
  moveSolids(p.time, p.sky.aim);
  repoint(p, (index) => {
    described[index] ??= describe(index);
    return index;
  });
  return described;
}

const lost = (what: string) => new Error(`${what} Replay it on the code that recorded it, which \`code\` in its report.json names.`);
/** A solid counts as the same one while no number in its description is further off than this. */
const SAME = 1e-3;
/** Points the start of a recording at the solids of this version. Call it with the solids where they were at that moment. */
export function findSolids(p: Player, described?: Described) {
  if (!described) return findByTouch(p);
  const found = new Map<number, number>();
  repoint(p, (old) => {
    if (!found.has(old)) {
      const same = (index: number) => index < solids.length && describe(index).every((value, i) => Math.abs(value - described[old][i]) < SAME);
      // Of two alike, the one that kept its index comes first.
      const index = same(old) ? old : solids.findIndex((_, i) => same(i));
      if (index < 0) throw lost(`Solid ${old} of the recording, at ${described[old].slice(0, 3)}, is no longer there.`);
      found.set(old, index);
    }
    return found.get(old)!;
  });
}

const spot = new Vector3();
const velocity = new Vector3();
const inverse = new Quaternion();
/** How far a solid that carries Pim may be from where they touch it, in meters, and how much its speed there may differ from theirs. */
const TOUCH = 0.5;
/** Recordings from before they described their solids: what carries Pim is what they touch and move along with. */
function findByTouch(p: Player) {
  const { rope, vault } = p;
  if (rope?.bends.some(({ box }) => box >= 0)) throw lost("The recording begins on a bent line and doesn't describe what bends it.");
  if (rope) rope.held = heldBy(rope.point);
  const carrier = (touched: Vector3) => {
    let [best, least] = [-1, TOUCH];
    for (let index = HILL + 1; index < solids.length; index++) {
      const { center, half, turn } = solids[index];
      spot.subVectors(touched, center).applyQuaternion(inverse.copy(turn).invert());
      const away = Math.hypot(...(["x", "y", "z"] as const).map((k) => Math.max(0, Math.abs(spot[k]) - half[k])));
      if (away >= least) continue;
      const off = away + velocityOn(index, p.position, velocity).distanceTo(p.ground);
      if (off < least) [best, least] = [index, off];
    }
    if (best < 0) throw lost("The recording begins on something that moves, which is no longer there.");
    return best;
  };
  if (vault && vault.car >= 0) vault.car = carrier(vault.from.clone().addScaledVector(vault.direction, vault.edge + 0.14).setY(vault.from.y + vault.rise));
  // In a vault it is the one that Pim has left.
  p.car = p.car < 0 || vault ? -1 : carrier(p.position);
}
