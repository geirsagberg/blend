// How the First Deck is built: board-marked piers that widen into arches, steel, railings, stairs and walls with openings.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { type Box, GROUND } from "../../world/level";
import { ESTUARY, boxAt } from "../../world/place";
import { railing } from "../../world/shapes";

export const DECK = 40, CROWN = 41;
/** Where the arches spring from their piers on both floors, and the top of the lower ones. */
export const [LOW, HIGH] = [0, 30], LEDGE = 9.4;
/** The floor of the rooms between the upper arches. */
export const ROOMS = 25.4;

export const slab = (x0: number, x1: number, z0: number, z1: number, top: number, thick: number, surface = "slab") =>
  boxAt((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, thick, z1 - z0, surface);
export const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A straight bar between two points. `deep` is its size toward `up`. */
export const bar = (surface: string, a: Vector3, b: Vector3, thick: number, deep = thick, up?: Vector3): Box => {
  const along = b.clone().sub(a);
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(a, b, up ?? (Math.abs(along.y) > along.length() * 0.99 ? at(1, 0, 0) : at(0, 1, 0))));
  return { center: a.clone().lerp(b, 0.5), half: at(thick / 2, deep / 2, along.length() / 2), turn, surface };
};

/** Something round and upright, as straight pieces: `wide` is how far it goes out from the radius `r`. */
export const round = (surface: string, x: number, z: number, r: number, wide: number, top: number, high: number, count = 32): Box[] =>
  Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * Math.PI * 2, out = r + wide / 2;
    return { center: at(x + Math.cos(a) * out, top - high / 2, z + Math.sin(a) * out), half: at(wide / 2, high / 2, (r + wide) * Math.tan(Math.PI / count)), turn: new Quaternion().setFromAxisAngle(at(0, 1, 0), -a), surface };
  });

/** An upright plane: at `line`, and running along the other axis. */
export type Plane = { axis: "x" | "z"; line: number; thick: number };
/** A hole in a wall: from and to along it, then its foot and its head. */
export type Hole = [from: number, to: number, foot: number, head: number];
/** A box in such a plane. */
export const inPlane = ({ axis, line, thick }: Plane, from: number, to: number, foot: number, head: number, surface = ""): Box =>
  axis === "x" ? boxAt((from + to) / 2, head, line, to - from, head - foot, thick, surface) : boxAt(line, head, (from + to) / 2, thick, head - foot, to - from, surface);

export function createKit({ build, trim, solid, marks }: Tools) {
  const steel = (a: Vector3, b: Vector3, thick: number, deep?: number) => build("steel", bar("steel", a, b, thick, deep));
  const rope = (a: Vector3, b: Vector3) => trim("steel", bar("steel", a, b, 0.05));

  /** A railing of 1.1 m from one spot on a floor to another. */
  const rail = (a: Vector3, b: Vector3) => {
    solid.push(railing("steel", [a.x, a.y, -a.z], [b.x, b.y, -b.z], 1.1)(new Matrix4()));
    const up = (p: Vector3, y: number) => p.clone().setY(p.y + y);
    for (const y of [0.55, 1.07]) trim("steel", bar("steel", up(a, y), up(b, y), 0.06));
    const count = Math.max(1, Math.round(a.distanceTo(b) / 2));
    for (let i = 0; i <= count; i++) {
      const foot = a.clone().lerp(b, i / count);
      trim("steel", bar("steel", foot, up(foot, 1.1), 0.07));
    }
  };

  /** A square pier from the lower city up to `top`, with a slim cap where the arches spring. */
  const pier = (x: number, z: number, wide: number, top: number) => {
    build("boards", boxAt(x, top, z, wide, top - GROUND, wide), boxAt(x, GROUND + 0.5, z, wide + 0.5, 0.5, wide + 0.5));
    for (const y of [LOW, HIGH]) build("boards", boxAt(x, y, z, wide + 0.3, 0.3, wide + 0.3));
  };
  /** An arch from the face of one pier to that of the next, as thick as they are, so that the piers widen into it. `top` says how high the concrete over it goes at a spot along it. */
  const arch = ({ axis, line, thick }: Plane, from: number, to: number, spring: number, rise: number, top: (along: number) => number) => {
    const spot = (along: number, y: number) => (axis === "x" ? at(along, y, line) : at(line, y, along));
    const STEPS = 12, half = (to - from) / 2;
    const curve = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * Math.PI).map((a) => [from + half - Math.cos(a) * half, spring + Math.sin(a) * rise]);
    curve.slice(1).forEach(([b, yb], i) => {
      const [a, ya] = curve[i], long = Math.hypot(b - a, yb - ya);
      // A tilted board makes the curve, and an upright block fills the wall over it.
      const out = spot((ya - yb) / long, (b - a) / long).sub(spot(0, 0)), deep = (Math.abs(yb - ya) * (b - a)) / long + 0.1;
      const [p, q] = [spot(a, ya), spot(b, yb)].map((end) => end.addScaledVector(out, deep / 2));
      const foot = Math.max(ya, yb), high = top(axis === "z" ? a : (a + b) / 2) - foot, middle = spot((a + b) / 2, foot + high);
      build("boards", bar("boards", p, q, thick - 0.02, deep, out), axis === "x" ? boxAt(middle.x, middle.y, line, b - a, high, thick) : boxAt(line, middle.y, middle.z, thick, high, b - a));
    });
  };
  /** The arches on both floors between two piers, under a deck whose lowest underside is `under`. They are round where there is height for it, and flatter elsewhere. */
  const arches = (wall: Plane, from: number, to: number, under: number, top: (along: number) => number = () => under) => {
    for (const [spring, over, head] of [[LOW, LEDGE, () => LEDGE], [HIGH, under, top]] as const) arch(wall, from, to, spring, Math.min((to - from) / 2, over - 0.5 - spring), head);
  };
  /** Rooms set back behind the upper arches, on a floor of their own. `lights` are spots for windows along each side: x, z and whether they face along x. */
  const rooms = (x0: number, x1: number, z0: number, z1: number, top: number, lights: [x: number, z: number][]) => {
    build("concrete_dark", slab(x0, x1, z0, z1, top, top - ROOMS));
    build("concrete", slab(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, ROOMS, 0.9));
    for (const [x, z] of lights) {
      const side = x === x0 || x === x1;
      for (const [y, high] of [[ROOMS + 3.7, 2.7], [ROOMS + 7.4, 2.6]]) if (y < top - 0.3) trim("window", boxAt(x, y, z, side ? 0.1 : 2.2, high, side ? 2.2 : 0.1));
    }
  };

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
  /** The bars of a window. It holds Pim like the glass between them would. `lit` puts a room with its lamps on behind it. */
  const glazing = ({ axis, line, thick }: Plane, [from, to, foot, head]: Hole, surface: string, lit = false) => {
    solid.push(inPlane({ axis, line, thick: 0.1 }, from, to, foot, head, surface));
    const frame = { axis, line, thick };
    for (const [a, b] of [[from, from + 0.1], [to - 0.1, to]]) trim(surface, inPlane(frame, a, b, foot, head));
    for (const [y0, y1] of [[foot, foot + 0.1], [head - 0.1, head]]) trim(surface, inPlane(frame, from, to, y0, y1));
    const bars = { axis, line, thick: 0.06 }, across = Math.max(2, Math.round((to - from) / 0.7)), up = Math.max(2, Math.round((head - foot) / 0.8));
    for (let i = 1; i < across; i++) trim(surface, inPlane(bars, from + ((to - from) * i) / across - 0.025, from + ((to - from) * i) / across + 0.025, foot, head));
    for (let i = 1; i < up; i++) trim(surface, inPlane(bars, from, to, foot + ((head - foot) * i) / up - 0.025, foot + ((head - foot) * i) / up + 0.025));
    if (lit) trim("window", inPlane({ axis, line, thick: 0.03 }, from, to, foot, head));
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
  return { steel, rope, rail, balustrade, crate, flat, pier, arch, arches, rooms, lattice, wall, glazing, sloping, stairs };
}
export type Kit = ReturnType<typeof createKit>;
