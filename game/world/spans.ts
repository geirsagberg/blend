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
  const CELL = 32;
  const gkey = (ix: number, iz: number) => ix + 4096 * iz;
  const takenGrid = new Map<number, { min: Vector3; max: Vector3 }[]>();
  for (let i = 0; i < solid.length; i++) {
    const b = around(solid[i]);
    if (b.max.y <= LOW - 2) continue;
    const x0 = Math.floor(b.min.x / CELL), x1 = Math.floor(b.max.x / CELL);
    const z0 = Math.floor(b.min.z / CELL), z1 = Math.floor(b.max.z / CELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const k = gkey(ix, iz);
      let list = takenGrid.get(k);
      if (!list) takenGrid.set(k, (list = []));
      list.push(b);
    }
  }
  const clear = (min: Vector3, max: Vector3) => {
    const x0 = Math.floor(min.x / CELL), x1 = Math.floor(max.x / CELL);
    const z0 = Math.floor(min.z / CELL), z1 = Math.floor(max.z / CELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const list = takenGrid.get(gkey(ix, iz));
      if (!list) continue;
      for (let j = 0; j < list.length; j++) {
        const b = list[j];
        if (b.min.x < max.x && b.max.x > min.x && b.min.y < max.y && b.max.y > min.y && b.min.z < max.z && b.max.z > min.z) return false;
      }
    }
    return true;
  };
  const holdGrid = new Map<number, Vector3[]>();
  const indexHold = (p: Vector3) => {
    if (p.y <= GROUND + 6) return;
    const k = gkey(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    let list = holdGrid.get(k);
    if (!list) holdGrid.set(k, (list = []));
    list.push(p);
  };
  for (let i = 0; i < holds.length; i++) indexHold(holds[i].point);
  const nearHold = (mx: number, mz: number, y: number, reach: number, slant: number, flat: boolean, midStreet: number, halfGap: number) => {
    const r2 = reach * reach;
    const x0 = Math.floor((mx - reach) / CELL), x1 = Math.floor((mx + reach) / CELL);
    const z0 = Math.floor((mz - reach) / CELL), z1 = Math.floor((mz + reach) / CELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const list = holdGrid.get(gkey(ix, iz));
      if (!list) continue;
      for (let j = 0; j < list.length; j++) {
        const p = list[j];
        if (p.y >= y + 14) continue;
        const dx = p.x - mx, dz = p.z - mz;
        if (dx * dx + dz * dz < r2 && (!slant || Math.abs((flat ? p.z : p.x) - midStreet) < halfGap)) return true;
      }
    }
    return false;
  };
  const farFlat = walls.filter((w) => w.flat && w.out === -1);
  const farAcross = walls.filter((w) => !w.flat && w.out === -1);
  for (const slant of SLANTS) for (const near of walls) {
    if (near.out !== 1) continue;
    const farWalls = near.flat ? farFlat : farAcross;
    for (const far of farWalls) {
    const gap = far.at - near.at;
    if (gap < 4 || gap > 19) continue;
    const midStreet = (near.at + far.at) / 2, halfGap = gap / 2;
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
      if (nearHold(middle.x, middle.z, y, slant ? 2 * APART : APART, slant, near.flat, midStreet, halfGap)) continue;
      const side = near.flat ? new Vector3(0.9, 0, -0.3) : new Vector3(-0.3, 0, 0.9);
      if (!clear(a.clone().min(b).sub(side).setY(y - 2.6), a.clone().max(b).add(side).setY(top - 0.1))) continue;
      const trackReach = gap / 2 + 4;
      const trackReach2 = trackReach * trackReach;
      if (track.some((at) => (at.x - middle.x) ** 2 + (at.z - middle.z) ** 2 < trackReach2) || fromBranch(middle.x, middle.z) < trackReach) continue;
      lineUp(truss ? "beam-bay" : "girder-bay", a, b);
      // The main rests on the truss as it does over the valley.
      if (main) lineUp("truss-main", a, b);
      const grip = y - (truss ? 0 : 1);
      const step = 1.4 / gap;
      const beforeHolds = holds.length;
      hold(a.clone().lerp(b, step).setY(grip), a.clone().lerp(b, 1 - step).setY(grip));
      for (let hi = beforeHolds; hi < holds.length; hi++) indexHold(holds[hi].point);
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
}
