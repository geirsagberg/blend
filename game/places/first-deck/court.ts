// The mirror court: the rim of the light well, its mirrors, the steel that carries the chandelier, and the tower of the keepers who clean the glass.
import { Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { ladders } from "../../world/ladders";
import { MOSS, PALE, RUNOFF, boxAt } from "../../world/place";
import { CROWN, DECK, type Kit, at, bar, round, slab } from "./kit";
import { SHOP } from "./lane";
import { LANE, STEPS, WELL } from "./middle";
import { CHANDELIER, type Mirror, aroundWell, hanging, onGlass, standing } from "./mirrors";

/** The two arches, over the piers at z -8 and -21: half their width and their height, outside and inside. The keepers' walkway passes over them. */
const ARCH = { z: [-8.7, -20.4], outer: [12.4, 17], inner: [11.6, 15.9], count: 22 };
/** The two girders between their crowns, and how far inland they reach. */
export const GIRDER = { x: 3.3, y: 56.2, end: -5.6 };
/** The keepers' walkway on the west girder, half as wide as `WIDE`. */
export const WALKWAY = 56.8;
const WIDE = 0.55;
/** The gap in the walkway's railing over the open middle of the chandelier. */
export const GAP = [-12.9, -11.1];
export const TOWER = { x: -10.1, z: -28, half: 1.7 };

export function layCourt(tools: Tools, { steel, rail, balustrade, lattice, stairs, wall }: Kit) {
  const { build, trim, solid, hold, put, gather, stroll, light, mark } = tools;
  const iron = (a: Vector3, b: Vector3, thick: number, deep = thick, up?: Vector3) => trim("deck_steel", bar("deck_steel", a, b, thick, deep, up));

  // ---------------------------------------------------------------- the rim
  build("limestone", ...round("limestone", WELL.x, WELL.z, WELL.r - 0.05, 0.6, DECK + 0.3, 0.8, 40));
  trim("concrete", ...round("concrete", WELL.x, WELL.z, WELL.r - 0.09, 0.68, DECK + 0.34, 0.09, 40));
  for (const [top, high, thick] of [[41.42, 0.08, 0.12], [41.12, 0.05, 0.05], [40.8, 0.05, 0.05]]) trim("steel", ...round("steel", WELL.x, WELL.z, 8.25 - thick / 2, thick, top, high, 40));
  solid.push(...round("steel", WELL.x, WELL.z, 8.21, 0.08, 41.42, 1.1, 40));
  for (let i = 0; i < 40; i++) {
    const { x, z } = aroundWell(i * 9, 8.25, 0);
    trim("steel", boxAt(x, 41.4, z, 0.07, 1.1, 0.07));
  }
  // The mirrors run on two rails around the well.
  for (const r of [9.7, 10.3]) trim("orchards_track", ...round("orchards_track", WELL.x, WELL.z, r - 0.05, 0.1, DECK + 0.06, 0.08, 48));

  // ---------------------------------------------------------------- the mirrors
  /** The iron around a mirror and behind it, and what Pim bumps into. */
  const frame = (glass: Mirror, thick: number) => {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => onGlass(glass, i, j, -0.05));
    corners.forEach((corner, k) => iron(corner, corners[(k + 1) % 4], thick, 0.14, glass.out));
    for (const j of [-0.4, 0.4]) iron(onGlass(glass, -1, j, -0.14), onGlass(glass, 1, j, -0.14), 0.12, 0.12, glass.out);
    for (const s of [-0.66, 0.66]) iron(onGlass(glass, s, -1, -0.15), onGlass(glass, s, 1, -0.15), 0.1, 0.1, glass.out);
    // The chandelier's mirrors widen outward, so they take a few steps.
    const parts = glass.low === glass.high ? 1 : 4;
    for (let k = 0; k < parts; k++) {
      const [a, b] = [onGlass(glass, 0, (2 * k) / parts - 1, -0.06), onGlass(glass, 0, (2 * (k + 1)) / parts - 1, -0.06)];
      const back = bar("steel", a, b, 2 * (glass.low + ((glass.high - glass.low) * (k + 0.5)) / parts), 0.1, glass.out);
      solid.push(back);
      trim("iron", { ...back, half: back.half.clone().setY(0.03), center: back.center.clone().addScaledVector(glass.out, -0.02) });
    }
  };
  for (const glass of standing) {
    frame(glass, 0.12);
    const { middle, out, across } = glass, hub = middle.clone().addScaledVector(out, -0.5), side = (s: number) => hub.clone().addScaledVector(across, s);
    steel(side(-1.05), side(1.05), 0.2);
    for (const s of [-1, 1]) for (const j of [-0.4, 0.4]) iron(side(s * 0.95), onGlass(glass, (s * 0.95) / glass.low, j, -0.14), 0.09);
    // A toothed quadrant turns it, on a post that rides the rails.
    for (let k = 0; k < 7; k++) {
      const [a, b] = [k, k + 1].map((n) => hub.clone().addScaledVector(out, -Math.cos((n / 7 - 0.5) * 2.4) * 0.55).addScaledVector(glass.up, Math.sin((n / 7 - 0.5) * 2.4) * 0.55));
      iron(a, b, 0.1, 0.07);
    }
    const foot = at(middle.x, DECK, middle.z), turn = new Quaternion().setFromAxisAngle(at(0, 1, 0), Math.atan2(foot.x - WELL.x, foot.z - WELL.z));
    const block = (surface: string, low: number, high: number, wide: number, deep: number) => build(surface, { center: foot.clone().setY(DECK + (low + high) / 2), half: at(wide / 2, (high - low) / 2, deep / 2), turn, surface });
    block("deck_steel", 0.12, 0.42, 1.5, 1);
    block("deck_steel", 0.42, 0.54, 0.7, 0.7);
    build("deck_steel", bar("deck_steel", foot.clone().setY(DECK + 0.5), at(middle.x, hub.y - 0.05, middle.z), 0.32), bar("deck_steel", at(middle.x, hub.y - 0.4, middle.z), hub, 0.3));
    for (const s of [-0.55, 0.55]) for (const r of [-0.3, 0.3]) trim("orchards_track", { center: foot.clone().add(at(s, 0.12, r).applyQuaternion(turn)), half: at(0.12, 0.09, 0.09), turn, surface: "orchards_track" });
  }

  // ---------------------------------------------------------------- the arches
  const { count } = ARCH;
  const along = ([wide, high]: number[], z: number) => Array.from({ length: count + 1 }, (_, i) => at(Math.cos((Math.PI * i) / count) * wide, DECK + Math.sin((Math.PI * i) / count) * high, z));
  for (const z of ARCH.z) {
    const [outer, inner] = [along(ARCH.outer, z), along(ARCH.inner, z)];
    for (let i = 0; i < count; i++) {
      const [a, b, c, d] = [outer[i], outer[i + 1], inner[i], inner[i + 1]], out = a.clone().add(b).sub(c).sub(d).normalize();
      iron(a, b, 0.52, 0.09, out);
      iron(c, d, 0.52, 0.09, out);
      for (const s of [-0.2, 0.2]) {
        const [p, q, r, t] = [a, b, c, d].map((corner) => corner.clone().add(at(0, 0, s)));
        iron(p, r, 0.07, 0.16);
        iron(...((i % 2 ? [p, t] : [r, q]) as [Vector3, Vector3]), 0.06, 0.12);
      }
      const middle = bar("steel", a.clone().lerp(c, 0.5), b.clone().lerp(d, 0.5), 0.52, a.distanceTo(c), out);
      solid.push(middle);
    }
    for (const s of [-1, 1]) {
      build("concrete", boxAt(s * 12.1, DECK + 0.35, z, 1.3, 0.35, 1.2));
      trim("deck_steel", boxAt(s * 12.05, DECK + 0.43, z, 1.1, 0.08, 0.9));
      for (const dx of [-0.4, 0.4]) for (const dz of [-0.35, 0.35]) trim("iron", boxAt(s * 12 + dx, DECK + 0.5, z + dz, 0.09, 0.08, 0.09));
    }
    hold(...inner.slice(4, count - 3).map((p) => p.clone().setY(p.y - 0.1)));
  }

  // ---------------------------------------------------------------- the girders and the chandelier
  const box = (x: number, z0: number, z1: number) => {
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => [z0, z1].map((z) => at(x + sx * 0.28, GIRDER.y + sy * 0.42, z)));
    corners.forEach((line, k) => {
      iron(line[0], line[1], 0.14);
      if (k % 2) lattice(line, corners[(k + 1) % 4], 12, 0.07);
    });
    solid.push(slab(x - 0.33, x + 0.33, z1, z0, GIRDER.y + 0.48, 0.96, "steel"));
  };
  for (const s of [-1, 1]) {
    const x = s * GIRDER.x;
    box(x, GIRDER.end, -21);
    for (const z of [WELL.z + 6.15, WELL.z - 6.15]) steel(at(x, 55.8, z), at(x, 52, z), 0.12);
    steel(at(x, 55.8, WELL.z), at(s * 3.2, 51.1, WELL.z), 0.1);
    for (const e of [-1, 1]) iron(at(x, 55.8, WELL.z + e * 3), at(x, 52, WELL.z + e * 6.15), 0.06);
    steel(at(s * 9.75, 50.4, ARCH.z[0]), at(s * 9.75, 50.4, ARCH.z[1]), 0.25, 0.35);
    hold(at(s * 9.75, 50.1, ARCH.z[0] - 0.6), at(s * 9.75, 50.1, ARCH.z[1] + 0.6));
    hold(at(x, 55.7, GIRDER.end + 0.1), at(x, 55.7, ARCH.z[0] + 1));
  }
  for (const z of [GIRDER.end, -14.4]) steel(at(-GIRDER.x, GIRDER.y, z), at(GIRDER.x, GIRDER.y, z), 0.2, 0.3);
  const octagon = (r: number, y: number) => Array.from({ length: 9 }, (_, i) => aroundWell(45 * i, r / Math.cos(Math.PI / 8), y));
  const [rimOut, rimIn] = [octagon(7, CHANDELIER.y + 0.95), octagon(2.95, CHANDELIER.y)];
  for (let i = 0; i < 8; i++) {
    build("deck_steel", bar("deck_steel", rimOut[i], rimOut[i + 1], 0.2, 0.3), bar("deck_steel", rimIn[i], rimIn[i + 1], 0.14, 0.2), bar("deck_steel", rimIn[i], rimOut[i], 0.14, 0.2));
    for (const p of [rimOut[i]]) trim("iron", boxAt(p.x, p.y + 0.2, p.z, 0.34, 0.4, 0.34));
  }
  hold(...rimOut.map((p) => p.clone().setY(p.y - 0.15)));
  for (const glass of hanging) {
    frame(glass, 0.1);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = onGlass(glass, i, j, -0.08), rim = j > 0 ? rimOut : rimIn;
      iron(p, rim.slice(0, 8).reduce((best, q) => (q.distanceTo(p) < best.distanceTo(p) ? q : best)), 0.06);
    }
  }

  // ---------------------------------------------------------------- the keepers' walkway
  const x = -GIRDER.x;
  build("grating", slab(x - WIDE, x + WIDE, -21, GIRDER.end, WALKWAY, 0.1));
  // The bridge to the tower crosses at a slant. Its floor goes on under the gallery and the walkway, so that no corner is open.
  const west = [at(-8.95, WALKWAY, -25.3), at(x - WIDE, WALKWAY, -20.3)], way = west[1].clone().sub(west[0]).normalize();
  const east = [at(-7.5, WALKWAY, -25.3), at(-7.5 + (4.3 * way.x) / way.z, WALKWAY, -21)];
  const across = at(-way.z, 0, way.x), broad = east[0].clone().sub(west[0]).dot(across) * -1;
  const middle = west[0].clone().addScaledVector(across, -broad / 2), long = east[1].clone().sub(west[0]).dot(way) + 0.45;
  build("grating", bar("grating", middle.clone().setY(WALKWAY - 0.06), middle.clone().addScaledVector(way, long).setY(WALKWAY - 0.06), broad, 0.1));
  // Its beams run from the wall of the tower to the end of the girder.
  for (const [[a, b], on] of [[west, 0.36], [east, 0]] as const) {
    steel(a.clone().addScaledVector(way, -1.45).setY(WALKWAY - 0.27), b.clone().addScaledVector(way, on).setY(WALKWAY - 0.27), 0.1, 0.3);
    rail(a, b);
  }
  const edge = (px: number, z0: number, z1: number) => rail(at(px, WALKWAY, z0), at(px, WALKWAY, z1));
  edge(x - WIDE, -20.3, GIRDER.end);
  rail(at(x - WIDE, WALKWAY, GIRDER.end), at(x + WIDE, WALKWAY, GIRDER.end));
  edge(x + WIDE, GIRDER.end, GAP[1]);
  edge(x + WIDE, GAP[0], -14.35);
  edge(x + WIDE, -15.25, -21);
  rail(at(x + WIDE, WALKWAY, -21), east[1]);
  // The ladder down to the chandelier, for whoever cleans the glass.
  const spacing = 0.3, rungs = 17, foot = at(x + WIDE + 0.12, 52, -14.8);
  for (const s of [-1, 1]) trim("steel", bar("steel", at(foot.x, 51.32, foot.z + s * 0.25), at(foot.x, WALKWAY + 1, foot.z + s * 0.25), 0.05));
  // It stands on a plate on one of the spokes.
  build("deck_steel", boxAt(foot.x, 51.34, foot.z, 0.3, 0.16, 0.66));
  for (let i = 0; i < rungs; i++) trim("steel", boxAt(foot.x, foot.y + i * spacing + 0.02, foot.z, 0.035, 0.035, 0.5));
  ladders.push({ foot, out: at(1, 0, 0), lean: 0, spacing, rungCount: rungs, land: at(x, WALKWAY, foot.z), crest: WALKWAY + 0.1 });

  // ---------------------------------------------------------------- the keepers' tower
  {
    const { x: cx, z: cz, half: r } = TOWER, wide = 1, q = r + wide / 2;
    build("concrete", boxAt(cx, WALKWAY - 0.2, cz, r * 2, WALKWAY - 0.2 - DECK, r * 2));
    for (const y of [44.2, 48.4, 52.6]) trim("concrete_dark", boxAt(cx, y, cz, r * 2 + 0.03, 0.05, r * 2 + 0.03));
    // The windows look out between the flights of the stair.
    for (const s of [-1, 1]) for (const [y, dz] of s > 0 ? [[45.4, 0.7], [48.2, -0.5], [55.2, 0.6]] : [[43.4, 0.7], [49.9, -0.5], [54, 0.6]]) trim("window", boxAt(cx + s * r, y, cz + s * dz, 0.05, 0.9, 0.6)), trim("steel", boxAt(cx + s * r, y + 0.07, cz + s * dz, 0.12, 0.07, 0.74), boxAt(cx + s * r, y - 0.9, cz + s * dz, 0.16, 0.08, 0.74), boxAt(cx + s * (r + 0.02), y, cz + s * dz, 0.05, 0.9, 0.04));
    for (const [dz, long] of [[-0.9, 5], [0.4, 8], [1.1, 4]]) mark(RUNOFF, cx + r, WALKWAY - 0.3 - long / 2, cz + dz, 1.1, long, Math.PI / 2);
    for (const [dz, wideM] of [[-0.6, 1.4], [0.8, 1.2]]) mark(MOSS, cx + r, DECK + 0.14, cz + dz, wideM, 0.28, Math.PI / 2);
    // Seven flights wind up around it, with a landing at each corner on a bracket from the wall.
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sz]) => ({ sx, sz, x: cx + sx * q, z: cz + sz * q }));
    let y = DECK;
    for (let i = 0; i < 7; i++) {
      const [from, to] = [corners[i % 4], corners[(i + 1) % 4]], way = at(to.x - from.x, 0, to.z - from.z).normalize();
      const [a, b] = [at(from.x, y, from.z).addScaledVector(way, wide / 2), at(to.x, y + 2.4, to.z).addScaledVector(way, -wide / 2)];
      const right = at(way.z, 0, -way.x), outward = right.dot(at((from.x + to.x) / 2 - cx, 0, (from.z + to.z) / 2 - cz)) > 0 ? 1 : -1;
      stairs(a, b, wide * 0.96, [outward]);
      y += 2.4;
      if (i === 6) break;
      build("grating", boxAt(to.x, y, to.z, wide, 0.1, wide));
      steel(at(cx + to.sx * (r - 0.1), y - 1.3, cz + to.sz * (r - 0.1)), at(to.x + to.sx * 0.3, y - 0.18, to.z + to.sz * 0.3), 0.14, 0.2);
      const [ex, ez] = [to.x + to.sx * 0.46, to.z + to.sz * 0.46];
      if (way.x) rail(at(ex, y, to.z - to.sz * 0.5), at(ex, y, ez)), rail(at(ex, y, ez), at(to.x - to.sx * 0.5, y, ez));
      else rail(at(to.x - to.sx * 0.5, y, ez), at(ex, y, ez)), rail(at(ex, y, ez), at(ex, y, to.z - to.sz * 0.5));
    }
    // The keepers' room in the middle of its gallery. The last flight arrives at the inland corner on the west side.
    const g = r + wide, top = WALKWAY;
    build("concrete", slab(cx - r, cx + g, cz - g, cz + g, top, 0.2), slab(cx - g, cx - r, cz + r, cz + g, top, 0.2), slab(cx - g, cx - r, cz - g, cz - r, top, 0.2));
    trim("steel", slab(cx - r, cx + g + 0.03, cz + g, cz + g + 0.04, top + 0.02, 0.3), slab(cx + g, cx + g + 0.04, cz - g, cz + g, top + 0.02, 0.3), slab(cx - g, cx + g, cz - g - 0.04, cz - g, top + 0.02, 0.3));
    rail(at(cx - g + 0.05, top, cz + g - 0.05), at(-8.95, top, cz + g - 0.05));
    rail(at(cx + g - 0.05, top, cz + g - 0.05), at(cx + g - 0.05, top, cz - g + 0.05));
    rail(at(cx + g - 0.05, top, cz - g + 0.05), at(cx - g + 0.05, top, cz - g + 0.05));
    rail(at(cx - g + 0.05, top, cz - g + 0.05), at(cx - g + 0.05, top, cz - r));
    rail(at(cx - g + 0.05, top, cz - r), at(cx - r - 0.02, top, cz - r));
    rail(at(cx - r - 0.02, top, cz - r), at(cx - r - 0.02, top, cz + r - 0.4));
    rail(at(cx - g + 0.05, top, cz + r), at(cx - g + 0.05, top, cz + g - 0.05));
    const h = 1.35;
    wall("deck_green", { axis: "x", line: cz - h, thick: 0.1 }, cx - h, cx + h, top, top + 0.9, []);
    wall("deck_green", { axis: "x", line: cz + h, thick: 0.1 }, cx - h, cx + h, top, top + 0.9, []);
    wall("deck_green", { axis: "z", line: cx - h, thick: 0.1 }, cz - h, cz + h, top, top + 0.9, []);
    wall("deck_green", { axis: "z", line: cx + h, thick: 0.1 }, cz - h, cz + h, top, top + 0.9, [[cz - 0.45, cz + 0.45, top, top + 0.9]]);
    solid.push(boxAt(cx, top + 2.7, cz, 2 * h, 2.7, 2 * h, "wood"));
    trim("window", boxAt(cx, top + 2.45, cz, 2 * h - 0.12, 1.55, 2 * h - 0.12));
    build("deck_green", boxAt(cx + h, top + 2.1, cz, 0.12, 2.1, 0.86));
    for (const dx of [-h, -h / 3, h / 3, h]) for (const dz of [-h, -h / 3, h / 3, h]) if (Math.abs(dx) === h || Math.abs(dz) === h) trim("deck_green", boxAt(cx + dx, top + 2.6, cz + dz, 0.1, 1.75, 0.1));
    trim("deck_green", boxAt(cx, top + 1.72, cz, 2 * h + 0.06, 0.06, 2 * h + 0.06));
    for (let k = 0; k < 6; k++) build("zinc", boxAt(cx, top + 2.72 + k * 0.16, cz, 3.8 - k * 0.66, 0.17, 3.8 - k * 0.66));
    trim("zinc", boxAt(cx, top + 4.3, cz, 0.08, 0.9, 0.08));
    light(cx + 1.8, top + 2.3, cz + 1.8, 9, PALE, 0.8);
    // The door is on the inland side, where no flight passes in front of it.
    build("deck_green", boxAt(cx - 0.5, DECK + 2.1, cz + r + 0.02, 0.95, 2.1, 0.1));
    trim("concrete_dark", boxAt(cx - 0.5, DECK + 2.28, cz + r + 0.04, 1.2, 0.18, 0.14));
    gather(cx + 2.05, top, cz - 1.8, 0.1);
  }

  // ---------------------------------------------------------------- the open end of the court
  for (const px of [-7.6, -3.6, 3.6, 7.6]) {
    build("glaze", boxAt(px, DECK + 0.62, -38, 1.7, 0.56, 1.7));
    build("limestone", boxAt(px, DECK + 0.72, -38, 1.9, 0.1, 1.9));
    trim("soil", boxAt(px, DECK + 0.735, -38, 1.46, 0.04, 1.46));
    trim("concrete_dark", boxAt(px, DECK + 0.1, -38, 1.8, 0.1, 1.8));
    put("tree", { x: px, y: DECK + 0.7, z: -38, turn: px, scale: 0.8 });
    put("bush", { x: px + 0.35, y: DECK + 0.68, z: -37.6, turn: px * 2, scale: 0.55 });
  }
  for (const s of [-1, 1]) put("bench", { x: s * 5.4, y: DECK, z: -24.2, turn: s * -0.35 });
  // A pergola keeps the sun off those who have brought their lunch.
  const P = { x0: 9.6, x1: 11.9, z0: -40.5, z1: -28.5, top: 42.9 };
  for (let i = 0; i < 4; i++) {
    const z = P.z0 + ((P.z1 - P.z0) * i) / 3;
    for (const px of [P.x0, P.x1]) {
      build("concrete", boxAt(px, P.top - 0.3, z, 0.34, P.top - 0.3 - DECK, 0.34));
      trim("limestone", boxAt(px, P.top - 0.28, z, 0.46, 0.1, 0.46), boxAt(px, DECK + 0.2, z, 0.46, 0.2, 0.46));
    }
    trim("harbor_timber", boxAt((P.x0 + P.x1) / 2, P.top - 0.06, z, P.x1 - P.x0 + 1, 0.2, 0.16));
  }
  for (const px of [P.x0, P.x1]) build("harbor_timber", boxAt(px, P.top - 0.1, (P.z0 + P.z1) / 2, 0.2, 0.22, P.z1 - P.z0 + 0.8));
  for (let z = P.z0; z <= P.z1 + 0.01; z += 0.75) trim("harbor_timber", boxAt((P.x0 + P.x1) / 2, P.top + 0.06, z, P.x1 - P.x0 + 1.2, 0.14, 0.08));
  solid.push(boxAt((P.x0 + P.x1) / 2, P.top + 0.06, (P.z0 + P.z1) / 2, P.x1 - P.x0 + 1, 0.14, P.z1 - P.z0 + 0.6, "wood"));
  for (const z of [-38.4, -30.6]) put("bench", { x: P.x1 - 0.5, y: DECK, z, turn: -Math.PI / 2 });
  put("terrace-lunch", { x: 10.6, y: DECK, z: -34.5, turn: Math.PI / 2 });
  for (const s of [-1, 1]) put("roof-chair", { x: 10.6 + s * 0.85, y: DECK, z: -34.5 + s * 0.28, turn: (s * Math.PI) / 2 + Math.PI + 0.1 * s });

  rail(at(12.85, DECK, LANE), at(12.85, DECK, STEPS));
  rail(at(-12.85, DECK, SHOP.z0 - 0.1), at(-12.85, DECK, STEPS));
  for (const s of [-1, 1]) rail(at(s * 12.85, DECK, STEPS), at(s * 12.85, CROWN, STEPS - 3)), balustrade(at(s * 12.85, CROWN, STEPS - 3), at(s * 12.85, CROWN, -59));
  gather(9.6 - 8, DECK, -27.5);
  gather(5.6, DECK, -31.5);
  gather(6, CROWN, -53);
  stroll(at(-0.5, DECK, -41.5), at(-1.5, DECK, -23));
}
