// Girders brace the mills against each other across the streets, and some carry a steam main over. Pom can hold on to all of them.
import { MathUtils, Vector3 } from "three";
import { CORNER, baysIn } from "../look/houses";
import type { Tools } from "./city";
import { around, dressing, fronts } from "./houses";
import { GROUND, TRACK_LENGTH, alongTrack, fromBranch } from "./level";
import { boxAt } from "./place";

/** A girder is left out where Pom already has something else to hold on to this close, in meters across the map. */
const APART = 13;
/** Carts and swinging feet pass under all of them. */
const LOW = GROUND + 8;
/** How far a girder may slant from one pier to the next, for each meter that it spans. Straight ones go first, and the others fill the streets where the next hold is twice as far away. */
const SLANTS = [0, 0.26];

export function spanStreets({ solid, holds, hold, lineUp }: Tools) {
  const track = Array.from({ length: Math.ceil(TRACK_LENGTH / 4) }, (_, i) => alongTrack(i * 4, new Vector3()));
  const walls = fronts.filter(({ corners: [a, b, c], front }) => front < 5 && a.y < GROUND + 1 && c.y > GROUND + 10 && Math.min(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) < 0.01)
    .map(({ corners: [a, b, c], front, size: [wide] }) => {
      const flat = Math.abs(a.z - b.z) < 0.01;
      const count = baysIn(front, wide);
      // The brick piers between the bays are what can bear a girder.
      const piers = Array.from({ length: count + 1 }, (_, i) => CORNER + (i / count) * (wide - 2 * CORNER)).map((s) => MathUtils.lerp(flat ? a.x : a.z, flat ? b.x : b.z, s / wide));
      // The outside is to the right of the way from `a` to `b`, seen from above.
      return { flat, at: flat ? a.z : a.x, out: flat ? Math.sign(b.x - a.x) : Math.sign(a.z - b.z), piers, top: c.y };
    });
  const taken = solid.map(around).filter(({ max }) => max.y > LOW - 2);
  const clear = (min: Vector3, max: Vector3) => !taken.some((b) => b.min.x < max.x && b.max.x > min.x && b.min.y < max.y && b.max.y > min.y && b.min.z < max.z && b.max.z > min.z);
  for (const slant of SLANTS) for (const near of walls) for (const far of walls) {
    const gap = far.at - near.at;
    if (near.flat !== far.flat || near.out !== 1 || far.out !== -1 || gap < 4 || gap > 19) continue;
    const overStreet = ({ x, z }: Vector3) => Math.abs((near.flat ? z : x) - (near.at + far.at) / 2) < gap / 2;
    for (const pier of near.piers) {
      const across = far.piers.reduce((best, other) => (Math.abs(other - pier) < Math.abs(best - pier) ? other : best));
      const off = Math.abs(across - pier);
      if (off > Math.max(0.6, slant * gap)) continue;
      const top = Math.min(near.top, far.top);
      // A main takes a tall wall, a girder fits under any eaves, and a truss crosses where that is too weak.
      const main = gap > 6 && top > GROUND + 13;
      const truss = main || gap > 11;
      const y = top - (main ? 3.4 : truss ? 2.1 : 0.4);
      const [a, b] = [[near.at, pier], [far.at, off < 0.6 ? pier : across]].map(([at, s]) => (near.flat ? new Vector3(s, y, at) : new Vector3(at, y, s)));
      const middle = a.clone().lerp(b, 0.5);
      if (holds.some(({ point }) => point.y > GROUND + 6 && point.y < y + 14 && Math.hypot(point.x - middle.x, point.z - middle.z) < (slant ? 2 * APART : APART) && (!slant || overStreet(point)))) continue;
      const side = near.flat ? new Vector3(0.9, 0, -0.3) : new Vector3(-0.3, 0, 0.9);
      if (!clear(a.clone().min(b).sub(side).setY(y - 2.6), a.clone().max(b).add(side).setY(top - 0.1))) continue;
      if (track.some((at) => Math.hypot(at.x - middle.x, at.z - middle.z) < gap / 2 + 4) || fromBranch(middle.x, middle.z) < gap / 2 + 4) continue;
      lineUp(truss ? "beam-bay" : "girder-bay", a, b);
      // The main rests on the truss as it does over the valley.
      if (main) lineUp("truss-main", a, b);
      const grip = y - (truss ? 0 : 1);
      const step = 1.4 / gap;
      hold(a.clone().lerp(b, step).setY(grip), a.clone().lerp(b, 1 - step).setY(grip));
      // Each end lies on a stone, and the main goes in through a collar.
      for (const [end, way] of [[a, 1], [b, -1]] as const) {
        const out = way * 0.17;
        const pad = (surface: string, top: number, wide: number, tall: number, deep: number) =>
          dressing.push({ ...(near.flat ? boxAt(end.x, top, end.z + out, wide, tall, deep) : boxAt(end.x + out, top, end.z, deep, tall, wide)), surface });
        pad("stone_house", grip - 0.05, truss ? 1.7 : 0.9, 0.36, 0.34);
        if (main) pad("iron", y + 3.25, 1.6, 1.6, 0.16);
      }
    }
  }
}
