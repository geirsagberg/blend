// How the First Deck is built: board-marked piers that widen into arches, steel, railings, stairs and walls with openings.
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Hole, type Plane, at, bar, createArches, inPlane } from "../../world/arches";
import type { Tools } from "../../world/city";
import type { Box } from "../../world/level";
import { ESTUARY, boxAt } from "../../world/place";
import { railing } from "../../world/shapes";

export { type Hole, type Plane, at, bar, inPlane, slab } from "../../world/arches";

export const DECK = 40, CROWN = 41;
/** The seaward edge of the crown, where the first row of seats begins and a pair of piers stands. */
export const SEATS = -59;
/** Where the arches spring from their piers. */
export const SPRING = 30;
/** The floor of the rooms between the arches. */
export const ROOMS = 25.4;

/** Something round and upright, as straight pieces: `wide` is how far it goes out from the radius `r`. */
export const round = (surface: string, x: number, z: number, r: number, wide: number, top: number, high: number, count = 32): Box[] =>
  Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * Math.PI * 2, out = r + wide / 2;
    return { center: at(x + Math.cos(a) * out, top - high / 2, z + Math.sin(a) * out), half: at(wide / 2, high / 2, (r + wide) * Math.tan(Math.PI / count)), turn: new Quaternion().setFromAxisAngle(at(0, 1, 0), -a), surface };
  });

export function createKit(tools: Tools) {
  const { build, trim, solid, marks } = tools;
  const held = createArches(tools, { spring: SPRING, floor: ROOMS });
  const { rail } = held;
  const steel = (a: Vector3, b: Vector3, thick: number, deep?: number) => build("steel", bar("steel", a, b, thick, deep));
  const rope = (a: Vector3, b: Vector3) => trim("steel", bar("steel", a, b, 0.05));

  /** A railing of 1.1 m with upright bars, between a flat rail and a curb. */
  const balustrade = (a: Vector3, b: Vector3) => {
    solid.push(railing("steel", [a.x, a.y, -a.z], [b.x, b.y, -b.z], 1.1)(new Matrix4()));
    const up = (p: Vector3, y: number) => p.clone().setY(p.y + y), long = a.distanceTo(b);
    trim("deck_steel", bar("deck_steel", up(a, 1.08), up(b, 1.08), 0.09, 0.05), bar("deck_steel", up(a, 0.1), up(b, 0.1), 0.05, 0.07));
    const posts = Math.max(1, Math.round(long / 2)), bars = posts * Math.max(1, Math.round(long / posts / 0.17));
    for (let i = 0; i <= bars; i++) {
      const foot = a.clone().lerp(b, i / bars), post = i % (bars / posts) === 0;
      trim("deck_steel", bar("deck_steel", up(foot, post ? 0 : 0.1), up(foot, 1.06), post ? 0.07 : 0.024));
    }
  };

  /** A lattice between two corner lines, each given by its lower and upper end. With `crossed`, two bars cross in every bay. */
  const lattice = (a: Vector3[], b: Vector3[], bays: number, thick: number, surface = "steel", crossed = false) => {
    for (let i = 0; i < bays; i++) {
      const [p, q] = [a, b].map(([from, to]) => from.clone().lerp(to, i / bays)), [r, s] = [a, b].map(([from, to]) => from.clone().lerp(to, (i + 1) / bays));
      trim(surface, bar(surface, i % 2 ? q : p, i % 2 ? r : s, thick), bar(surface, r, s, thick));
      if (crossed) trim(surface, bar(surface, i % 2 ? p : q, i % 2 ? s : r, thick * 0.9));
    }
  };
  /** A wall with holes in it, which must not overlap. */
  const wall = (surface: string, plane: Plane, from: number, to: number, foot: number, head: number, holes: Hole[]) => {
    const cuts = [...new Set([from, to, ...holes.flatMap(([a, b]) => [a, b])])].filter((cut) => cut >= from && cut <= to).sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [cuts[i - 1], cuts[i]];
      let low = foot;
      for (const [, , sill, lintel] of [...holes.filter(([h0, h1]) => h0 < b && h1 > a), [0, 0, head, head]].sort((p, q) => p[2] - q[2])) {
        if (sill > low + 0.001) build(surface, inPlane(plane, a, b, low, sill));
        low = lintel;
      }
    }
  };
  /** A slab whose top goes straight from one spot to another. */
  const sloping = (surface: string, a: Vector3, b: Vector3, wide: number, thick: number) => {
    const box = bar(surface, a, b, wide, thick);
    box.center.sub(at(0, thick / 2, 0).applyQuaternion(box.turn));
    return box;
  };
  /** An open flight of steel steps between two floors, with railings on the sides in `rails`. Pim runs up a slope along the noses. */
  const stairs = (a: Vector3, b: Vector3, wide: number, rails: number[] = [-1, 1], tread = "grating") => {
    solid.push(sloping("steel_stair", a, b, wide, 0.12));
    const count = Math.max(2, Math.round((b.y - a.y) / 0.2)), along = b.clone().sub(a), side = at(along.z, 0, -along.x).normalize();
    const flat = Math.hypot(along.x, along.z), deep = flat / count, turn = new Quaternion().setFromAxisAngle(at(0, 1, 0), Math.atan2(along.x, along.z));
    for (let i = 0; i < count; i++) {
      const spot = a.clone().addScaledVector(along, (i + 0.5) / count);
      trim(tread, { center: spot, half: at(wide / 2, 0.025, deep / 2 + 0.03), turn, surface: tread });
    }
    for (const s of [-1, 1]) {
      const [p, q] = [a, b].map((end) => end.clone().addScaledVector(side, s * (wide / 2 - 0.03)));
      trim("steel", bar("steel", p, q, 0.08, 0.32));
      if (rails.includes(s)) rail(p, q);
    }
  };
  /** A painted flat on its frame, from its foot on the floor to its head on the wall. It is painted on the side that faces up. */
  const flat = (foot: Vector3, head: Vector3, wide: number, surface: string, painted = false) => {
    build(surface, sloping(surface, foot, head, wide, 0.05));
    const lift = bar("", foot, head, 1).turn, out = at(0, 1, 0).applyQuaternion(lift), across = at(1, 0, 0).applyQuaternion(lift);
    const move = (p: Vector3, up: number, side: number) => p.clone().addScaledVector(out, up).addScaledVector(across, side);
    for (const s of [-1, 1]) trim("stall_pale", bar("stall_pale", move(foot, -0.02, (s * wide) / 2), move(head, -0.02, (s * wide) / 2), 0.1, 0.12, out));
    for (const p of [foot.clone().lerp(head, 0.015), head]) trim("stall_pale", bar("stall_pale", move(p, -0.02, -wide / 2), move(p, -0.02, wide / 2), 0.1, 0.12, out));
    if (!painted) return;
    const up = head.clone().sub(foot).normalize(), size = [wide - 0.1, foot.distanceTo(head) - 0.1];
    marks.push({ cell: ESTUARY, place: new Matrix4().makeBasis(up.clone().cross(out).multiplyScalar(size[0]), up.clone().multiplyScalar(size[1]), out).setPosition(move(foot.clone().lerp(head, 0.5), 0.012, 0)) });
  };
  /** A crate with battens along its edges. */
  const crate = (x: number, y: number, z: number, wide: number, tall: number, deep: number) => {
    build("stall_wood", boxAt(x, y + tall, z, wide, tall, deep));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) trim("stall_pale", boxAt(x + (sx * wide) / 2, y + tall + 0.02, z + (sz * deep) / 2, 0.09, tall + 0.02, 0.09));
    for (const up of [0.1, tall]) for (const s of [-1, 1]) trim("stall_pale", boxAt(x + (s * wide) / 2, y + up + 0.01, z, 0.06, 0.1, deep), boxAt(x, y + up + 0.01, z + (s * deep) / 2, wide, 0.1, 0.06));
  };
  return { ...held, steel, rope, balustrade, crate, flat, lattice, wall, sloping, stairs };
}
export type Kit = ReturnType<typeof createKit>;
