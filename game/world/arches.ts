// How decks are held up: board-marked piers that stand free from the street and widen into wide arches under the deck, with rooms between some of them. No rendering here.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "./city";
import { type Box, GROUND } from "./level";
import { boxAt } from "./place";
import { railing } from "./shapes";

export const slab = (x0: number, x1: number, z0: number, z1: number, top: number, thick: number, surface = "slab") =>
  boxAt((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, thick, z1 - z0, surface);
export const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A straight bar between two points. `deep` is its size toward `up`. */
export const bar = (surface: string, a: Vector3, b: Vector3, thick: number, deep = thick, up?: Vector3): Box => {
  const along = b.clone().sub(a);
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(a, b, up ?? (Math.abs(along.y) > along.length() * 0.99 ? at(1, 0, 0) : at(0, 1, 0))));
  return { center: a.clone().lerp(b, 0.5), half: at(thick / 2, deep / 2, along.length() / 2), turn, surface };
};

/** An upright plane: at `line`, and running along the other axis. */
export type Plane = { axis: "x" | "z"; line: number; thick: number };
/** A hole in a wall: from and to along it, then its foot and its head. */
export type Hole = [from: number, to: number, foot: number, head: number];
/** A box in such a plane. */
export const inPlane = ({ axis, line, thick }: Plane, from: number, to: number, foot: number, head: number, surface = ""): Box =>
  axis === "x" ? boxAt((from + to) / 2, head, line, to - from, head - foot, thick, surface) : boxAt(line, head, (from + to) / 2, thick, head - foot, to - from, surface);

/** Where the arches spring from their piers, and the floor of the rooms between them. */
export type Floors = { spring: number; floor: number };

/** One piece of the curve under an arch, from one spot along it to the next, and how high the concrete over it goes. */
export type Step = { from: number; to: number; top: number };
/** Concrete cast against boards, which `arches.draw.ts` shapes: a pier with a band where each arch springs, an arch, or a plain block. */
export type Cast =
  | { pier: { x: number; z: number; wide: number; top: number; springs: number[] } }
  | { arch: { wall: Plane; middle: number; half: number; spring: number; rise: number; steps: Step[]; halved: boolean } }
  | { block: Box };

export function createArches({ build, trim, solid, casts }: Tools, { spring: SPRING, floor }: Floors) {
  /** Boxes for what is drawn from `casts`. They hold Pim and throw its shadow. */
  const cast = (shape: Cast, ...boxes: Box[]) => {
    casts.push({ shape, boxes });
    solid.push(...boxes);
  };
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

  /** A square pier from the lower city up to `top`, with a slim band at each height where an arch springs. */
  const pier = (x: number, z: number, wide: number, top: number, springs = [SPRING]) =>
    cast({ pier: { x, z, wide, top, springs } }, boxAt(x, top, z, wide, top - GROUND, wide, "boards"), boxAt(x, GROUND + 0.5, z, wide + 0.5, 0.5, wide + 0.5, "boards"), ...springs.map((y) => boxAt(x, y, z, wide + 0.3, 0.3, wide + 0.3, "boards")));
  /** A plain block of the same concrete. */
  const block = (box: Box) => cast({ block: box }, { ...box, surface: "boards" });
  /** An arch from the face of one pier to that of the next, as thick as they are, so that the piers widen into it. `top` says how high the concrete over it goes at a spot along it. With `halved`, it stops at its crown and hangs out from the first pier. Returns its underside, as spots along it and their heights. */
  const arch = (wall: Plane, from: number, to: number, spring: number, rise: number, top: (along: number) => number, halved = false) => {
    const { axis, line, thick } = wall, half = (to - from) / 2;
    const spot = (along: number, y: number) => (axis === "x" ? at(along, y, line) : at(line, y, along));
    const curve = (count: number) => Array.from({ length: (halved ? count / 2 : count) + 1 }, (_, i) => (i / count) * Math.PI).map((a) => [from + half - Math.cos(a) * half, spring + Math.sin(a) * rise] as const);
    // Straight pieces this short stay within 2 cm of the curve.
    const fine = curve(24), run = from < to ? fine : fine.toReversed(), steps: Step[] = [];
    const boxes = run.slice(1).flatMap(([b, yb], i) => {
      const [a, ya] = run[i], long = Math.hypot(b - a, yb - ya);
      // A tilted board makes the curve, and an upright block fills the wall over it.
      const out = spot((ya - yb) / long, (b - a) / long).sub(spot(0, 0)), deep = (Math.abs(yb - ya) * (b - a)) / long + 0.1;
      const [p, q] = [spot(a, ya), spot(b, yb)].map((end) => end.addScaledVector(out, deep / 2));
      const high = top(axis === "z" ? a : (a + b) / 2);
      steps.push({ from: a, to: b, top: high });
      return [bar("boards", p, q, thick - 0.02, deep, out), inPlane(wall, a, b, Math.max(ya, yb), high, "boards")];
    });
    cast({ arch: { wall, middle: from + half, half: Math.abs(half), spring, rise, steps, halved } }, ...boxes);
    return curve(12);
  };
  /** An arch that stays half a meter under `over`. It is round where there is height for it, and flatter elsewhere. */
  const span = (wall: Plane, from: number, to: number, over: number, top = over) => arch(wall, from, to, SPRING, Math.min((to - from) / 2, over - 0.5 - SPRING), () => top);
  /** Rooms set back behind the arches, on a floor of their own that reaches `apron` meters out. `lights` are spots for windows along each side: x, z and whether they face along x. */
  const rooms = (x0: number, x1: number, z0: number, z1: number, top: number, lights: [x: number, z: number][], surface = "concrete_dark", apron = 0.3) => {
    build(surface, slab(x0, x1, z0, z1, top, top - floor));
    build("concrete", slab(x0 - apron, x1 + apron, z0 - apron, z1 + apron, floor, 0.9));
    for (const [x, z] of lights) {
      const side = x === x0 || x === x1;
      for (const [y, high] of [[floor + 3.7, 2.7], [floor + 7.4, 2.6]]) if (y < top - 0.3) trim("window", boxAt(x, y, z, side ? 0.1 : 2.2, high, side ? 2.2 : 0.1));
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
  return { rail, pier, block, arch, span, rooms, glazing };
}
