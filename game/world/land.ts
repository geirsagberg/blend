// The ground of the hills as a grid of triangles. `hills.draw.ts` draws it, and feet and lines meet the same triangles.
import { Quaternion, Vector3 } from "three";
import { PLACES } from "../places";
import { HEAD, LAND, groundAt } from "./hills";
import { type Box, GROUND, TUNNEL_TOP, WATER, branchBy } from "./level";

/** Lines of a grid from `from` to `to` that also run along the edges of every place, so that its land fits in exactly. */
function lines(stops: [number, number][], from: number, edges: number[]) {
  const out = [from];
  for (const [to, step] of stops) {
    const start = out[out.length - 1];
    const count = Math.round(Math.abs(to - start) / step);
    for (let i = 1; i <= count; i++) out.push(start + ((to - start) * i) / count);
  }
  const [low, high] = [Math.min(...out), Math.max(...out)];
  return [...new Set([...out.filter((v) => edges.every((edge) => Math.abs(edge - v) > 0.8)), ...edges.filter((v) => v > low && v < high)])].sort((a, b) => a - b);
}
const outward = lines([[134, 2.4], [262, 3.2], [LAND.out, 11]], 104, PLACES.flatMap(({ area: [x0, x1] }) => [Math.abs(x0), Math.abs(x1)]));
const middle = Array.from({ length: 25 }, (_, i) => (i / 12 - 1) * 104).slice(1, -1);
export const xs = [...outward.map((x) => -x).reverse(), ...middle, ...outward];
export const zs = lines([[-480, 3.2], [LAND.down, 4.5]], HEAD, PLACES.flatMap(({ area: [, , z0, z1] }) => [z0, z1])).concat(lines([[LAND.up, 9]], HEAD, []).slice(1));
/** The height of the land where the lines cross, by row along the valley. */
export const height = zs.map((z) => xs.map((x) => groundAt(x, z)));

/** Whether a place draws the land of a spot itself. */
export const ofPlace = (x: number, z: number) => PLACES.some(({ hilly, area: [x0, x1, z0, z1] }) => !hilly && x > x0 && x < x1 && z > z0 && z < z1);
/** Under the city and the sea the land is left out. */
export const floorAt = (z: number) => (z < -470 ? WATER : GROUND) - 5;
/** Which way a square is cut into two triangles. The shorter diagonal follows ledges better. */
export const cutsAcross = (i: number, k: number) => Math.abs(height[k][i] - height[k + 1][i + 1]) < Math.abs(height[k][i + 1] - height[k + 1][i]);

const wide = xs.length - 1;
/** Whether each square is there to stand on. A place brings its own land, and the hill makes way for the branch at the mouth of a tunnel. */
const firm = Uint8Array.from({ length: wide * (zs.length - 1) }, (_, at) => {
  const [i, k] = [at % wide, Math.floor(at / wide)];
  const [x, z] = [(xs[i] + xs[i + 1]) / 2, (zs[k] + zs[k + 1]) / 2];
  const corners = [height[k][i], height[k][i + 1], height[k + 1][i], height[k + 1][i + 1]];
  const [low, high] = [Math.min(...corners), Math.max(...corners)];
  const reach = 2.6 + Math.hypot(xs[i + 1] - xs[i], zs[k + 1] - zs[k]) / 2;
  const inTheWay = branchBy(x, z).some(({ at }) => Math.hypot(at.x - x, at.z - z) < reach && high > at.y && low < at.y + TUNNEL_TOP);
  return Number(high >= floorAt(z) && !ofPlace(x, z) && !inTheWay);
});

/** For every meter from the first line on, the last line before it. */
const index = (all: number[]) => {
  let at = 0;
  return Uint16Array.from({ length: Math.ceil(all[all.length - 1] - all[0]) }, (_, meter) => {
    while (all[at + 1] <= all[0] + meter) at++;
    return at;
  });
};
const [byX, byZ] = [index(xs), index(zs)];

/** How high the land is at a spot, and which way it faces. NaN where there is none. */
export function landAt(x: number, z: number, facing?: Vector3) {
  if (!(x >= xs[0] && x < xs[wide] && z >= zs[0] && z < zs[zs.length - 1])) return Number.NaN;
  let [i, k] = [byX[Math.floor(x - xs[0])], byZ[Math.floor(z - zs[0])]];
  while (xs[i + 1] <= x) i++;
  while (zs[k + 1] <= z) k++;
  if (!firm[k * wide + i]) return Number.NaN;
  const [w, d] = [xs[i + 1] - xs[i], zs[k + 1] - zs[k]];
  const [u, v] = [(x - xs[i]) / w, (z - zs[k]) / d];
  const [a, b, c, e] = [height[k][i], height[k][i + 1], height[k + 1][i], height[k + 1][i + 1]];
  // Each triangle keeps two sides of the square. They give its rise along x and along z.
  const across = cutsAcross(i, k);
  const [dx, dz] = across ? (v > u ? [e - c, c - a] : [b - a, e - b]) : u + v < 1 ? [b - a, c - a] : [e - c, e - b];
  facing?.set(-dx / w, 1, -dz / d).normalize();
  return across || u + v < 1 ? a + u * dx + v * dz : e - (1 - u) * dx - (1 - v) * dz;
}

/** Where a spot is: beside the land, over it, in a tunnel (3.5 m to each side) or in the hill itself. */
const [BESIDE, OVER, TUNNEL, INSIDE] = [0, 1, 2, 3];
function whereIs(x: number, y: number, z: number) {
  const depth = landAt(x, z) - y;
  if (Number.isNaN(depth)) return BESIDE;
  if (depth <= 0) return OVER;
  return depth > 1.5 && branchBy(x, z).some(({ at }) => Math.hypot(at.x - x, at.z - z) < 4 && y > at.y - 1 && y < at.y + TUNNEL_TOP + 0.5) ? TUNNEL : INSIDE;
}
export const insideHill = (x: number, y: number, z: number) => whereIs(x, y, z) === INSIDE;

const point = new Vector3();
/** Distance along a ray to where it meets the hill, or Infinity. */
export function landAlong(origin: Vector3, direction: Vector3, length: number) {
  const count = Math.max(1, Math.ceil((Math.hypot(direction.x, direction.z) * length) / 1.5));
  const at = (away: number) => {
    point.copy(origin).addScaledVector(direction, away);
    return whereIs(point.x, point.y, point.z);
  };
  let last = at(0);
  for (let i = 1; i <= count; i++) {
    let [before, after] = [(length * (i - 1)) / count, (length * i) / count];
    const now = at(after);
    // The way between a tunnel and the open is through its mouth, where there is no land.
    if (last !== INSIDE && now !== last && (now === INSIDE || (last !== BESIDE && now !== BESIDE))) {
      while (after - before > 1e-4) {
        const half = (before + after) / 2;
        if (at(half) === last) before = half;
        else after = half;
      }
      return after;
    }
    last = now;
  }
  return Number.POSITIVE_INFINITY;
}

/** Stands for the land among the boxes that can be touched. It leans, as hills do, and lies out of everyone's way. */
export const hill: Box = { center: new Vector3(0, -1000, 0), half: new Vector3(), turn: new Quaternion(0.1, 0, 0, 0.995), surface: "hillside" };
