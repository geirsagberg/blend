// The hills on both sides of the valley, as plain data: the shape of the land, and the homes, walls, roads and woods on it. No rendering here.
// Around a place the ground returns to a plain slope, or runs on from the place's own land. `land.ts` makes the ground solid, and `hills.draw.ts` draws it.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "./city";
import { type Box, GROUND, QUAY, WATER, fromBranch, shapedLand, tunnelUnder } from "./level";
import { type Spot, lower, matrixAt, noise, random, sunk } from "./place";
import { PLACES, placeAt } from "../places";
import type { Place } from "../places/place";
import { type Terrace, earthAtDoor, laySteps, planSteps, spotsAlong } from "./hill-steps";
import { type Shape, part } from "./shapes";

const { lerp, smoothstep } = MathUtils;
/** The plain slope starts here, this far from the middle of the valley, and climbs 0.8 m for every meter. */
const FOOT = 116;
const SLOPE = 0.8;
const plain = (out: number) => GROUND - 1.5 + (out - FOOT) * SLOPE;
/** Within this distance of a place the ground is that of the place, or the plain slope. */
const REACH = 12;
/** Up the valley the two hills meet from here on. */
export const HEAD = 168;
/** Where the headlands sink into the sea, left and right. */
const TIP = [-880, -830];
/** The land that is drawn and solid: how far out it goes, and how far up and down the valley. */
export const LAND = { out: 400, up: 400, down: -900 };

const rough = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.29 + noise(x * 4.3 + 19, z * 4.3) * 0.16;
const PLACE_LIMIT2 = (REACH + 26) * (REACH + 26);

/** Where the hill breaks off into bare rock, from 0 to 1. */
function bare(x: number, z: number) {
  const out = Math.abs(x);
  const low = 1 - smoothstep(plain(out), -20, 45);
  const sea = smoothstep(-z, 400, 560);
  return smoothstep(noise(z / 52 + (x < 0 ? 40 : 90), out / 40) + 0.16 * low + 0.2 * sea * low, 0.52, 0.7);
}

/** How high the land is at a spot on the map. In the valley between the hills it lies under the city. */
export function groundAt(x: number, z: number) {
  const side = x < 0 ? 0 : 1;
  const out = Math.abs(x);
  const seed = side * 50 + 11;
  const sea = smoothstep(-z, 455, 500);
  const u = out - FOOT - 7 * noise(z / 46, seed) * (1 + sea);
  // Spurs run down towards the valley with gullies between them.
  const along = z + 0.35 * out;
  const fold = 1 - Math.abs(2 * noise(along / 74 + seed, out / 230) - 1);
  let y = plain(out) + smoothstep(u, 0, 65) * (34 * (fold - 0.55) + 15 * (noise(along / 31 + seed, out / 70) - 0.5)) + sea * 8 * (1 - Math.exp(-Math.max(0, u) / 5));
  // The crest dips and rises, and comes down to the water at the headland.
  const fall = Math.max(0, (-430 - z) / (-430 - TIP[side]));
  const crest = lerp(88 + 46 * (noise(z / 130 + seed, 3) - 0.5) + 22 * (noise(z / 47 + seed, 9) - 0.5), WATER - 12, fall);
  y = lower(y, crest + 9 * (noise(x / 45, z / 45) - 0.5) - 0.1 * Math.max(0, out - 270), 26);
  // Ledges: steps of rock with a shelf on each.
  const step = 13;
  const level = (y + 9 * noise(z / 33, out / 60 + seed)) / step;
  const part = level - Math.floor(level);
  const rock = bare(x, z);
  y += rock * step * 0.95 * (smoothstep(part, 0.56, 0.86) - part) + rock * 4.5 * (Math.abs(noise(z / 7.5, out / 26 + seed) - 0.5) - 0.2);
  y += smoothstep(u, 0, 20) * 3.4 * (rough(x / 13, z / 13) - 0.5);
  if (u < 0) y = Math.max(-60, plain(out) + u * 2);
  if (z > HEAD - 40) y = -lower(-y, -Math.min(75, GROUND - 1 + 0.55 * (z - HEAD) + 14 * (noise(x / 40, z / 40) - 0.5)), 14);
  let nearest: Place | undefined;
  let best2 = PLACE_LIMIT2;
  for (let i = 0; i < PLACES.length; i++) {
    const place = PLACES[i];
    const [x0, x1, z0, z1] = place.area;
    const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
    const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
    const d2 = dx * dx + dz * dz;
    if (d2 < best2) { best2 = d2; nearest = place; }
  }
  if (nearest !== undefined) {
    const wild = smoothstep(Math.sqrt(best2), REACH, REACH + 26);
    if (wild < 1) y = lerp(nearest.ground?.(x, z) ?? plain(out), y, wild);
  }
  return shapedLand(x, z, y);
}

/** How thick the woods stand, from 0 to 1. They fill the gullies and cover the crest. */
export function woodsAt(x: number, z: number, y = groundAt(x, z)) {
  if (y < (z < QUAY ? WATER + 3 : GROUND + 1)) return 0;
  return smoothstep(rough(z / 44 + 5, x / 44) + 0.26 * smoothstep(y, 30, 65) - 0.1 * bare(x, z), 0.27, 0.41);
}

/** Half the width of the gate in the wall along the terrace, and how far the terrace reaches out from the front. */
const GATE = 0.6;
const TERRACE = 1.5;
/** The solid parts of the homes. The front is at z = 0 and the hill behind it. Along the terrace runs a low wall, with a gate before the door. */
const home = (wide: number, high: number, deep: number, door: number): Shape[] => {
  const end = wide / 2 + 0.7;
  const wall = (x0: number, x1: number) => part("drystone", (x0 + x1) / 2, 0.51, 1.35, x1 - x0, 1.02, 0.4);
  return [part("concrete", 0, high / 2, -deep / 2, wide, high, deep), part("concrete", 0, -4.5, -1, wide + 1.4, 9, 5), wall(-end, door - GATE), wall(door + GATE, end)];
};
/** The homes by their models: width, height and depth, and where the front door stands. */
const HOME_KINDS: Record<string, { size: [number, number, number]; door: number }> = {
  "hill-villa": { size: [9, 7.4, 7], door: 1.05 },
  "hill-cottage": { size: [7, 4.4, 6], door: 0 },
  "hill-long": { size: [13, 7.2, 7], door: -0.95 },
  "hill-steps": { size: [10, 6.4, 7], door: 1.175 },
  "hill-tower": { size: [6.4, 10.6, 6.4], door: 1.45 },
};
const HOMES = Object.keys(HOME_KINDS);
/** Where the front door stands along each front. */
export const HILL_DOORS = Object.fromEntries(HOMES.map((name) => [name, HOME_KINDS[name].door]));
export const HILL_SHAPES: Record<string, Shape[]> = Object.fromEntries(HOMES.map((name) => [name, home(...HOME_KINDS[name].size, HOME_KINDS[name].door)]));

/** Spots around another one, the nearest first. */
const NEARBY = Array.from({ length: 289 }, (_, i) => [(i % 17) - 8, Math.floor(i / 17) - 8].map((n) => n * 1.5)).filter(([x, z]) => x || z).sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d));

/** Groups of homes: side, how far along the valley, how far out, and how many. */
const HAMLETS = [
  [-1, -414, 182, 5], [-1, 104, 182, 5], [-1, 22, 150, 6], [-1, -78, 196, 5], [-1, -170, 146, 5], [-1, -262, 188, 6], [-1, -362, 152, 5], [-1, -452, 196, 5], [-1, -520, 160, 3],
  [-1, 262, 74, 5], [1, 246, 30, 4], [1, 128, 160, 5], [1, 46, 190, 6], [1, -62, 150, 5], [1, -150, 192, 4], [1, -236, 158, 6], [1, -300, 196, 5], [1, -388, 158, 5], [1, -468, 190, 3],
];

/** Whether a spot on the map lies over a box that stands upright. */
const isOver = ({ center, half, turn }: Box, x: number, z: number) => {
  const from = new Vector3(x - center.x, 0, z - center.z).applyQuaternion(turn.clone().invert());
  return Math.abs(from.x) < half.x && Math.abs(from.z) < half.z;
};

/** Lays out what is on the hills, and makes them solid. `landAt` is the land as it is drawn, in triangles, so that every tree meets it. */
export function layOutHills({ build, trim, put, solid }: Tools, landAt: (x: number, z: number, facing?: Vector3) => number) {
  const roll = random(1893);
  /** Where something stands already: a spot and the room it needs. */
  const taken: [number, number, number][] = PLACES.flatMap(({ outside }) => outside ?? []);
  const isFree = (x: number, z: number, room: number) => taken.every(([tx, tz, r]) => Math.hypot(tx - x, tz - z) > r + room);
  const wild = (x: number, z: number, room = 4) => !placeAt(x, z, room, room) && fromBranch(x, z) > room + 7;

  const facing = new Vector3(0, 1, 0);
  /** How high a tree stands on the land at a spot. */
  const rooted = (name: string, x: number, z: number, scale: number) => {
    const drawn = landAt(x, z, facing);
    return Number.isNaN(drawn) ? groundAt(x, z) - 0.5 : drawn - sunk(name, scale, facing);
  };

  /** The line that keeps to one height along a hill, or climbs from `y0` to `y1`, evened out over the gullies. */
  const trace = (side: number, z0: number, z1: number, y0: number, y1 = y0) => {
    const count = Math.max(2, Math.round(Math.abs(z1 - z0) / 5));
    const line = Array.from({ length: count + 1 }, (_, i) => {
      const [z, y] = [lerp(z0, z1, i / count), lerp(y0, y1, i / count)];
      let out = FOOT;
      while (out < 300 && groundAt(side * out, z) < y) out += 1.5;
      return new Vector3(side * out, y, z);
    });
    return line.map((point, i) => {
      const near = line.slice(Math.max(0, i - 2), i + 3);
      return point.clone().setX(near.reduce((sum, { x }) => sum + x, 0) / near.length);
    });
  };
  const homes: { terrace: Terrace; scale: number; shrubs: Spot[] }[] = [];
  /** Whether a garden wall here would stand before a front door. */
  const shutsIn = ({ x, y, z }: Vector3) => homes.some(({ terrace }) => {
    const { x: front, z: ahead } = new Vector3(terrace.door, 0, terrace.wall).applyMatrix4(matrixAt(terrace));
    return Math.hypot(front - x, ahead - z) < 7 && Math.abs(y - terrace.y) < 4;
  });
  /** A row of boxes along a line. `over` and `off` move them up and towards the valley. */
  const along = (line: Vector3[], surface: string, wide: number, high: number, over = 0, off = 0, onlyDrawn = false) => {
    const laid: Box[] = [];
    line.slice(1).forEach((b, i) => {
      const a = line[i];
      const way = b.clone().sub(a);
      const middle = a.clone().add(b).multiplyScalar(0.5);
      if (!wild(middle.x, middle.z, 14) || way.length() > 14 || shutsIn(middle)) return;
      const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(b, a, new Vector3(0, 1, 0)));
      const box: Box = { center: middle.add(new Vector3(-Math.sign(a.x) * off, over - high / 2, 0)), half: new Vector3(wide / 2, high / 2, way.length() / 2 + (onlyDrawn ? 0.22 : 0.25)), turn, surface };
      (onlyDrawn ? trim : build)(surface, box);
      laid.push(box);
    });
    return laid;
  };
  const line = (points: Vector3[], room: number) => points.forEach(({ x, z }) => taken.push([x, z, room]));
  /** A garden behind a wall, along the hill. */
  const garden = (side: number, z0: number, z1: number, y: number, rows: number) => {
    for (let row = 0; row < rows; row++) {
      const cut = roll() * 7;
      const high = 1.1 + roll() * 0.7;
      // The wall stops where the hill falls away under it.
      const runs: Vector3[][] = [[]];
      for (const point of trace(side, z0 - cut * roll(), z1 + cut, y + row * 5.6)) {
        if (point.y + high - groundAt(point.x - side * 4.2, point.z) < 4.2) runs[runs.length - 1].push(point);
        else runs.push([]);
      }
      for (const wall of runs) if (wall.length > 2) {
        const beds = along(wall, "drystone", 5.4, 8, high, 1);
        along(wall, "soil", 4.84, 0.14, high + 0.01, 0.74, true);
        along(wall, "limestone", 0.5, 0.35, high + 0.02, 3.47, true);
        line(wall, 3.4);
        for (const point of wall) if (wild(point.x, point.z, 14)) {
          const { x, y: level, z } = point;
          const plant = shutsIn(point) ? () => {} : put;
          const top = level + high;
          const foot = x - side * (4.6 + roll());
          if (roll() < 0.62) plant("hill-scrub", { x: x - side * 1.4, y: top - 0.5, z: z + roll() * 2, turn: roll() * 6, scale: 0.42 + roll() * 0.25 });
          if (roll() < 0.4) plant("hill-scrub", { x: x - side * 2.65, y: top - 0.21, z: z + roll() * 3, turn: roll() * 6, scale: 0.26 + roll() * 0.16 });
          if (roll() < 0.6) plant("hill-scrub", { x: foot, y: groundAt(foot, z) - 0.3, z: z + roll() * 3, turn: roll() * 6, scale: 0.35 + roll() * 0.3 });
          if (roll() < 0.34) {
            const [at, turn, scale] = [x + side * 0.6, roll() * 6, 0.42 + roll() * 0.18];
            // Where the wall leaves a gap, or the hill spills over it, the tree stands on the land.
            const land = rooted("hill-oak-1", at, z, scale);
            plant("hill-oak-1", { x: at, y: beds.some((bed) => isOver(bed, at, z)) ? Math.max(top, land) : land, z, turn, scale });
          }
        }
      }
    }
  };

  // A road climbs each hill from the city.
  for (const [side, z0, z1, y1] of [[-1, 60, -430, 34], [1, -400, 120, 40]]) {
    const road = trace(side, z0, z1, GROUND + 6, y1);
    along(road, "drystone", 5.6, 9, 0.5, 0.9);
    along(road, "gravel", 4.6, 0.3, 0.62, 0.8, true);
    along(road, "drystone", 0.45, 1, 1.35, 3.5);
    for (const { x, z } of road) if (wild(x, z, 14) && roll() < 0.95) {
      const name = roll() < 0.45 ? "hill-oak-0" : "hill-scrub";
      const spot = { x: x - side * (4.8 + roll() * 2), z: z + roll() * 4, turn: roll() * 6, scale: 0.5 + roll() * 0.4 };
      put(name, { ...spot, y: name === "hill-scrub" ? groundAt(x - side * 5.4, z) - 0.6 : rooted(name, spot.x, spot.z, spot.scale) });
    }
    line(road, 5);
  }

  // Homes stand in small groups where the hill leaves room, and look out over the valley.
  /** The way down from a spot. */
  const down = (x: number, z: number) => {
    const way = new Vector3(groundAt(x - 6, z) - groundAt(x + 6, z), 0, groundAt(x, z - 6) - groundAt(x, z + 6)).normalize();
    return way.add(new Vector3(z < HEAD ? -Math.sign(x) * 0.8 : 0, 0, z < HEAD ? 0 : -0.8)).normalize();
  };
  type Site = ReturnType<typeof siteAt>;
  const siteAt = (x: number, at: number) => {
    const way = down(x, at);
    const [front, back] = [groundAt(x + way.x * 1.5, at + way.z * 1.5), groundAt(x - way.x * 7, at - way.z * 7)];
    return { x, at, way, front, back };
  };
  const levelOf = ({ front, back }: Site) => Math.max(front + 0.8, back - 5.6);
  const isOpen = ({ x, at, way, front, back }: Site) => isFree(x - way.x * 3, at - way.z * 3, 8) && wild(x, at, 14) && back - front <= 9.5 && front >= -16;
  for (const [side, z, out, count] of HAMLETS) {
    for (let placed = 0, tries = 0; placed < count && tries < 60; tries++) {
      const spread = 9 + tries * 0.55;
      // Of a few spots, the most level one is built on.
      const [spot] = Array.from({ length: 4 }, () => siteAt(side * (out + (roll() - 0.5) * 2 * spread), z + (roll() - 0.5) * 2.6 * spread)).sort((a, b) => a.back - a.front - b.back + b.front);
      if (!isOpen(spot)) continue;
      const kind = spot.back - levelOf(spot) > 3 ? HOMES.filter((name) => name !== "hill-cottage") : HOMES;
      const name = kind[Math.floor(roll() * kind.length)];
      const [skew, scale] = [(roll() - 0.5) * 0.3, 0.92 + roll() * 0.2];
      const { size: [wide], door } = HOME_KINDS[name];
      /** The home on its terrace at a site. Where the hill would bury the door, it stands higher. */
      const terraceAt = (site: Site): Terrace => {
        const terrace = { x: site.x, y: levelOf(site), z: site.at, turn: Math.atan2(site.way.x, site.way.z) + skew, door: door * scale, wall: TERRACE * scale, end: (wide / 2 + 0.7) * scale };
        return { ...terrace, y: terrace.y + earthAtDoor(terrace, landAt) };
      };
      // Where no steps would reach ground to walk on, the home stands a little to the side.
      const works = (site: Site) => {
        const terrace = terraceAt(site);
        return terrace.y - levelOf(site) < 0.5 && planSteps(terrace, landAt, solid);
      };
      const site = works(spot) ? spot : NEARBY.map(([dx, dz]) => siteAt(spot.x + dx, spot.at + dz)).find((site) => isOpen(site) && works(site)) ?? spot;
      const { x, at, way } = site;
      const terrace = terraceAt(site);
      put(name, { ...terrace, scale });
      const shrubs: Spot[] = [];
      homes.push({ terrace, scale, shrubs });
      // Nothing tall grows in front of the windows.
      taken.push([x - way.x * 2, at - way.z * 2, 7], [x + way.x * 9, at + way.z * 9, 6]);
      placed++;
      /** A spot beside the home: `along` the hill and `ahead` of the wall. */
      const near = (along: number, ahead: number) => [x + way.x * ahead - way.z * along, at + way.z * ahead + way.x * along] as const;
      // Gardens hide the foot of the wall.
      for (let i = 0; i < 6; i++) {
        const [bx, bz] = near((i / 5 - 0.5) * 17, 2.6 + roll() * 3);
        shrubs.push({ x: bx, y: groundAt(bx, bz) - 0.4, z: bz, turn: roll() * 6, scale: 0.4 + roll() * 0.3 });
      }
      const beside = (roll() < 0.5 ? -1 : 1) * (8 + roll() * 2);
      const luck = roll();
      if (luck < 0.42) for (let i = 0; i < 1 + luck * 7; i++) {
        const [tx, tz] = near(beside + i * 1.7, 1 - i * 2.6);
        const [turn, scale] = [roll() * 6, 0.75 + roll() * 0.45];
        put("hill-cypress", { x: tx, y: rooted("hill-cypress", tx, tz, scale), z: tz, turn, scale });
        taken.push([tx, tz, 2]);
      } else if (luck < 0.54) {
        const [tx, tz] = near(beside, 0);
        const [turn, scale] = [roll() * 6, 0.8 + roll() * 0.3];
        put("hill-blossom", { x: tx, y: rooted("hill-blossom", tx, tz, scale), z: tz, turn, scale });
        taken.push([tx, tz, 4]);
      }
    }
    if (z > HEAD) continue;
    const y = groundAt(side * (out - 26), z);
    if (y > -14) garden(side, z + 14 + roll() * 12, z - 12 - roll() * 14, y, 1 + Math.floor(roll() * 3));
    // A stair goes straight up to them where the hill is not too steep.
    const at = z + (roll() - 0.5) * 8;
    const steps = Array.from({ length: 24 }, (_, i) => new Vector3(side * (out - 44 + i * 2.2), groundAt(side * (out - 44 + i * 2.2), at), at));
    const climb = steps.slice(0, 1);
    for (const step of steps.slice(1)) {
      if (Math.abs(step.y - climb[climb.length - 1].y) > 2.9 || !isFree(step.x, at, 1.5)) break;
      climb.push(step);
    }
    if (climb.length > 6 && climb[0].y > GROUND + 1) {
      along(climb, "drystone", 1.8, 1.4, 0.25);
      line(climb, 1.8);
    }
  }
  // Old terraces between the groups, where fruit grows.
  for (const [side, z, y, long, rows] of [[-1, 62, 22, 40, 3], [-1, -122, 6, 46, 2], [-1, -215, 30, 38, 3], [-1, -316, 4, 36, 2], [-1, -410, 28, 34, 2], [1, 88, 8, 40, 3], [1, -8, 26, 44, 3], [1, -192, 10, 36, 3], [1, -268, 28, 34, 2], [1, -346, 12, 40, 3]])
    garden(side, z + long / 2, z - long / 2, y, rows);

  // From every front door steps lead down to the slope, between what stands there by now.
  for (const { terrace, scale, shrubs } of homes) {
    const steps = planSteps(terrace, landAt, solid);
    const spots = steps ? spotsAlong(steps) : [];
    if (steps) laySteps(steps, terrace, { build, trim, put, solid }, landAt);
    for (const spot of spots) taken.push([spot.x, spot.z, 1.5]);
    for (const shrub of shrubs) if (spots.every((spot) => Math.hypot(spot.x - shrub.x, spot.z - shrub.z) > 0.8 + 2.6 * shrub.scale!)) put("hill-scrub", shrub);
  }

  // Where the hill meets the city it is held back by a wall of one height, with planting on top.
  const top = GROUND + 5.2;
  for (const side of [-1, 1]) {
    /** Where the wall runs, from one end to the other down the valley. */
    const runs: { from: number; to: number }[] = [];
    for (let z = 160; z > QUAY + 14; ) {
      const long = 12 + Math.floor(roll() * 4) * 7;
      // An unused draw. Without it, everything planted from here on would move.
      roll();
      if (roll() < 0.8) for (let k = 0; k < long; k += 7) {
        const at = z - k - 3.5;
        if (!wild(side * 118, at, 5)) continue;
        const last = runs.at(-1);
        if (last && at + 3.5 >= last.to) last.to = at - 3.5;
        else runs.push({ from: at + 3.5, to: at - 3.5 });
        for (let i = 0; i < 2; i++) put("hill-scrub", { x: side * (115.6 + roll() * 3), y: top - 0.4, z: at + (i - 0.5) * 3.4, turn: roll() * 6, scale: 0.36 + roll() * 0.34 });
        if (roll() < 0.35) put("hill-oak-0", { x: side * 119, y: top - 0.3, z: at, turn: roll() * 6, scale: 0.55 + roll() * 0.3 });
        taken.push([side * 118, at, 3]);
      }
      z -= long;
    }
    for (const { from, to } of runs) {
      // The blocks of a run meet without a gap or an overlap.
      const count = Math.round((from - to) / 7);
      const long = (from - to) / count;
      for (let i = 0; i < count; i++) {
        const box = (x: number, wide: number, y: number, high: number): Box => ({ center: new Vector3(side * x, y - high / 2, from - (i + 0.5) * long), half: new Vector3(wide / 2, high / 2, long / 2), turn: new Quaternion(), surface: "wall" });
        build("ashlar", box(118.4, 8.4, top, 9));
        trim("limestone", box(114.4, 0.7, top + 0.3, 0.32));
        // The hill has slid out over the stones behind the coping and taken root there. The grass stops just short of the ends of a run.
        const grass = box(118.62, 7.7, top + 0.12, 0.2);
        const [start, end] = [i ? 0 : 0.04, i < count - 1 ? 0 : 0.04];
        grass.center.z += (end - start) / 2;
        grass.half.z -= (start + end) / 2;
        trim("hillside", grass);
        // It stands on a footing course, and water from the hill runs off in a gutter along it.
        trim("ashlar", box(114.3, 0.7, GROUND + 0.46, 0.6));
        trim("kerb", box(113.82, 0.3, GROUND + 0.075, 0.2), box(113.32, 0.18, GROUND + 0.13, 0.25));
        trim("setts_dark", box(113.54, 0.28, GROUND + 0.05, 0.1));
      }
    }
  }

  // Woods fill the gullies and stand along the crest. Scrub clings to the rock, and here and there a single tree stands over the rest.
  const CELL = 6.4;
  const steep = (x: number, z: number) => Math.hypot(groundAt(x + 2.5, z) - groundAt(x - 2.5, z), groundAt(x, z + 2.5) - groundAt(x, z - 2.5)) / 5;
  /** What the crest hides from everyone in the valley is left out. */
  const isHidden = (x: number, y: number, z: number) => [0.6, 0.7, 0.8, 0.88, 0.94].some((t) => groundAt(x * t, z) > lerp(75, y + 9, t));
  const grow = (x: number, z: number, far: boolean) => {
    if (!wild(x, z, 3)) return;
    const y = groundAt(x, z);
    if (far && isHidden(x, y, z)) return;
    if (y < (z < QUAY ? WATER + 3 : GROUND + 1)) return;
    const drawn = landAt(x, z);
    const foot = Number.isNaN(drawn) ? y : drawn;
    const fall = steep(x, z);
    const thick = woodsAt(x, z);
    const turn = roll() * 6;
    const luck = roll();
    const size = roll();
    if (fall > 1.35) {
      if (luck < 0.75 && isFree(x, z, 2)) put("hill-scrub", { x, y: foot - 0.5, z, turn, scale: 0.45 + size * 0.5 });
      else if (luck < 0.85) put("hill-crag", { x, y: foot - 1.5, z, turn, scale: 0.6 + size * 0.7 });
    } else if (thick > 0.15 + luck * 0.7) {
      if (!isFree(x, z, 2.6)) return;
      const dense = far || (thick > 0.8 && size < 0.4);
      put(dense ? (luck < 0.35 ? "hill-wood-0" : "hill-wood-1") : size > 0.985 ? "hill-pine" : size < 0.02 ? "hill-cypress" : luck < 0.55 ? "hill-oak-0" : "hill-oak-1", { x, y: foot - 0.8, z, turn, scale: dense ? (far ? 1 : 0.72) + size * 0.5 : 0.72 + size ** 2 * 0.65 });
    } else if (luck < (far ? 0.4 : 0.7) && isFree(x, z, 2)) put("hill-scrub", { x, y: foot - 0.4, z, turn, scale: 0.45 + size * 0.75 });
  };
  for (const side of [-1, 1]) for (const [from, to, cell, far] of [[FOOT + 4, 196, CELL, false], [196, 300, CELL * 1.8, true]] as const)
    for (let out = from; out < to; out += cell) for (let z = LAND.up - 20; z > TIP[0]; z -= cell) grow(side * (out + roll() * cell), z - roll() * cell, far);
  for (let x = 8 - FOOT; x < FOOT - 4; x += CELL * 1.8) for (let z = HEAD + 14; z < LAND.up - 40; z += CELL * 1.8) grow(x + roll() * CELL, z + roll() * CELL, true);

  // Rocks lie where the headlands meet the water.
  for (const side of [-1, 1]) for (let z = QUAY - 6; z > TIP[0]; z -= 5) {
    if (roll() < 0.3) continue;
    let out = FOOT - 2;
    while (out < 330 && groundAt(side * out, z) < WATER + 1) out += 2;
    if (out > 325 || !wild(side * out, z, 6)) continue;
    const scale = 0.5 + roll() ** 2 * 1.3;
    put("hill-crag", { x: side * (out - roll() * 5), y: WATER - 1.2, z, turn: roll() * 6, scale });
  }
}
