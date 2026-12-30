// The ground between the ordinary houses: pavements, drains, steam mains along the walls and what people leave outside. Here are also
// the backs of the houses on the market street, and the long house that closes the city towards the quay. The models come from `models/yards.py`.
import { Euler, MathUtils, Matrix4, Vector3 } from "three";
import { BAYS, CORNER, FRONTS, baysIn } from "../look/houses";
import type { Tools } from "./city";
import { BRICKS, HOUSE_SHAPES, type Look, around, coped, dressing, fronts, leadRoof, mossy, props, upright } from "./houses";
import { type Box, GROUND, STREET, route } from "./level";
import { AMBER, COVER, GRATE, boxAt, matrixAt, noise, random } from "./place";
import { byBaths, streets } from "./streets";
import { type Shape, part } from "./shapes";

/** What stands against the walls: how wide it is, and how far it reaches out. */
const THINGS: [name: string, wide: number, out: number][] = [["yard-crates", 3.6, 1.3], ["yard-barrels", 2.3, 1.6], ["yard-coal", 3.4, 2.6], ["yard-cart", 1.8, 3.4], ["yard-spares", 3.8, 1.9]];
const PAVED = 1.7;
const CURB = GROUND + 0.14;
/** Two pavements closer than this are laid as one. */
const SLOT = 1;

export function layYards(tools: Tools, blocks: Box[]) {
  const { build, trim, solid, mark } = tools;
  const CELL = 32;
  const gkey = (ix: number, iz: number) => ix + 4096 * iz;
  const lowGrid = new Map<number, { min: Vector3; max: Vector3 }[]>();
  const addToGrid = <T extends { min: Vector3; max: Vector3 }>(grid: Map<number, T[]>, b: T) => {
    const x0 = Math.floor(b.min.x / CELL), x1 = Math.floor(b.max.x / CELL);
    const z0 = Math.floor(b.min.z / CELL), z1 = Math.floor(b.max.z / CELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const k = gkey(ix, iz);
      let list = grid.get(k);
      if (!list) grid.set(k, (list = []));
      list.push(b);
    }
  };
  for (const list of [route, solid]) for (let i = 0; i < list.length; i++) {
    const b = around(list[i]);
    if (b.min.y < GROUND + 2.5 && b.max.y > GROUND + 0.3) addToGrid(lowGrid, b);
  }
  const seenLow = new Set<{ min: Vector3; max: Vector3 }>();
  const put = (name: string, place: Matrix4) => {
    props.push({ name, place });
    solid.push(...(HOUSE_SHAPES[name.split("/")[0]] ?? []).map((shape) => shape(place)));
  };

  for (const [index, { center, half }] of blocks.entries()) {
    const roll = random(Math.round(center.x * 31 + center.z * 977) + 11);
    const mends = random(Math.round(center.x * 53 + center.z * 389) + 5);
    const [wide, deep] = [half.x * 2, half.z * 2];
    build("pavement", boxAt(center.x, CURB, center.z, wide + PAVED * 2, 0.3, deep + PAVED * 2));
    // Slabs close the slot between two pavements.
    for (const other of blocks.slice(index + 1)) {
      const shared = (axis: "x" | "z") => {
        const from = Math.max(center[axis] - half[axis], other.center[axis] - other.half[axis]) - PAVED, to = Math.min(center[axis] + half[axis], other.center[axis] + other.half[axis]) + PAVED;
        return { middle: (from + to) / 2, long: to - from };
      };
      const x = shared("x"), z = shared("z");
      if ((x.long > 0 && z.long < 0 && z.long > -SLOT) || (z.long > 0 && x.long < 0 && x.long > -SLOT)) build("pavement", boxAt(x.middle, CURB, z.middle, Math.abs(x.long), 0.3, Math.abs(z.long)));
    }
    // What shows in the joints between the curb stones lies deep enough for them to sink.
    trim("kerb", boxAt(center.x, CURB - 0.045, center.z, wide + PAVED * 2 + 0.3, 0.3, deep + PAVED * 2 + 0.3));
    // The curb is a row of stones, laid and worn unlike each other. Where two pavements meet there is none.
    const stones = random(Math.round(center.x * 17 + center.z * 613) + 3);
    for (let side = 0; side < 4; side++) {
      const [size, out] = side % 2 ? [deep, half.x] : [wide, half.z];
      const long = size + PAVED * 2 + 0.36, frame = matrixAt({ x: center.x, y: CURB, z: center.z, turn: (side * Math.PI) / 2 });
      for (let from = -long / 2; from < long / 2 - 0.01; ) {
        const left = long / 2 - from, size = left < 1.5 ? left : 0.72 + stones() * 0.62;
        const s = from + size / 2, { x, z } = new Vector3(s, 0, out + PAVED).applyMatrix4(frame);
        from += size;
        const close = (apart: number, room: number, reach: number) => apart < room + PAVED + reach;
        if (blocks.some((other) => {
          const dx = Math.abs(x - other.center.x), dz = Math.abs(z - other.center.z);
          return other.center !== center && ((close(dx, other.half.x, 0.1) && close(dz, other.half.z, SLOT)) || (close(dx, other.half.x, SLOT) && close(dz, other.half.z, 0.1)));
        })) continue;
        // Where the ground is soft a few stones in a row have sunk under the carts and lean out over the gutter.
        const sunk = MathUtils.smoothstep(noise(x * 0.31 + 7, z * 0.31), 0.6, 0.85);
        const place = frame.clone().multiply(new Matrix4().makeRotationFromEuler(new Euler(sunk * 0.03 * stones(), (stones() - 0.5) * (0.012 + sunk * 0.01), (stones() - 0.5) * sunk * 0.02))
          .setPosition(s, 0.02 + stones() * 0.012 - sunk * (0.006 + 0.012 * stones()), out + PAVED + 0.03 + (stones() - 0.4) * 0.03 + sunk * 0.01 * stones()));
        const kind = stones();
        dressing.push({ ...part(kind < 0.08 ? "house_coping" : kind < 0.2 ? "flags" : "kerb", 0, -0.15, 0, size - 0.012 - stones() * 0.016, 0.3, 0.34)(place), worn: stones() });
      }
    }
    const near: { min: Vector3; max: Vector3 }[] = [];
    seenLow.clear();
    const qMinX = center.x - half.x - 5, qMaxX = center.x + half.x + 5;
    const qMinZ = center.z - half.z - 5, qMaxZ = center.z + half.z + 5;
    for (let iz = Math.floor(qMinZ / CELL); iz <= Math.floor(qMaxZ / CELL); iz++)
      for (let ix = Math.floor(qMinX / CELL); ix <= Math.floor(qMaxX / CELL); ix++) {
        const list = lowGrid.get(gkey(ix, iz));
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const b = list[j];
          if (b.min.x < qMaxX && b.max.x > qMinX && b.min.z < qMaxZ && b.max.z > qMinZ && !seenLow.has(b)) {
            seenLow.add(b);
            near.push(b);
          }
        }
      }
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2;
      const [size, out] = side % 2 ? [deep, half.x] : [wide, half.z];
      /** `s` meters along the wall from its middle, and `o` meters out from it. */
      const at = (s: number, o = 0, y = CURB) => matrixAt({ x: center.x + Math.sin(turn) * (out + o) + Math.cos(turn) * s, y, z: center.z + Math.cos(turn) * (out + o) - Math.sin(turn) * s, turn });
      const claim = (s: number, w: number, o: number) => {
        const room = around(part("", 0, 1.3, 0.1 + o / 2, w, 2, o)(at(s)));
        if (near.some((b) => b.min.x < room.max.x && b.max.x > room.min.x && b.min.z < room.max.z && b.max.z > room.min.z && !(b.min.x <= center.x - half.x && b.max.x >= center.x + half.x && b.min.z <= center.z - half.z && b.max.z >= center.z + half.z))) return false;
        near.push(room);
        return true;
      };
      // Rain runs along the curb to a drain, and there is a cover over the pipes.
      const drain = at((roll() - 0.5) * size, PAVED + 0.55, GROUND);
      mark(GRATE, drain.elements[12], GROUND + 0.004, drain.elements[14], 0.6, 0.6, turn, true);
      const coverAt = (roll() - 0.5) * size, cover = at(coverAt, 1.1);
      if (roll() < 0.5) mark(COVER, cover.elements[12], CURB + 0.004, cover.elements[14], 0.8, 0.8, turn, true);
      // A few slabs rock on their beds. Some have cracked across, and lie on the earth that was packed under them.
      for (let n = Math.floor(size / 7); n > 0; n--) {
        const [s, o, w, d] = [(stones() - 0.5) * (size - 1), 0.62 + stones() * 0.6, 0.62 + stones() * 0.4, 0.55 + stones() * 0.15];
        if (Math.hypot(s - coverAt, o - 1.1) < 1.1) continue;
        dressing.push(part("soil", 0, -0.02, 0, w + 0.012, 0.046, d + 0.012)(at(s, o)));
        const crack = stones() < 0.6 ? 0.3 + stones() * 0.4 : 1, kind = stones() < 0.3 ? "flags" : "pavement";
        for (const [from, to] of crack < 1 ? [[0, crack], [crack, 1]] : [[0, 1]]) {
          const lean = new Matrix4().makeRotationFromEuler(new Euler((stones() - 0.5) * 0.03, crack < 1 ? (stones() - 0.5) * 0.05 : 0, (stones() - 0.5) * 0.03));
          dressing.push({ ...part(kind, 0, -0.04, 0, w * (to - from) - 0.014, 0.1, d)(at(s, o).multiply(lean.setPosition(w * ((from + to) / 2 - 0.5), 0.008, 0))), worn: stones() });
        }
      }
      // One wall of many a house has a main along it.
      if (roll() < 0.3 && size > 11) {
        const count = Math.floor((size - 5) / 4);
        if (claim(0, count * 4 + 2.6, 1.2)) {
          for (let i = 0; i < count; i++) put(`yard-run${mends() < 0.22 ? ["-length", "-sleeve", "-straps"][Math.floor(mends() * 3)] : ""}`, at((i - (count - 1) / 2) * 4));
          put("yard-run-end", at(count * 2));
          put("yard-run-start", at(-count * 2));
          continue;
        }
      }
      for (let n = Math.floor(roll() * (1 + size / 7)); n > 0; n--) {
        const [name, w, o] = THINGS[Math.floor(roll() * THINGS.length)];
        const s = (roll() - 0.5) * (size - w - 1);
        // The doors for goods are in the middle.
        if (Math.abs(s) > w / 2 + 1.2 && claim(s, w, o)) put(name, at(s).multiply(new Matrix4().makeRotationY((roll() - 0.5) * 0.08)));
      }
      for (let n = Math.floor(size / 5); n > 0; n--) {
        const s = (roll() - 0.5) * size, long = 0.6 + roll() * 2.4, reach = (size - long * 1.1) / 2;
        mossy(at(Math.max(-reach, Math.min(reach, s))), long, 0.15 + roll() * 0.35, 0.2 + roll() * 0.5, tools);
      }
    }
  }

  for (const box of route) if (box.surface === "house" && box.half.y > 7) back(tools, put, box);
  longHouse(tools, put);
  streets(tools, put);
}

/** The back of a house on the market street. Its model has bare brick there, so it gets a front in the way of the other houses. */
function back({ light }: Tools, put: (name: string, place: Matrix4) => void, { center, half, turn }: Box) {
  const roll = random(Math.round(center.x * 13 + center.z * 61));
  const place = new Matrix4().compose(center, turn, new Vector3(1, 1, 1)).multiply(new Matrix4().makeRotationY(Math.PI));
  const [foot, head] = [(byBaths(center) ? STREET : GROUND) - center.y, half.y];
  const [wide, tall] = [half.x * 2, head - foot];
  const kind = roll() < 0.45 ? "warehouse" : roll() < 0.5 ? "store" : "homes";
  const brick = Math.floor(roll() * 3);
  const at = (x: number, y: number, z = 0) => new Vector3(x, y, half.z + z).applyMatrix4(place);
  fronts.push({ corners: [at(-half.x, foot, 0.06), at(half.x, foot, 0.06), at(half.x, head, 0.06), at(-half.x, head, 0.06)], at: [[0, 0], [wide, 0], [wide, tall], [0, tall]], size: [wide, tall], front: FRONTS[kind], seed: roll(), brick, awake: 0.12 + roll() * 0.2 });
  const strip = (surface: string, x: number, top: number, w: number, h: number, out: number) => dressing.push(part(surface, x, top - h / 2, half.z + out / 2, w, h, out)(place));
  const bays = kind === "homes" ? 1 : baysIn(FRONTS[kind], wide);
  for (let i = 0; i <= bays; i++) {
    const end = i % bays === 0;
    strip(BRICKS[brick], end ? Math.sign(i - 0.5) * (half.x - 0.4) : (i / bays - 0.5) * (wide - 2 * CORNER), head - 0.3, end ? 0.76 : 0.55, tall - 0.3, 0.24);
  }
  strip("stone_house", 0, foot + BAYS[FRONTS[kind]].ground + 0.12, wide, 0.26, 0.2);
  strip("stone_house", 0, head, wide, 0.3, 0.42);
  strip("lead", half.x - 1.1, head, 0.17, tall, 0.4);
  const against = (x: number, y: number) => place.clone().multiply(matrixAt({ x, y, z: half.z + 0.06 }));
  if (kind !== "homes") for (let y = head - 3.2; y > foot; y -= 3.2) put("house-pipes", against(1.6 - half.x, y));
  put("house-lamp", against(0, foot + 3.3));
  const lamp = at(0, foot + 3, 1);
  light(lamp.x, lamp.y, lamp.z, 13, AMBER, 0.9);
}

/** A long, low house that stands between the city and the quay. The cables pass over it, and two arches let the lanes through. */
function longHouse(tools: Tools, put: (name: string, place: Matrix4) => void) {
  const { build, trim, solid, light, vents } = tools;
  const roll = random(1887);
  const [top, z, deep] = [STREET + 8.4, -395, 16];
  const [west, east] = [-73.6, 16];
  const ARCHES = [-46, -5];
  const look: Look = { seed: 0.23, brick: 1, awake: 0.95 };
  const bricks = BRICKS[look.brick];
  const ends = [west, ...ARCHES.flatMap((x) => [x - 4.2, x + 4.2]), east];
  for (let i = 0; i < ends.length; i += 2) {
    const [a, b] = [ends[i], ends[i + 1]];
    const [x, wide] = [(a + b) / 2, b - a];
    upright(x, z, wide, deep, STREET, top, () => FRONTS.warehouse, look);
    solid.push(boxAt(x, top, z, wide, top - GROUND, deep, "brick"));
    // The street lies higher than the quay, so the house stands on a foot of stone.
    build("stone_house", boxAt(x, STREET + 0.1, z, wide + 0.3, 2.4, deep + 0.3));
    const bays = baysIn(FRONTS.warehouse, wide);
    const each = (wide - 2 * CORNER) / bays;
    for (const s of [-1, 1]) {
      for (let k = 0; k <= bays; k += 1) dressing.push(boxAt(k === 0 ? a + 0.38 : k === bays ? b - 0.38 : a + CORNER + k * each, top - 0.3, z + s * (deep / 2 + 0.1), k % bays ? 0.5 : 0.76, top - STREET, 0.2, bricks));
      for (let k = 2; k < bays; k += 4) dressing.push(boxAt(a + CORNER + k * each, top, z + s * (deep / 2 + 0.26), 0.2, top - STREET, 0.16, "lead"), boxAt(a + CORNER + k * each, top - 0.1, z + s * (deep / 2 + 0.26), 0.5, 0.4, 0.34, "lead"));
    }
  }
  for (const x of ARCHES) {
    put(`yard-arch/${bricks}`, matrixAt({ x, y: STREET, z }));
    light(x, STREET + 3.9, z, 15, AMBER, 1.5);
    tools.pool(x, STREET + 1.5, z, 7.5, AMBER, 0.85);
    // A wall lamp beside each mouth of the arch lights both the approach and the steps down to the quay.
    for (const s of [-1, 1]) {
      const sideX = x + s * 3.45;
      const mouthZ = z + s * (deep / 2 + 0.04);
      put("house-lamp", matrixAt({ x: sideX, y: STREET + 3.65, z: mouthZ, turn: s > 0 ? 0 : Math.PI }));
      light(sideX, STREET + 3.35, mouthZ + s * 0.85, 14, AMBER, 1.05);
      tools.pool(x + s * 1.4, STREET + 1.2, mouthZ + s * 1.6, 6.5, AMBER, 0.75);
    }
  }
  // The lane goes on through the arch, and down to the quay by a few steps.
  build("pavement", boxAt(-5, STREET + 0.03, -398.6, 7, 2.2, 9.2));
  for (let i = 0; i < 4; i++) build("kerb", boxAt(-5, STREET - 0.4 * (i + 1), -403.5 - i * 0.6, 7, 2 - 0.4 * i, 0.6));

  // ---------------------------------------------------------------- the roof
  const [x, long] = [(west + east) / 2, east - west];
  tools.solid.push(boxAt(x, top + 0.12, z, long - 0.4, 0.3, deep - 0.4, "slates"));
  leadRoof(matrixAt({ x, y: top, z }), long, deep, 0.12);
  for (const s of [-1, 1]) dressing.push(boxAt(x + s * (long / 2 - CORNER - 0.15), top + 0.06, z + s * (deep / 2 + 0.34), 0.18, top + 0.06 - GROUND, 0.18, "lead"));
  const wall = (box: Box) => {
    build(bricks, box);
    coped(boxAt(box.center.x, box.center.y + box.half.y + 0.01, box.center.z, box.half.x * 2 + 0.02, 0.16, box.half.z * 2 + 0.02, "house_coping"), roll, tools);
  };
  for (const s of [-1, 1]) {
    wall(boxAt(x, top + 0.7, z + s * (deep / 2 - 0.2), long, 0.9, 0.4));
    wall(boxAt(x + s * (long / 2 - 0.2), top + 0.7, z, 0.4, 0.9, deep - 0.8));
    dressing.push(boxAt(x, top - 0.1, z + s * (deep / 2 + 0.16), long, 0.3, 0.32, "stone_house"));
    for (let i = 0; i < 26; i++) mossy(matrixAt({ x: west + 1 + roll() * (long - 2), y: top + 0.12, z: z + s * (deep / 2 - 0.4), turn: s > 0 ? Math.PI : 0 }), 0.8 + roll() * 2.6, 0.15 + roll() * 0.3, 0.3 + roll() * 0.8, tools);
  }
  const stand = (name: string, px: number, pz: number, turn = 0, scale = 1) => put(name, matrixAt({ x: px, y: top + 0.12, z: pz, turn, scale }));
  stand("house-tank", -66, -394, 0, 1.8);
  stand(`house-chimney-row/${bricks}`, -31, -397.5, 0, 1.8);
  vents.push({ at: new Vector3(-31, top + 6, -397.5), size: 4.5, rise: 9 });
  for (const [px, pz] of [[-4.5, -396], [9, -396], [-52, -397], [-22.5, -391.5]]) stand("house-skylight-lit", px, pz, Math.PI / 2, 1.6);
  stand(`house-hut/${bricks}`, 11.8, -400, Math.PI);
  stand(`house-chimney/${bricks}`, 4, -401.6);
  for (const [px, pz] of [[-12, -399.5], [-41, -392], [-67, -400]]) stand("house-vent", px, pz);
  stand("house-flue", -37, -390);
  for (const [name, px, pz] of [
    ["roof-bench", -34.5, -400.9], ["roof-repair", -33, -398.5], ["roof-wash", -27, -401.3],
    ["roof-loft", -53, -389], ["roof-garden", -57, -389], ["roof-garden", 8, -401],
    ["roof-repair", 4, -399.6], ["roof-bench", -16, -389],
  ] as const) stand(name, px, pz, pz > z ? Math.PI : 0);
  // The inspection door and air inlets face the roof walk.
  stand("roof-service/door_red", -31, -396.65);
  for (const s of [-1, 1]) {
    dressing.push(boxAt(-31, top + 3.7, -397.5 + s * .68, 3.8, .88, .12, "iron"));
    for (let i = 0; i < 5; i++) dressing.push(boxAt(-31, top + 3.64 - i * .16, -397.5 + s * .76, 3.7, .065, .16, "lead"));
  }

  // ---------------------------------------------------------------- the quay behind it
  // Coal and fruit come along a siding by the sea wall. The rails lie level with the setts.
  for (const s of [-0.72, 0.72]) trim("steel", boxAt(-24, GROUND + 0.03, -409.5 + s, 100, 0.06, 0.09), boxAt(-24, GROUND + 0.025, -409.5 + s * 0.86, 100, 0.05, 0.05));
  trim("setts_dark", boxAt(-24, GROUND + 0.012, -409.5, 100, 0.03, 2.3));
  build("wood", boxAt(26.3, GROUND + 1.1, -409.5, 0.5, 0.5, 2.6), ...[-0.72, 0.72].map((s) => boxAt(26.5, GROUND + 0.9, -409.5 + s, 0.3, 0.9, 0.3)));
  for (const [name, px] of [["yard-coal", 24], ["yard-spares", 30], ["yard-crates", 15.5], ["yard-barrels", 36.5], ["yard-crates", 44], ["yard-coal", 52], ["yard-cart", 40.5], ["yard-spares", -38], ["yard-coal", -46], ["yard-barrels", -43], ["yard-crates", -56], ["yard-spares", -66]] as const) put(name, matrixAt({ x: px, y: GROUND, z: -423.9 }));
  for (const [name, px] of [["yard-crates", -64], ["yard-barrels", -33], ["yard-cart", -20], ["yard-coal", 6]] as const) put(name, matrixAt({ x: px, y: GROUND, z: z - deep / 2 - 0.2, turn: Math.PI }));
}

/** Fit the ground floors after the pavements, mains and goods have taken their places. */
export function groundFloors({ solid, light, lamps }: Tools) {
  const pipes = props.filter(({ name, place }) => name === "house-pipes" && place.elements[13] < STREET + 1)
    .map(({ place }) => part("iron", 0, 1.6, 0.36, 1.18, 3.2, 0.42)(place));
  type LowBox = { min: Vector3; max: Vector3; surface: string };
  const CELL = 24;
  const gkey = (ix: number, iz: number) => ix + 4096 * iz;
  const lowGrid = new Map<number, LowBox[]>();
  for (const list of [route, solid, pipes]) for (let i = 0; i < list.length; i++) {
    const box = list[i];
    const b = around(box);
    if (b.min.y >= STREET + 3 || b.max.y < GROUND - 0.01) continue;
    const item: LowBox = { min: b.min, max: b.max, surface: box.surface };
    const x0 = Math.floor(b.min.x / CELL), x1 = Math.floor(b.max.x / CELL);
    const z0 = Math.floor(b.min.z / CELL), z1 = Math.floor(b.max.z / CELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const k = gkey(ix, iz);
      let bucket = lowGrid.get(k);
      if (!bucket) lowGrid.set(k, (bucket = []));
      bucket.push(item);
    }
  }
  const seen = new Set<LowBox>();
  const floors = new Set(["pavement", "ground", "street", "setts", "setts_dark", "flagged"]);
  for (const wall of fronts) {
    const { corners: [start, end], size: [wide], front, seed } = wall;
    if (start.y > STREET || front > FRONTS.store) continue;
    const along = end.clone().sub(start).normalize();
    const frame = matrixAt({ x: start.x, y: start.y, z: start.z, turn: Math.atan2(-along.z, along.x) });
    const count = baysIn(front, wide);
    const each = (wide - 2 * CORNER) / count;
    const bounds = around(part("", wide / 2, 1.5, 1, wide, 3, 2)(frame));
    const near: LowBox[] = [];
    seen.clear();
    for (let iz = Math.floor(bounds.min.z / CELL); iz <= Math.floor(bounds.max.z / CELL); iz++)
      for (let ix = Math.floor(bounds.min.x / CELL); ix <= Math.floor(bounds.max.x / CELL); ix++) {
        const bucket = lowGrid.get(gkey(ix, iz));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const item = bucket[j];
          if (item.min.x < bounds.max.x && item.max.x > bounds.min.x && item.min.z < bounds.max.z && item.max.z > bounds.min.z && !seen.has(item)) {
            seen.add(item);
            near.push(item);
          }
        }
      }
    near.sort((a, b) => b.max.y - a.max.y);
    const stone = (x: number, y: number, w: number, h: number, depth: number) =>
      dressing.push(part("stone_house", x, y, depth / 2 - 0.01, w, h, depth)(frame));
    let left = 0;
    const base = (right: number) => {
      if (right <= left) return;
      const middle = (left + right) / 2;
      stone(middle, 0.21, right - left, 0.7, 0.13);
      stone(middle, 0.59, right - left, 0.09, 0.18);
    };
    // Keep a clear landing across the whole opening. A raised street can bury a ground-floor bay.
    for (let i = 0; i < count; i++) {
      const x = CORNER + (i + 0.5) * each;
      const room = around(part("", x, 1.5, 0.8, each - 0.48, 3, 1.48)(frame));
      const touching = near.filter(({ min, max }) => min.x < room.max.x && max.x > room.min.x && min.z < room.max.z && max.z > room.min.z);
      const floor = touching.find(({ min, max, surface }) => floors.has(surface) && max.y >= start.y && max.y <= start.y + 0.2 &&
        min.x <= room.min.x && max.x >= room.max.x && min.z <= room.min.z && max.z >= room.max.z);
      const clear = floor && !touching.some(({ min, max }) => max.y > floor.max.y + 0.01 && min.y < floor.max.y + 3);
      if (clear && left === 0 && i >= Math.floor(count / 2) && each >= 2.1) {
        const kind = front === FRONTS.blind ? "cellar" : front === FRONTS.homes || each < 3 ? "home" :
          each >= 3.45 && (front === FRONTS.store || seed < 0.35) ? "shutter" : "works";
        const [w, h] = { home: [1.2, 2.62], works: [2.1, 2.75], shutter: [2.4, 2.9], cellar: [1.35, 1.25] }[kind];
        const place = frame.clone().multiply(new Matrix4().makeTranslation(x, floor.max.y - start.y, 0));
        const layout = Math.floor(seed * 3);
        const finish = ["red", "green", "tar", "blue", "gray"][Math.floor(seed * 5)];
        props.push({ name: kind === "shutter" ? "entry-shutter" : `entry-${kind}${layout ? "-" + layout : ""}/door_${finish}`, place });
        if (kind === "shutter") {
          props.push({ name: "mill-hoist", place });
          solid.push(...HOUSE_SHAPES["mill-hoist"].map((shape) => shape(place)));
        }
        const lamp = new Vector3(0, 3.05, 0.95).applyMatrix4(place);
        if (kind !== "cellar" && !lamps.some(({ at }) => at.distanceToSquared(lamp) < 9)) {
          props.push({ name: "house-lamp", place: place.clone().multiply(new Matrix4().makeTranslation(0, 3.38, 0)) });
          light(lamp.x, lamp.y, lamp.z, 12, AMBER, 0.85);
        }
        solid.push(part(kind === "shutter" ? "iron" : "wood", 0, h / 2, 0.075, w + 0.32, h, 0.15)(place),
          part("stone_house", 0, 0.06, 0.17, w + 0.38, 0.12, 0.34)(place));
        base(x - w / 2 - 0.15);
        left = x + w / 2 + 0.15;
      } else if (front !== FRONTS.blind && front !== FRONTS.store && !touching.some(({ max }) => max.y > start.y + 0.7 && max.y <= STREET + 0.3)) {
        const half = front === FRONTS.homes ? each / 2 - 0.42 : front === FRONTS.warehouse ? 0.55 : Math.min(1.85, each / 2 - 0.6);
        const bottom = front === FRONTS.homes ? 0.95 : front === FRONTS.warehouse ? 1.05 : 1.3;
        const head = front === FRONTS.homes ? 2.75 : front === FRONTS.warehouse ? 2.1 : 4.3;
        if (front === FRONTS.homes) stone(x, head + 0.08, half * 2 + 0.36, 0.16, 0.14);
        stone(x, bottom - 0.08, half * 2 + 0.45, 0.16, 0.24);
        for (const s of [-1, 1]) stone(x + s * (half + 0.06), (bottom + head) / 2, 0.12, head - bottom, 0.11);
        continue;
      }
      wall.closed = (wall.closed ?? 0) | (1 << i);
    }
    base(wide);
  }
}
