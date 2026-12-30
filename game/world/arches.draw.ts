// Shapes the concrete of the arches: round undersides, a raised band along their edges, and piers with chamfered corners. The boxes in `casts` stand in for it in the movement and in shadows.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { Cast } from "./arches";
import { GROUND } from "./level";
import { boxGeometry } from "./models";
import { boxPrint, madeFrom } from "./visibility";
import type { city } from "./city";

/** How many straight pieces of the drawn curve lie in each step of the solid one. */
const FINER = 2;
/** The band along the edge of an arch: how wide it is, and how far it stands out. */
const BAND = 0.4, PROUD = 0.08, DIRT = 0.06;
const CHAMFER = 0.05;
/** What the texture coordinates tell `SHUTTERED` in `stone.ts`: x counts meters from the middle of a face, and y says what part it is on. On a wall over a curve, y is the height above the curve instead. Under a curve, x follows it and y goes below zero, in meters across it. `EDGE` is the raised band, and `SEAM` the line of dirt along it. Both lie far above the height of any wall. */
const PLAIN = 0, EDGE = 1000, SEAM = 2000, FACE = 5, UNDER = -1;

/** Gathers corners into one shape. */
function gatherer() {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const u = new Vector3(), v = new Vector3();
  /** Four corners in order around a face. It has one normal, or one for each corner. */
  const quad = (corners: Vector3[], normals: Vector3 | Vector3[], at: [number, number][] | number) => {
    const first = position.length / 3, normalOf = (i: number) => (Array.isArray(normals) ? normals[i] : normals);
    corners.forEach((corner, i) => {
      position.push(...corner);
      normal.push(...normalOf(i));
      uv.push(...(typeof at === "number" ? [0, at] : at[i]));
    });
    const front = u.copy(corners[2]).sub(corners[0]).cross(v.copy(corners[3]).sub(corners[1])).dot(normalOf(0)) > 0;
    index.push(...(front ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
  };
  return { position, normal, uv, index, quad };
}
type Gatherer = ReturnType<typeof gatherer>;

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);

/** An upright post with chamfered corners, from `low` to `high`. The top can be narrower than the foot. */
function post({ quad }: Gatherer, x: number, z: number, wide: number, low: number, high: number, part: number, above = wide) {
  const ring = (size: number, y: number) => {
    const out = size / 2, inner = out - CHAMFER;
    return [[inner, out], [-inner, out], [-out, inner], [-out, -inner], [-inner, -out], [inner, -out], [out, -inner], [out, inner]].map(([dx, dz]) => new Vector3(x + dx, y, z + dz));
  };
  const foot = ring(wide, low), head = ring(above, high), lean = (wide - above) / 2 / (high - low);
  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8, middle = foot[i].clone().add(foot[next]).multiplyScalar(0.5);
    const out = i % 2 ? new Vector3(Math.sign(middle.x - x), 0, Math.sign(middle.z - z)) : new Vector3(Math.abs(middle.x - x) > CHAMFER ? Math.sign(middle.x - x) : 0, 0, Math.abs(middle.z - z) > CHAMFER ? Math.sign(middle.z - z) : 0);
    const half = i % 2 ? 0 : wide / 2 - CHAMFER;
    quad([foot[i], foot[next], head[next], head[i]], out.normalize().setY(lean).normalize(), [[-half, part], [half, part], [half, part], [-half, part]]);
  }
}
/** The level faces on top of a post or under it. */
const level = ({ quad }: Gatherer, x: number, z: number, wide: number, y: number, facing: Vector3) =>
  quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => new Vector3(x + (sx * wide) / 2, y, z + (sz * wide) / 2)), facing, PLAIN);

function drawPier(to: Gatherer, { x, z, wide, top, springs }: Extract<Cast, { pier: unknown }>["pier"]) {
  post(to, x, z, wide, GROUND, top, FACE);
  post(to, x, z, wide + 0.5, GROUND, GROUND + 0.42, PLAIN);
  post(to, x, z, wide + 0.5, GROUND + 0.42, GROUND + 0.5, PLAIN, wide + 0.34);
  level(to, x, z, wide + 0.3, GROUND + 0.5, UP);
  for (const y of springs) {
    // Rain runs off its sloping top.
    level(to, x, z, wide + 0.26, y - 0.3, DOWN);
    post(to, x, z, wide + 0.3, y - 0.3, y - 0.07, PLAIN);
    post(to, x, z, wide + 0.3, y - 0.07, y, PLAIN, wide + 2 * PROUD);
    level(to, x, z, wide + 2 * PROUD - 0.04, y, UP);
  }
}

function drawArch({ quad }: Gatherer, { wall: { axis, line, thick }, middle, half, spring, rise, steps, halved }: Extract<Cast, { arch: unknown }>["arch"]) {
  const point = (s: number, y: number, t: number) => (axis === "x" ? new Vector3(s, y, line + t) : new Vector3(line + t, y, s));
  const along = (s: number, y: number, t = 0) => point(s, y, t).sub(point(0, 0, 0));
  const deep = thick / 2, lip = deep + PROUD;
  /** A spot on the curve, given how far along it is, with the way out of the opening. */
  const spot = (s: number, top: number) => {
    const across = Math.min(1, Math.max(-1, (s - middle) / half)), y = spring + rise * Math.sqrt(1 - across * across);
    const out = along(across / half, Math.sqrt(1 - across * across) / rise).normalize();
    const beside = (far: number) => {
      const { x, y: high, z } = point(s, y, 0).addScaledVector(out, far);
      return [axis === "x" ? x : z, Math.min(high, top - 0.02)] as const;
    };
    return { s, y, out, edge: beside(BAND), seam: beside(BAND + DIRT) };
  };
  let run = 0;
  for (const { from, to, top } of steps) {
    // Even steps around the curve, not along the ground, so that its steep ends stay round.
    const [a0, a1] = [from, to].map((s) => Math.asin(Math.min(1, Math.max(-1, (s - middle) / half))));
    for (let i = 0; i < FINER; i++) {
      const [a, b] = [i, i + 1].map((k) => spot(middle + half * Math.sin(a0 + ((a1 - a0) * k) / FINER), top)), next = run + Math.hypot(b.s - a.s, b.y - a.y);
      const [inA, inB] = [a.out.clone().negate(), b.out.clone().negate()];
      quad([point(a.s, a.y, -lip), point(b.s, b.y, -lip), point(b.s, b.y, lip), point(a.s, a.y, lip)], [inA, inB, inB, inA], [[run, UNDER], [next, UNDER], [next, UNDER - 2 * lip], [run, UNDER - 2 * lip]]);
      for (const side of [-1, 1]) {
        const facing = along(0, 0, side), t = side * deep, out = side * lip;
        quad([point(a.s, a.y, t), point(b.s, b.y, t), point(b.s, top, t), point(a.s, top, t)], facing, [[a.s - middle, 0], [b.s - middle, 0], [b.s - middle, top - b.y], [a.s - middle, top - a.y]]);
        quad([point(a.s, a.y, out), point(b.s, b.y, out), point(...b.edge, out), point(...a.edge, out)], facing, [[run, EDGE], [next, EDGE], [next, EDGE], [run, EDGE]]);
        quad([point(...a.edge, t), point(...b.edge, t), point(...b.edge, out), point(...a.edge, out)], [a.out, b.out, b.out, a.out], SEAM);
        const film = side * (deep + 0.012);
        quad([point(...a.edge, film), point(...b.edge, film), point(...b.seam, film), point(...a.seam, film)], facing, SEAM);
      }
      run = next;
    }
    quad([point(from, top, -deep), point(to, top, -deep), point(to, top, deep), point(from, top, deep)], UP, PLAIN);
  }
  // Both ends, which the piers hide unless the arch stops at its crown.
  for (const [s, way, top] of [[steps[0].from, -1, steps[0].top], [steps.at(-1)!.to, 1, steps.at(-1)!.top]]) {
    const foot = spot(s, top).y;
    quad([point(s, foot, -deep), point(s, foot, deep), point(s, top, deep), point(s, top, -deep)], along(way, 0), [[-deep, FACE], [deep, FACE], [deep, FACE], [-deep, FACE]]);
    if (halved && foot > spring + rise / 2) for (const side of [-1, 1]) quad([point(s, foot, side * deep), point(s, foot, side * lip), point(s, foot + BAND, side * lip), point(s, foot + BAND, side * deep)], along(way, 0), PLAIN);
  }
}

/** All the concrete of the arches in one shape. */
export function castsGeometry(casts: (typeof city)["casts"]) {
  const all = gatherer(), counts: number[] = [];
  for (const { shape } of casts) {
    const before = all.position.length;
    if ("pier" in shape) drawPier(all, shape.pier);
    else if ("arch" in shape) drawArch(all, shape.arch);
    else {
      const box = boxGeometry(shape.block), first = before / 3, normals = box.getAttribute("normal");
      all.position.push(...box.getAttribute("position").array);
      all.normal.push(...normals.array);
      for (let i = 0; i < normals.count; i++) all.uv.push(0, Math.abs(normals.getY(i)) > 0.5 ? PLAIN : FACE);
      all.index.push(...Array.from(box.index!.array, (i) => first + i));
    }
    counts.push((all.position.length - before) / 3);
  }
  const geometry = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(all.position), 3))
    .setAttribute("normal", new BufferAttribute(new Float32Array(all.normal), 3))
    .setAttribute("uv", new BufferAttribute(new Float32Array(all.uv), 2))
    .setIndex(new BufferAttribute(new Uint32Array(all.index), 1));
  return madeFrom(geometry, (add) => casts.forEach(({ boxes }, i) => add(counts[i], boxPrint(boxes[0]))));
}
