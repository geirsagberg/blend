import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { TRACK_LENGTH, alongTrack, branch } from "./level";
import { city } from "./city";
import { modelParts, readModel } from "./models";
import { TURNOUTS, beside, blades } from "./turnout";

/** How far apart the line is looked at, how far off it a rail may lie, and how far above or below it, in meters. */
const STEP = 0.1;
const [ASIDE, UP] = [0.6, 0.03];
/** Half the way between the two rails. */
const GAUGE = 0.75;
/** Rails that meet end to end may miss each other by this much. */
const JOINT = 0.02;

type Triangle = [Vector3, Vector3, Vector3];
const cells = new Map<string, Triangle[]>();
const CELL = 8;
const cell = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
/** Files a triangle under every cell it covers, and those around them. */
function add(triangle: Triangle) {
  const span = (values: number[]) => [Math.floor(Math.min(...values) / CELL) - 1, Math.floor(Math.max(...values) / CELL) + 1];
  const [x0, x1] = span(triangle.map(({ x }) => x)), [z0, z1] = span(triangle.map(({ z }) => z));
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const key = `${x},${z}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(triangle);
  }
}

/** The triangles of one surface of a model. */
async function surfaced(variant: string, name: string) {
  const model = await readModel(await Bun.file(new URL(`../../models/${variant}.glb`, import.meta.url)).arrayBuffer());
  return modelParts(variant, model).parts.filter(({ surface }) => surface === name).flatMap(({ geometry, local }) => {
    const position = geometry.getAttribute("position"), index = geometry.index!;
    return Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(3 * i + k)).applyMatrix4(local)) as Triangle);
  });
}

// The running surface of every rail that the models lay.
for (const [variant, places] of city.spots) {
  if (!/^(rail-|tunnel-|weir-|station-track)/.test(variant)) continue;
  const model = await readModel(await Bun.file(new URL(`../../models/${variant}.glb`, import.meta.url)).arrayBuffer());
  for (const { geometry, local, surface } of modelParts(variant, model).parts) {
    if (surface !== "coach_tire") continue;
    const position = geometry.getAttribute("position"), index = geometry.index!;
    for (const place of places) {
      const matrix = place.clone().multiply(local);
      for (let i = 0; i < index.count; i += 3) add([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(matrix)) as Triangle);
    }
  }
}
// The blades move, so they are not among the models that stand still.
TURNOUTS.forEach((_, end) => {
  for (const [a, b] of blades(end, 0).rails.flat()) add([a, b, b]);
});

const off = new Vector3();
/** Whether a rail head lies at a spot, where the line runs along `way`. */
function railed(spot: Vector3, way: Vector3) {
  return cells.get(cell(spot.x, spot.z))?.some((triangle) => {
    let [first, last, left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (const corner of triangle) {
      off.copy(corner).sub(spot);
      const along = off.x * way.x + off.z * way.z, aside = off.z * way.x - off.x * way.z;
      [first, last, left, right, low, high] = [Math.min(first, along), Math.max(last, along), Math.min(left, aside), Math.max(right, aside), Math.min(low, off.y), Math.max(high, off.y)];
    }
    return first <= JOINT && last >= -JOINT && left <= ASIDE && right >= -ASIDE && low <= UP && high >= -UP;
  }) ?? false;
}

/** At a crossing the flanges pass through a gap in the inner rails. */
const frogs = TURNOUTS.map(({ frog }, end) => beside(end, 0, frog[0], -GAUGE));

/** The stretches of a line where a rail is missing, as meters along it. */
function breaks(length: number, at: (along: number, out: Vector3) => Vector3) {
  const gaps: { from: number; to: number; side: number; spot: string }[] = [];
  const [spot, a, b] = [new Vector3(), new Vector3(), new Vector3()];
  for (const side of [-1, 1]) for (let along = STEP; along < length - STEP; along += STEP) {
    const way = at(along + STEP, b).sub(at(along - STEP, a)).setY(0).normalize();
    at(along, spot).add(off.set(-way.z * side * GAUGE, 0, way.x * side * GAUGE));
    if (railed(spot, way) || frogs.some((frog) => frog.distanceTo(spot) < 0.6)) continue;
    const last = gaps.at(-1);
    if (last && last.side === side && along - last.to < 2 * STEP) last.to = along;
    else gaps.push({ from: along, to: along, side, spot: spot.toArray().map((n) => n.toFixed(2)).join(",") });
  }
  return gaps.map(({ from, to, side, spot }) => `${from.toFixed(1)}..${to.toFixed(1)} side ${side} at ${spot}`);
}

test("both rails run without a break all the way round the line", () => {
  expect(breaks(TRACK_LENGTH, alongTrack)).toEqual([]);
});

test("both rails run without a break all the way along the branch", () => {
  expect(breaks(branch.length, (along, out) => branch.at(along, out))).toEqual([]);
});

/** Whether one of the triangles lies under or over a spot, within a hand of its height. */
function covered(spot: Vector3, triangles: Triangle[]) {
  return triangles.some(([a, b, c]) => {
    const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(det) < 1e-6) return false;
    const u = ((b.z - c.z) * (spot.x - c.x) + (c.x - b.x) * (spot.z - c.z)) / det;
    const v = ((c.z - a.z) * (spot.x - c.x) + (a.x - c.x) * (spot.z - c.z)) / det;
    return u >= -1e-3 && v >= -1e-3 && u + v <= 1 + 1e-3 && Math.abs(u * a.y + v * b.y + (1 - u - v) * c.y - spot.y) < 0.1;
  });
}

/** Where one piece of a walk ends and the next begins, at `x` out from the line, for pieces `long` meters long. */
function joints(places: Matrix4[], long: number, x: number) {
  const ends = places.map((place) => [long / 2, -long / 2].map((z) => new Vector3(x, 0, z).applyMatrix4(place)));
  return ends.flatMap(([, end], i) => ends.flatMap(([start], j) => (i !== j && start.distanceTo(end) < 1.5 ? [{ i, j, end, start }] : [])));
}

/** The joints of a walk that show daylight, `out` from the line and `up` from the rail head. */
async function holes(variants: string[], long: number, out: number[], up: number) {
  const places = variants.flatMap((variant) => city.spots.get(variant)!.map((place) => ({ variant, place })));
  const decks = new Map(await Promise.all(variants.map(async (variant) => [variant, await surfaced(variant, "tunnel_walk")] as const)));
  const laid = places.map(({ variant, place }) => decks.get(variant)!.map((triangle) => triangle.map((corner) => corner.clone().applyMatrix4(place)) as Triangle));
  return out.flatMap((x) => joints(places.map(({ place }) => place), long, x).flatMap(({ i, j, end, start }) => {
    const spot = end.clone().lerp(start, 0.5).add(new Vector3(0, up, 0));
    return covered(spot, [...laid[i], ...laid[j]]) ? [] : [`${x} m out at ${spot.toArray().map((n) => n.toFixed(2)).join(",")}`];
  }));
}

test("the handrails of the walk meet on every bend", () => {
  const apart = joints(city.spots.get("rail-walk")!, 6, 2.15).filter(({ end, start }) => end.distanceTo(start) > JOINT);
  expect(apart.map(({ end }) => end.toArray().map((n) => n.toFixed(2)).join(","))).toEqual([]);
});

test("neither walk beside the line has a gap where one length meets the next", async () => {
  expect(await holes(["rail-walk"], 6, [1.4, 1.75, 2.1], -0.19)).toEqual([]);
  expect(await holes(["tunnel-ring", "tunnel-niche", "tunnel-patched", "tunnel-shaft"], 3, [2.25, 2.9, 3.4], 0.55)).toEqual([]);
});

test("no air shaft comes up through another stretch of the line", () => {
  const spot = new Vector3();
  for (const shaft of city.spots.get("tunnel-shaft")!) {
    const at = new Vector3().setFromMatrixPosition(shaft);
    for (let along = 0; along < branch.length; along += 1) {
      branch.at(along, spot);
      expect(spot.y > at.y + 5 && spot.y < at.y + 25 && Math.hypot(spot.x - at.x, spot.z - at.z) < 6).toBe(false);
    }
  }
});
